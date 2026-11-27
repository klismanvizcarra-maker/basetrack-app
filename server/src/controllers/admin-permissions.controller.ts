import { Request, Response } from 'express';
import { db } from '../database/db.js';
import { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { logAudit } from '../middlewares/error.middleware.js';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from '../config/permissions.js';

export function getPermissionsMatrix(req: Request, res: Response) {
  try {
    const roleRows = db.prepare('SELECT role, permissions, updated_at FROM role_permissions').all() as Array<{ role: string; permissions: string; updated_at: string }>;
    const rolePermissions: Record<string, string[]> = {
      ADMIN: [...DEFAULT_ROLE_PERMISSIONS.ADMIN],
      SUPERVISOR: [...DEFAULT_ROLE_PERMISSIONS.SUPERVISOR],
      OPERATOR: [...DEFAULT_ROLE_PERMISSIONS.OPERATOR],
      MAINTENANCE: [...DEFAULT_ROLE_PERMISSIONS.MAINTENANCE]
    };

    for (const r of roleRows) {
      try {
        rolePermissions[r.role] = JSON.parse(r.permissions);
      } catch {}
    }

    const overrideRows = db.prepare('SELECT user_id, permissions, updated_at FROM user_permission_overrides').all() as Array<{ user_id: string; permissions: string; updated_at: string }>;
    const userOverrides: Record<string, Record<string, boolean>> = {};
    for (const o of overrideRows) {
      try {
        userOverrides[o.user_id] = JSON.parse(o.permissions);
      } catch {}
    }

    return res.json({
      success: true,
      allPermissions: ALL_PERMISSIONS,
      rolePermissions,
      userOverrides
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function updateRolePermissions(req: AuthenticatedRequest, res: Response) {
  try {
    const { role, permissions } = req.body;
    if (!role || !Array.isArray(permissions)) {
      return res.status(400).json({ success: false, message: 'Rol y lista de permisos son requeridos' });
    }

    const validRoles = ['ADMIN', 'SUPERVISOR', 'OPERATOR', 'MAINTENANCE'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ success: false, message: `Rol inválido: ${role}` });
    }

    db.prepare("INSERT OR REPLACE INTO role_permissions (role, permissions, updated_at) VALUES (?, ?, datetime('now'))")
      .run(role, JSON.stringify(permissions));

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'admin',
      'UPDATE_ROLE_PERMISSIONS',
      'role_permissions',
      role,
      `Permisos actualizados para rol ${role}: ${permissions.join(', ')}`,
      req.ip || '127.0.0.1'
    );

    return res.json({ success: true, message: `Permisos para el rol ${role} guardados exitosamente` });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function updateUserPermissionOverrides(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = String(req.params.userId || '');
    const { permissions } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId es requerido' });
    }

    if (!permissions || typeof permissions !== 'object') {
      db.prepare('DELETE FROM user_permission_overrides WHERE user_id = ?').run(userId);
      return res.json({ success: true, message: 'Excepciones de permisos eliminadas para el usuario' });
    }

    db.prepare("INSERT OR REPLACE INTO user_permission_overrides (user_id, permissions, updated_at) VALUES (?, ?, datetime('now'))")
      .run(userId, JSON.stringify(permissions));

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'admin',
      'UPDATE_USER_PERMISSIONS',
      'user_permission_overrides',
      userId,
      `Excepciones de permisos actualizadas para usuario ${userId}`,
      req.ip || '127.0.0.1'
    );

    return res.json({ success: true, message: `Permisos especiales guardados para el usuario` });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function resetPermissionsMatrix(req: AuthenticatedRequest, res: Response) {
  try {
    const stmt = db.prepare("INSERT OR REPLACE INTO role_permissions (role, permissions, updated_at) VALUES (?, ?, datetime('now'))");
    stmt.run('ADMIN', JSON.stringify(DEFAULT_ROLE_PERMISSIONS.ADMIN));
    stmt.run('SUPERVISOR', JSON.stringify(DEFAULT_ROLE_PERMISSIONS.SUPERVISOR));
    stmt.run('OPERATOR', JSON.stringify(DEFAULT_ROLE_PERMISSIONS.OPERATOR));
    stmt.run('MAINTENANCE', JSON.stringify(DEFAULT_ROLE_PERMISSIONS.MAINTENANCE));

    db.exec('DELETE FROM user_permission_overrides;');

    logAudit(
      req.user?.userId || null,
      req.user?.username || 'admin',
      'RESET_PERMISSIONS_MATRIX',
      'role_permissions',
      null,
      'Matriz de permisos restaurada a valores por defecto de fábrica',
      req.ip || '127.0.0.1'
    );

    return res.json({
      success: true,
      message: 'Matriz de permisos restaurada a valores por defecto de fábrica',
      rolePermissions: DEFAULT_ROLE_PERMISSIONS
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

export function getMyPermissions(req: AuthenticatedRequest, res: Response) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'No autenticado' });
    }

    const isSuperAdmin =
      user.role === 'ADMIN' ||
      user.username?.toLowerCase() === 'marckv' ||
      user.username?.toLowerCase() === 'admin';

    if (isSuperAdmin) {
      return res.json({
        success: true,
        role: user.role,
        isSuperAdmin: true,
        permissions: ALL_PERMISSIONS.map(p => p.key)
      });
    }

    const userRole = (user.role || 'OPERATOR') as 'ADMIN' | 'SUPERVISOR' | 'OPERATOR';
    const roleRow = db.prepare('SELECT permissions FROM role_permissions WHERE role = ?').get(userRole) as { permissions: string } | undefined;
    let effectivePerms: string[] = DEFAULT_ROLE_PERMISSIONS[userRole] || [];
    if (roleRow && roleRow.permissions) {
      try {
        effectivePerms = JSON.parse(roleRow.permissions);
      } catch {}
    }

    const userId = user.userId || user.username;
    const userOverride = db.prepare('SELECT permissions FROM user_permission_overrides WHERE user_id = ?').get(userId) as { permissions: string } | undefined;
    if (userOverride && userOverride.permissions) {
      try {
        const overrides: Record<string, boolean> = JSON.parse(userOverride.permissions);
        for (const [permKey, allowed] of Object.entries(overrides)) {
          if (allowed && !effectivePerms.includes(permKey)) {
            effectivePerms.push(permKey);
          } else if (!allowed && effectivePerms.includes(permKey)) {
            effectivePerms = effectivePerms.filter(k => k !== permKey);
          }
        }
      } catch {}
    }

    return res.json({
      success: true,
      role: user.role,
      isSuperAdmin: false,
      permissions: effectivePerms
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
}
