import { Response } from 'express';
import { db } from '../database/db.js';
import { AuthenticatedRequest, bumpTokenVersion } from '../middlewares/auth.middleware.js';
import { logAudit } from '../middlewares/error.middleware.js';
import { broadcastWsEvent, disconnectWsClients } from '../websocket/ws.js';

export function getConnectedDevices(req: AuthenticatedRequest, res: Response) {
  try {
    db.prepare(`
      UPDATE connected_devices 
      SET ip_address = '127.0.0.1' 
      WHERE ip_address = '::1' OR ip_address = '::ffff:127.0.0.1'
    `).run();

    const devices = db.prepare(`
      SELECT 
        device_id,
        device_name,
        user_id,
        username,
        CASE 
          WHEN ip_address = '::1' OR ip_address = '::ffff:127.0.0.1' THEN '127.0.0.1'
          WHEN ip_address LIKE '::ffff:%' THEN REPLACE(ip_address, '::ffff:', '')
          ELSE COALESCE(ip_address, '127.0.0.1')
        END as ip_address,
        user_agent,
        last_seen,
        is_revoked,
        CASE 
          WHEN last_seen >= datetime('now', '-3 minutes') THEN 1 
          ELSE 0 
        END as is_online
      FROM connected_devices
      ORDER BY last_seen DESC
      LIMIT 100
    `).all();

    return res.json({
      success: true,
      count: devices.length,
      devices,
      data: devices
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function revokeDeviceSession(req: AuthenticatedRequest, res: Response) {
  try {
    const deviceId = String(req.params.deviceId || '');

    if (!deviceId) {
      return res.status(400).json({ success: false, message: 'ID de dispositivo requerido' });
    }

    db.prepare('UPDATE connected_devices SET is_revoked = 1 WHERE device_id = ?').run(deviceId);

    const device = db.prepare('SELECT user_id FROM connected_devices WHERE device_id = ?').get(deviceId) as { user_id?: string | null } | undefined;
    const deviceUserId = device?.user_id ? String(device.user_id) : '';
    const revokeReason = 'Sesión revocada por el Administrador de Planta';
    if (deviceUserId && deviceUserId !== req.user?.userId) {
      bumpTokenVersion(deviceUserId);
      disconnectWsClients({ userId: deviceUserId }, revokeReason);
    }
    disconnectWsClients({ deviceId }, revokeReason);

    db.prepare(`
      INSERT INTO sync_events (device_id, user_id, entity, action, payload, timestamp)
      VALUES (?, ?, 'AUTH', 'FORCE_LOGOUT', ?, ?)
    `).run(
      deviceId,
      req.user?.userId ? String(req.user.userId) : null,
      JSON.stringify({ deviceId, reason: 'Sesión revocada por el Administrador de Planta' }),
      Date.now()
    );

    broadcastWsEvent({
      entity: 'AUTH',
      action: 'FORCE_LOGOUT',
      payload: { deviceId, reason: 'Sesión revocada por el Administrador de Planta' }
    });

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'admin',
      'REVOKE_DEVICE_SESSION',
      'SECURITY',
      deviceId,
      `Sesión revocada remotamente para el dispositivo ${deviceId}`,
      req.ip || '127.0.0.1'
    );

    return res.json({
      success: true,
      message: 'Sesión de terminal revocada remotamente'
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function deleteDeviceSession(req: AuthenticatedRequest, res: Response) {
  try {
    const deviceId = String(req.params.deviceId || '');
    if (!deviceId) {
      return res.status(400).json({ success: false, message: 'ID de dispositivo requerido' });
    }

    const info = db.prepare('DELETE FROM connected_devices WHERE device_id = ?').run(deviceId);

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'admin',
      'DELETE_DEVICE_SESSION',
      'SECURITY',
      deviceId,
      `Terminal ${deviceId} desvinculada y eliminada del monitor de flota`,
      req.ip || '127.0.0.1'
    );

    return res.json({
      success: true,
      message: 'Terminal eliminada de la flota exitosamente',
      deleted: info.changes > 0
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function purgeStaleDevices(req: AuthenticatedRequest, res: Response) {
  try {
    const result = db.prepare(`
      DELETE FROM connected_devices 
      WHERE is_revoked = 1 
         OR last_seen < datetime('now', '-5 days')
    `).run();

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'admin',
      'PURGE_STALE_DEVICES',
      'SECURITY',
      null,
      `Depuración de flota: ${result.changes} terminales inactivas o revocadas eliminadas`,
      req.ip || '127.0.0.1'
    );

    return res.json({
      success: true,
      purgedCount: result.changes,
      message: `Depuración completada: ${result.changes} terminal(es) obsoletas eliminadas`
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}
