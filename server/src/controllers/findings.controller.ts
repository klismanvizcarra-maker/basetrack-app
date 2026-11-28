import { Request, Response } from 'express';
import crypto from 'node:crypto';
import { db } from '../database/db.js';
import { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { logAudit } from '../middlewares/error.middleware.js';
import { broadcastWsEvent } from '../websocket/ws.js';
import { siteToday, resolveGuardCode } from '../utils/site-date.js';
import { resolveOperatorName } from '../utils/system-admin.js';

const VALID_MODULES = new Set(['PUMPS', 'CYCLONES', 'CYCLONES_1', 'CYCLONES_2', 'TAILINGS']);
const VALID_SEVERITIES = new Set(['BAJA', 'MEDIA', 'ALTA', 'CRITICA']);
const VALID_CATEGORIES = new Set(['OPERACION', 'MECANICA', 'ELECTRICA', 'INSTRUMENTACION', 'SEGURIDAD']);

export function getFindings(req: Request, res: Response) {
  try {
    const mod = req.query.module ? String(req.query.module).toUpperCase().trim() : '';
    const date = req.query.date ? String(req.query.date).trim() : '';

    if (mod && !VALID_MODULES.has(mod)) {
      return res.status(400).json({ success: false, message: 'Módulo inválido (PUMPS, CYCLONES o TAILINGS)' });
    }

    let sql = 'SELECT * FROM operational_findings WHERE 1=1';
    const params: string[] = [];

    if (mod) {
      sql += ' AND module = ?';
      params.push(mod);
    }
    if (date) {
      sql += ' AND report_date = ?';
      params.push(date);
    }

    sql += ' ORDER BY created_at DESC LIMIT 200';
    const rows = db.prepare(sql).all(...params);
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function createFinding(req: AuthenticatedRequest, res: Response) {
  try {
    const mod = String(req.body?.module || '').toUpperCase().trim();
    const description = String(req.body?.description || '').trim();
    const photoUrl = req.body?.photo_url ? String(req.body.photo_url).trim() : null;
    const reportDate = req.body?.report_date ? String(req.body.report_date).trim() : siteToday();
    const shiftCode = resolveGuardCode(req.body?.shift_code, req.user?.shift);
    const rawSeverity = String(req.body?.severity || 'MEDIA').toUpperCase().trim();
    const severity = VALID_SEVERITIES.has(rawSeverity) ? rawSeverity : 'MEDIA';
    const rawCategory = String(req.body?.category || 'OPERACION').toUpperCase().trim();
    const category = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'OPERACION';
    const equipmentTag = req.body?.equipment_tag ? String(req.body.equipment_tag).trim().slice(0, 80) : null;
    const actionTaken = req.body?.action_taken ? String(req.body.action_taken).trim().slice(0, 1000) : null;

    if (!VALID_MODULES.has(mod)) {
      return res.status(400).json({ success: false, message: 'Módulo inválido (PUMPS, CYCLONES o TAILINGS)' });
    }
    if (!description) {
      return res.status(400).json({ success: false, message: 'La descripción del hallazgo es requerida' });
    }
    if (description.length > 2000) {
      return res.status(400).json({ success: false, message: 'La descripción no puede superar 2000 caracteres' });
    }
    if (photoUrl && photoUrl.length > 2_500_000) {
      return res.status(400).json({ success: false, message: 'La fotografía excede el tamaño máximo permitido' });
    }

    const id = crypto.randomUUID();
    const createdBy = resolveOperatorName(req.user, req.body?.created_by);
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO operational_findings (
        id, module, report_date, shift_code, severity, category, equipment_tag, description, action_taken, photo_url, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, mod, reportDate, shiftCode, severity, category, equipmentTag, description, actionTaken, photoUrl, createdBy, createdAt);

    const created = {
      id,
      module: mod,
      report_date: reportDate,
      shift_code: shiftCode,
      severity,
      category,
      equipment_tag: equipmentTag,
      description,
      action_taken: actionTaken,
      photo_url: photoUrl,
      created_by: createdBy,
      created_at: createdAt
    };

    broadcastWsEvent({
      entity: 'findings',
      action: 'CREATE',
      data: created,
      key: `basetrack_findings_${mod.toLowerCase()}`,
      deviceId: req.headers['x-device-id']?.toString() || 'server_api',
      senderName: createdBy
    });

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'system',
      'CREATE',
      'OPERATIONAL_FINDING',
      id,
      `Hallazgo registrado en ${mod} (${reportDate})`,
      req.ip || '127.0.0.1'
    );

    return res.status(201).json({ success: true, data: created });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function deleteFinding(req: AuthenticatedRequest, res: Response) {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID de hallazgo requerido' });
    }

    const existing = db.prepare('SELECT id, module FROM operational_findings WHERE id = ?').get(id) as
      | { id: string; module: string }
      | undefined;
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Hallazgo no encontrado' });
    }

    db.prepare('DELETE FROM operational_findings WHERE id = ?').run(id);

    broadcastWsEvent({
      entity: 'findings',
      action: 'DELETE',
      data: { id, module: existing.module },
      key: `basetrack_findings_${existing.module.toLowerCase()}`,
      deviceId: req.headers['x-device-id']?.toString() || 'server_api',
      senderName: req.user?.fullName || req.user?.username || 'system'
    });

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'system',
      'DELETE',
      'OPERATIONAL_FINDING',
      id,
      `Hallazgo eliminado en ${existing.module}`,
      req.ip || '127.0.0.1'
    );

    return res.json({ success: true, message: 'Hallazgo eliminado' });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}
