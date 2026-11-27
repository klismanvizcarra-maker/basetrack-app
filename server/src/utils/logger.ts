export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  service: 'basetrack-api';
  event: string;
  requestId?: string;
  [key: string]: unknown;
}

const REDACTED_KEYS = new Set(['password', 'password_hash', 'token', 'authorization', 'jwt', 'secret']);

function sanitizeMeta(meta: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) continue;
    clean[k] = v;
  }
  return clean;
}

function writeLog(level: LogLevel, event: string, meta: Record<string, unknown> = {}): void {
  if (process.env.NODE_ENV === 'test' && level === 'info') return;
  const entry: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'basetrack-api',
    event,
    ...sanitizeMeta(meta)
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (event: string, meta?: Record<string, unknown>) => writeLog('info', event, meta),
  warn: (event: string, meta?: Record<string, unknown>) => writeLog('warn', event, meta),
  error: (event: string, meta?: Record<string, unknown>) => writeLog('error', event, meta),
  http: (method: string, path: string, statusCode: number, durationMs: number, requestId?: string) =>
    writeLog(statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info', 'http_request', {
      method,
      path,
      statusCode,
      durationMs,
      requestId
    })
};
