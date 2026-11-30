import { Request, Response } from 'express';
import crypto from 'node:crypto';
import { db } from '../database/db.js';
import { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { logAudit } from '../middlewares/error.middleware.js';
import { broadcastWsEvent } from '../websocket/ws.js';
import { pushService } from '../services/push.service.js';
import { siteToday, resolveGuardCode } from '../utils/site-date.js';
import { resolveOperatorName } from '../utils/system-admin.js';

const VALID_CATEGORIES = new Set([
  'CABEZA',
  'RESPIRATORIA',
  'MANOS',
  'PIES',
  'OJOS',
  'AUDITIVA',
  'ALTURA',
  'CUERPO',
  'GENERAL'
]);

interface EppItemRow {
  id: string;
  barcode: string;
  code: string;
  name: string;
  category: string;
  size: string | null;
  unit: string;
  stock_current: number;
  stock_min: number;
  max_per_withdrawal: number;
  location: string | null;
  description: string | null;
  is_active: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function resolveUserContext(user: AuthenticatedRequest['user']) {
  const userId = user?.userId || 'unknown';
  const fallbackName = resolveOperatorName(user, undefined);
  const dbUser = user?.userId
    ? (db
        .prepare('SELECT id, full_name, username, document_id, role, primary_role, shift FROM users WHERE id = ?')
        .get(user.userId) as
        | {
            id: string;
            full_name?: string | null;
            username?: string | null;
            document_id?: string | null;
            role?: string | null;
            primary_role?: string | null;
            shift?: string | null;
          }
        | undefined)
    : undefined;

  return {
    userId,
    userName: dbUser?.full_name || dbUser?.username || fallbackName,
    userDni: dbUser?.document_id ? String(dbUser.document_id).trim() : null,
    userRole: dbUser?.primary_role || dbUser?.role || user?.role || null,
    userGuardia: dbUser?.shift && dbUser.shift !== 'ADMIN' ? dbUser.shift : resolveGuardCode()
  };
}

function generateInternalCode(): string {
  const row = db.prepare('SELECT COUNT(*) as total FROM epp_items').get() as { total: number };
  const next = (row?.total || 0) + 1;
  return `EPP-${String(next).padStart(4, '0')}`;
}

function findItemByIdOrBarcode(itemId?: unknown, barcode?: unknown): EppItemRow | undefined {
  const idStr = itemId ? String(itemId).trim() : '';
  const barcodeStr = barcode ? String(barcode).trim() : '';
  if (idStr) {
    return db.prepare('SELECT * FROM epp_items WHERE id = ?').get(idStr) as EppItemRow | undefined;
  }
  if (barcodeStr) {
    return db
      .prepare('SELECT * FROM epp_items WHERE UPPER(barcode) = UPPER(?) OR UPPER(code) = UPPER(?)')
      .get(barcodeStr, barcodeStr) as EppItemRow | undefined;
  }
  return undefined;
}

export function getEppItems(req: Request, res: Response) {
  try {
    const includeInactive = String(req.query.includeInactive || '').toLowerCase() === 'true';
    const category = req.query.category ? String(req.query.category).toUpperCase().trim() : '';
    const lowStockOnly = String(req.query.lowStock || '').toLowerCase() === 'true';

    let sql = 'SELECT * FROM epp_items WHERE 1=1';
    const params: string[] = [];

    if (!includeInactive) {
      sql += ' AND is_active = 1';
    }
    if (category && VALID_CATEGORIES.has(category)) {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (lowStockOnly) {
      sql += ' AND stock_current <= stock_min';
    }

    sql += ' ORDER BY name ASC';
    const rows = db.prepare(sql).all(...params) as unknown as EppItemRow[];

    const activeRows = rows.filter(r => r.is_active === 1);
    const lowStockCount = activeRows.filter(r => r.stock_current > 0 && r.stock_current <= r.stock_min).length;
    const outOfStockCount = activeRows.filter(r => r.stock_current === 0).length;

    return res.json({
      success: true,
      count: rows.length,
      summary: {
        totalActive: activeRows.length,
        lowStockCount,
        outOfStockCount
      },
      data: rows
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function getEppItemByBarcode(req: Request, res: Response) {
  try {
    const barcode = String(req.params.barcode || '').trim();
    if (!barcode) {
      return res.status(400).json({ success: false, message: 'Código de barras requerido' });
    }

    const item = db
      .prepare('SELECT * FROM epp_items WHERE (UPPER(barcode) = UPPER(?) OR UPPER(code) = UPPER(?)) AND is_active = 1')
      .get(barcode, barcode) as EppItemRow | undefined;

    if (!item) {
      return res.status(404).json({ success: false, message: `No se encontró ningún EPP activo con el código "${barcode}"` });
    }

    return res.json({ success: true, data: item });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function createEppItem(req: AuthenticatedRequest, res: Response) {
  try {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) {
      return res.status(400).json({ success: false, message: 'El nombre del EPP debe tener al menos 2 caracteres' });
    }

    const categoryRaw = String(req.body?.category || 'GENERAL').toUpperCase().trim();
    const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'GENERAL';
    const size = req.body?.size ? String(req.body.size).trim() : null;
    const unit = String(req.body?.unit || 'UNIDAD').toUpperCase().trim().slice(0, 20) || 'UNIDAD';
    const location = req.body?.location ? String(req.body.location).trim() : null;
    const description = req.body?.description ? String(req.body.description).trim() : null;

    const initialStock = Math.max(0, Math.floor(Number(req.body?.stock_current ?? 0)));
    const stockMin = Math.max(0, Math.floor(Number(req.body?.stock_min ?? 5)));
    const maxPerWithdrawal = Math.max(1, Math.floor(Number(req.body?.max_per_withdrawal ?? 5)));

    const code = req.body?.code ? String(req.body.code).trim().toUpperCase() : generateInternalCode();
    const barcode = req.body?.barcode ? String(req.body.barcode).trim() : code;

    const existing = db.prepare('SELECT id FROM epp_items WHERE UPPER(barcode) = UPPER(?)').get(barcode);
    if (existing) {
      return res.status(409).json({ success: false, message: `Ya existe un EPP con el código de barras "${barcode}"` });
    }

    const userCtx = resolveUserContext(req.user);
    const id = crypto.randomUUID();
    const today = siteToday();

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO epp_items (
          id, barcode, code, name, category, size, unit,
          stock_current, stock_min, max_per_withdrawal,
          location, description, is_active, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(
        id,
        barcode,
        code,
        name,
        category,
        size,
        unit,
        initialStock,
        stockMin,
        maxPerWithdrawal,
        location,
        description,
        userCtx.userName
      );

      if (initialStock > 0) {
        const movId = crypto.randomUUID();
        db.prepare(
          `INSERT INTO epp_movements (
            id, item_id, item_barcode, item_name, type, quantity,
            stock_before, stock_after, user_id, user_name, user_dni,
            user_role, user_guardia, document_ref, reason, site_date
          ) VALUES (?, ?, ?, ?, 'IN', ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          movId,
          id,
          barcode,
          name,
          initialStock,
          initialStock,
          userCtx.userId,
          userCtx.userName,
          userCtx.userDni,
          userCtx.userRole,
          userCtx.userGuardia,
          req.body?.document_ref ? String(req.body.document_ref).trim() : 'STOCK-INICIAL',
          'Carga inicial de catálogo EPP',
          today
        );
      }

      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const created = db.prepare('SELECT * FROM epp_items WHERE id = ?').get(id) as unknown as EppItemRow;
    logAudit(
      userCtx.userId,
      userCtx.userName,
      'CREATE_EPP_ITEM',
      'epp_items',
      id,
      `${name} (${barcode}) stock=${initialStock}`,
      req.ip || ''
    );
    broadcastWsEvent({
      entity: 'epp',
      action: 'CREATE',
      data: created,
      key: 'basetrack_epp_items',
      deviceId: req.headers['x-device-id']?.toString() || 'server_api',
      senderName: userCtx.userName
    });

    return res.status(201).json({ success: true, data: created });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function updateEppItem(req: AuthenticatedRequest, res: Response) {
  try {
    const id = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM epp_items WHERE id = ?').get(id) as EppItemRow | undefined;
    if (!existing) {
      return res.status(404).json({ success: false, message: 'EPP no encontrado' });
    }

    const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
    if (name.length < 2) {
      return res.status(400).json({ success: false, message: 'Nombre inválido' });
    }

    const barcode = req.body?.barcode !== undefined ? String(req.body.barcode).trim() : existing.barcode;
    if (barcode.toUpperCase() !== existing.barcode.toUpperCase()) {
      const dup = db.prepare('SELECT id FROM epp_items WHERE UPPER(barcode) = UPPER(?) AND id != ?').get(barcode, id);
      if (dup) {
        return res.status(409).json({ success: false, message: `El código "${barcode}" ya pertenece a otro EPP` });
      }
    }

    const categoryRaw = req.body?.category !== undefined ? String(req.body.category).toUpperCase().trim() : existing.category;
    const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : existing.category;
    const size = req.body?.size !== undefined ? (req.body.size ? String(req.body.size).trim() : null) : existing.size;
    const unit = req.body?.unit !== undefined ? String(req.body.unit).toUpperCase().trim() : existing.unit;
    const stockMin = req.body?.stock_min !== undefined ? Math.max(0, Math.floor(Number(req.body.stock_min))) : existing.stock_min;
    const maxPerWithdrawal =
      req.body?.max_per_withdrawal !== undefined
        ? Math.max(1, Math.floor(Number(req.body.max_per_withdrawal)))
        : existing.max_per_withdrawal;
    const location = req.body?.location !== undefined ? (req.body.location ? String(req.body.location).trim() : null) : existing.location;
    const description =
      req.body?.description !== undefined ? (req.body.description ? String(req.body.description).trim() : null) : existing.description;
    const isActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;

    db.prepare(
      `UPDATE epp_items SET
        barcode = ?, name = ?, category = ?, size = ?, unit = ?,
        stock_min = ?, max_per_withdrawal = ?, location = ?,
        description = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(barcode, name, category, size, unit, stockMin, maxPerWithdrawal, location, description, isActive, id);

    const updated = db.prepare('SELECT * FROM epp_items WHERE id = ?').get(id) as unknown as EppItemRow;
    const userCtx = resolveUserContext(req.user);
    logAudit(userCtx.userId, userCtx.userName, 'UPDATE_EPP_ITEM', 'epp_items', id, `${name} (${barcode})`, req.ip || '');
    broadcastWsEvent({
      entity: 'epp',
      action: 'UPDATE',
      data: updated,
      key: 'basetrack_epp_items',
      deviceId: req.headers['x-device-id']?.toString() || 'server_api',
      senderName: userCtx.userName
    });

    return res.json({ success: true, data: updated });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function withdrawEpp(req: AuthenticatedRequest, res: Response) {
  try {
    const quantity = Math.floor(Number(req.body?.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      return res.status(400).json({ success: false, message: 'La cantidad a retirar debe ser un entero mayor o igual a 1' });
    }

    const item = findItemByIdOrBarcode(req.body?.item_id, req.body?.barcode);
    if (!item || item.is_active !== 1) {
      return res.status(404).json({ success: false, message: 'EPP no encontrado o inactivo' });
    }

    if (quantity > item.max_per_withdrawal) {
      return res.status(400).json({
        success: false,
        message: `La cantidad máxima permitida por retiro para "${item.name}" es ${item.max_per_withdrawal} ${item.unit}`
      });
    }

    const userCtx = resolveUserContext(req.user);
    const reason = req.body?.reason ? String(req.body.reason).trim() : 'Retiro autoservicio';
    const movId = crypto.randomUUID();
    const today = siteToday();

    let stockBefore = item.stock_current;
    let stockAfter = item.stock_current;

    db.exec('BEGIN IMMEDIATE');
    try {
      const fresh = db.prepare('SELECT stock_current, is_active FROM epp_items WHERE id = ?').get(item.id) as
        | { stock_current: number; is_active: number }
        | undefined;
      if (!fresh || fresh.is_active !== 1) {
        db.exec('ROLLBACK');
        return res.status(404).json({ success: false, message: 'EPP no encontrado o inactivo' });
      }

      stockBefore = fresh.stock_current;
      const updateResult = db
        .prepare(
          `UPDATE epp_items
           SET stock_current = stock_current - ?, updated_at = datetime('now')
           WHERE id = ? AND is_active = 1 AND stock_current >= ?`
        )
        .run(quantity, item.id, quantity);

      if (updateResult.changes === 0) {
        db.exec('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: `Stock insuficiente para "${item.name}". Disponible: ${stockBefore} ${item.unit}`
        });
      }

      stockAfter = stockBefore - quantity;

      db.prepare(
        `INSERT INTO epp_movements (
          id, item_id, item_barcode, item_name, type, quantity,
          stock_before, stock_after, user_id, user_name, user_dni,
          user_role, user_guardia, document_ref, reason, site_date
        ) VALUES (?, ?, ?, ?, 'OUT', ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
      ).run(
        movId,
        item.id,
        item.barcode,
        item.name,
        quantity,
        stockBefore,
        stockAfter,
        userCtx.userId,
        userCtx.userName,
        userCtx.userDni,
        userCtx.userRole,
        userCtx.userGuardia,
        reason,
        today
      );

      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const updatedItem = db.prepare('SELECT * FROM epp_items WHERE id = ?').get(item.id) as unknown as EppItemRow;
    const movement = db.prepare('SELECT * FROM epp_movements WHERE id = ?').get(movId);

    logAudit(
      userCtx.userId,
      userCtx.userName,
      'EPP_WITHDRAW',
      'epp_movements',
      movId,
      `Retiro ${quantity} ${item.unit} de ${item.name} (${stockBefore} -> ${stockAfter})`,
      req.ip || ''
    );
    broadcastWsEvent({
      entity: 'epp',
      action: 'UPDATE',
      data: { type: 'OUT', item: updatedItem, movement },
      key: 'basetrack_epp_movements',
      deviceId: req.headers['x-device-id']?.toString() || 'server_api',
      senderName: userCtx.userName
    });

    if (stockAfter <= updatedItem.stock_min) {
      const level = stockAfter === 0 ? 'AGOTADO' : 'STOCK BAJO';
      pushService
        .sendPushNotification({
          title: `Almacén EPP — ${level}`,
          body: `${updatedItem.name} quedó en ${stockAfter} ${updatedItem.unit} (mínimo: ${updatedItem.stock_min}).`,
          tag: `epp-low-${updatedItem.id}`,
          data: { url: '/epp-warehouse', itemId: updatedItem.id }
        })
        .catch(() => {});
    }

    return res.status(201).json({ success: true, item: updatedItem, movement });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function restockEpp(req: AuthenticatedRequest, res: Response) {
  try {
    const quantity = Math.floor(Number(req.body?.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      return res.status(400).json({ success: false, message: 'La cantidad de ingreso debe ser un entero mayor o igual a 1' });
    }

    const item = findItemByIdOrBarcode(req.body?.item_id, req.body?.barcode);
    if (!item) {
      return res.status(404).json({ success: false, message: 'EPP no encontrado' });
    }

    const userCtx = resolveUserContext(req.user);
    const documentRef = req.body?.document_ref ? String(req.body.document_ref).trim() : null;
    const reason = req.body?.reason ? String(req.body.reason).trim() : 'Ingreso / reposición de almacén';
    const movId = crypto.randomUUID();
    const today = siteToday();

    let stockBefore = item.stock_current;
    let stockAfter = item.stock_current;

    db.exec('BEGIN IMMEDIATE');
    try {
      const fresh = db.prepare('SELECT stock_current FROM epp_items WHERE id = ?').get(item.id) as { stock_current: number } | undefined;
      if (!fresh) {
        db.exec('ROLLBACK');
        return res.status(404).json({ success: false, message: 'EPP no encontrado' });
      }
      stockBefore = fresh.stock_current;
      stockAfter = stockBefore + quantity;

      db.prepare(`UPDATE epp_items SET stock_current = ?, updated_at = datetime('now') WHERE id = ?`).run(stockAfter, item.id);

      db.prepare(
        `INSERT INTO epp_movements (
          id, item_id, item_barcode, item_name, type, quantity,
          stock_before, stock_after, user_id, user_name, user_dni,
          user_role, user_guardia, document_ref, reason, site_date
        ) VALUES (?, ?, ?, ?, 'IN', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        movId,
        item.id,
        item.barcode,
        item.name,
        quantity,
        stockBefore,
        stockAfter,
        userCtx.userId,
        userCtx.userName,
        userCtx.userDni,
        userCtx.userRole,
        userCtx.userGuardia,
        documentRef,
        reason,
        today
      );

      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const updatedItem = db.prepare('SELECT * FROM epp_items WHERE id = ?').get(item.id) as unknown as EppItemRow;
    const movement = db.prepare('SELECT * FROM epp_movements WHERE id = ?').get(movId);

    logAudit(
      userCtx.userId,
      userCtx.userName,
      'EPP_RESTOCK',
      'epp_movements',
      movId,
      `Ingreso ${quantity} ${item.unit} de ${item.name} (${stockBefore} -> ${stockAfter})`,
      req.ip || ''
    );
    broadcastWsEvent({
      entity: 'epp',
      action: 'UPDATE',
      data: { type: 'IN', item: updatedItem, movement },
      key: 'basetrack_epp_movements',
      deviceId: req.headers['x-device-id']?.toString() || 'server_api',
      senderName: userCtx.userName
    });

    return res.status(201).json({ success: true, item: updatedItem, movement });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function adjustEppStock(req: AuthenticatedRequest, res: Response) {
  try {
    const newStock = Math.floor(Number(req.body?.new_stock));
    const reason = String(req.body?.reason || '').trim();
    if (!Number.isFinite(newStock) || newStock < 0) {
      return res.status(400).json({ success: false, message: 'El stock ajustado debe ser un número mayor o igual a 0' });
    }
    if (reason.length < 3) {
      return res.status(400).json({ success: false, message: 'Debe indicar el motivo del ajuste de inventario' });
    }

    const item = findItemByIdOrBarcode(req.body?.item_id, req.body?.barcode);
    if (!item) {
      return res.status(404).json({ success: false, message: 'EPP no encontrado' });
    }

    const userCtx = resolveUserContext(req.user);
    const movId = crypto.randomUUID();
    const today = siteToday();
    let stockBefore = item.stock_current;
    let delta = 0;

    db.exec('BEGIN IMMEDIATE');
    try {
      const fresh = db.prepare('SELECT stock_current FROM epp_items WHERE id = ?').get(item.id) as { stock_current: number } | undefined;
      if (!fresh) {
        db.exec('ROLLBACK');
        return res.status(404).json({ success: false, message: 'EPP no encontrado' });
      }
      stockBefore = fresh.stock_current;
      delta = newStock - stockBefore;

      db.prepare(`UPDATE epp_items SET stock_current = ?, updated_at = datetime('now') WHERE id = ?`).run(newStock, item.id);

      db.prepare(
        `INSERT INTO epp_movements (
          id, item_id, item_barcode, item_name, type, quantity,
          stock_before, stock_after, user_id, user_name, user_dni,
          user_role, user_guardia, document_ref, reason, site_date
        ) VALUES (?, ?, ?, ?, 'ADJUST', ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
      ).run(
        movId,
        item.id,
        item.barcode,
        item.name,
        delta,
        stockBefore,
        newStock,
        userCtx.userId,
        userCtx.userName,
        userCtx.userDni,
        userCtx.userRole,
        userCtx.userGuardia,
        reason,
        today
      );

      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const updatedItem = db.prepare('SELECT * FROM epp_items WHERE id = ?').get(item.id) as unknown as EppItemRow;
    const movement = db.prepare('SELECT * FROM epp_movements WHERE id = ?').get(movId);

    logAudit(
      userCtx.userId,
      userCtx.userName,
      'EPP_ADJUST',
      'epp_movements',
      movId,
      `Ajuste ${item.name}: ${stockBefore} -> ${newStock} (${reason})`,
      req.ip || ''
    );
    broadcastWsEvent({
      entity: 'epp',
      action: 'UPDATE',
      data: { type: 'ADJUST', item: updatedItem, movement },
      key: 'basetrack_epp_movements',
      deviceId: req.headers['x-device-id']?.toString() || 'server_api',
      senderName: userCtx.userName
    });

    return res.status(201).json({ success: true, item: updatedItem, movement });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function getEppMovements(req: Request, res: Response) {
  try {
    const type = req.query.type ? String(req.query.type).toUpperCase().trim() : '';
    const itemId = req.query.item_id ? String(req.query.item_id).trim() : '';
    const userId = req.query.user_id ? String(req.query.user_id).trim() : '';
    const date = req.query.date ? String(req.query.date).trim() : '';
    const guardia = req.query.guardia ? String(req.query.guardia).toUpperCase().trim() : '';
    const limit = Math.min(500, Math.max(10, Number(req.query.limit || 200)));

    let sql = 'SELECT * FROM epp_movements WHERE 1=1';
    const params: (string | number)[] = [];

    if (type && ['IN', 'OUT', 'ADJUST'].includes(type)) {
      sql += ' AND type = ?';
      params.push(type);
    }
    if (itemId) {
      sql += ' AND item_id = ?';
      params.push(itemId);
    }
    if (userId) {
      sql += ' AND user_id = ?';
      params.push(userId);
    }
    if (date) {
      sql += ' AND site_date = ?';
      params.push(date);
    }
    if (guardia) {
      sql += ' AND UPPER(user_guardia) = ?';
      params.push(guardia);
    }

    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    const rows = db.prepare(sql).all(...params);
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}
