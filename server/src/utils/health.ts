import fs from 'node:fs';
import path from 'node:path';
import { dbFilePath } from '../database/db.js';
import { getConnectedWsStats } from '../websocket/ws.js';

export interface ServerHealthMetrics {
  status: 'online';
  timestamp: string;
  service: string;
  database: string;
  uptimeSeconds: number;
  memoryRssMb: number;
  wsClients: number;
  wsAuthenticatedClients: number;
  sqliteSizeBytes: number;
  walSizeBytes: number;
  lastBackupAt: string | null;
  backupCount: number;
}

function safeFileSize(filePath: string): number {
  try {
    return fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;
  } catch {
    return 0;
  }
}

function getLatestBackupInfo(): { lastBackupAt: string | null; backupCount: number } {
  try {
    const backupsDir = path.join(path.dirname(dbFilePath), 'backups');
    if (!fs.existsSync(backupsDir)) {
      return { lastBackupAt: null, backupCount: 0 };
    }
    const files = fs
      .readdirSync(backupsDir)
      .filter((f) => f.startsWith('basetrack_backup_') && f.endsWith('.db'))
      .sort()
      .reverse();

    if (files.length === 0) {
      return { lastBackupAt: null, backupCount: 0 };
    }
    const latestStat = fs.statSync(path.join(backupsDir, files[0]));
    return {
      lastBackupAt: latestStat.mtime.toISOString(),
      backupCount: files.length
    };
  } catch {
    return { lastBackupAt: null, backupCount: 0 };
  }
}

/**
 * Recopila métricas operativas de salud del servidor (sin exponer rutas ni secretos).
 */
export function getServerHealthMetrics(): ServerHealthMetrics {
  const ws = getConnectedWsStats();
  const backup = getLatestBackupInfo();

  return {
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'BASETRACK Industrial Operations API',
    database: 'SQLite (native node:sqlite) WAL mode',
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
    wsClients: ws.total,
    wsAuthenticatedClients: ws.authenticated,
    sqliteSizeBytes: safeFileSize(dbFilePath),
    walSizeBytes: safeFileSize(`${dbFilePath}-wal`),
    lastBackupAt: backup.lastBackupAt,
    backupCount: backup.backupCount
  };
}
