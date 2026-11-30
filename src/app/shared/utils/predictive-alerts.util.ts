export type PredictiveAlertSeverity = 'WARNING' | 'CRITICAL';
export type PredictiveAlertDomain = 'CYCLONES' | 'TAILINGS' | 'EPP';

export interface PredictiveAlert {
  id: string;
  domain: PredictiveAlertDomain;
  severity: PredictiveAlertSeverity;
  title: string;
  detail: string;
  route: string;
}

/**
 * Filtra valores positivos (> 0) para evitar distorsión por ceros (ADR-005).
 */
function positiveSeries(values: number[]): number[] {
  return values.filter((v) => Number.isFinite(v) && v > 0);
}

function isStrictlyAscending(slice: number[]): boolean {
  for (let i = 1; i < slice.length; i++) {
    if (slice[i] <= slice[i - 1]) return false;
  }
  return true;
}

function isStrictlyDescending(slice: number[]): boolean {
  for (let i = 1; i < slice.length; i++) {
    if (slice[i] >= slice[i - 1]) return false;
  }
  return true;
}

/**
 * Detecta deriva ascendente sostenida (3+ muestras consecutivas) en % malla -200M UF de ciclones.
 */
export function detectCycloneFinesDrift(
  samples: number[],
  warningThreshold = 23.5,
  criticalThreshold = 25.5,
  stationLabel = 'Ciclones'
): PredictiveAlert | null {
  const valid = positiveSeries(samples);
  if (valid.length < 3) return null;
  const lastThree = valid.slice(-3);
  if (!isStrictlyAscending(lastThree)) return null;

  const latest = lastThree[lastThree.length - 1];
  const prev = lastThree[0];
  const delta = Math.round((latest - prev) * 10) / 10;

  if (latest < warningThreshold * 0.85) return null;

  const isCritical = latest >= criticalThreshold || (latest >= warningThreshold && delta >= 2.0);
  return {
    id: `drift_cyclone_${stationLabel.toLowerCase().replace(/\s+/g, '_')}`,
    domain: 'CYCLONES',
    severity: isCritical ? 'CRITICAL' : 'WARNING',
    title: `Deriva ascendente -200M en ${stationLabel}`,
    detail: `3 muestras al alza (${lastThree.map((v) => v.toFixed(1)).join('% → ')}%; +${delta.toFixed(1)}% acumulado).`,
    route: '/cyclones'
  };
}

/**
 * Detecta caída sostenida de borde libre en presa de relaves (3+ lecturas descendentes).
 */
export function detectFreeboardDrift(
  readingsMeters: number[],
  minFreeboardMeters = 1.5
): PredictiveAlert | null {
  const valid = positiveSeries(readingsMeters);
  if (valid.length < 3) return null;
  const lastThree = valid.slice(-3);
  if (!isStrictlyDescending(lastThree)) return null;

  const latest = lastThree[lastThree.length - 1];
  if (latest > minFreeboardMeters + 0.6) return null;

  const isCritical = latest <= minFreeboardMeters + 0.15;
  return {
    id: 'drift_tailings_freeboard',
    domain: 'TAILINGS',
    severity: isCritical ? 'CRITICAL' : 'WARNING',
    title: 'Tendencia descendente en Borde Libre',
    detail: `3 lecturas consecutivas a la baja (${lastThree.map((v) => v.toFixed(2)).join('m → ')}m; mínimo ${minFreeboardMeters.toFixed(2)}m).`,
    route: '/tailings'
  };
}

/**
 * Detecta incremento sostenido de presión piezométrica (kPa) en presa de relaves.
 */
export function detectPiezometerDrift(
  readingsKpa: number[],
  maxKpa = 180
): PredictiveAlert | null {
  const valid = positiveSeries(readingsKpa);
  if (valid.length < 3) return null;
  const lastThree = valid.slice(-3);
  if (!isStrictlyAscending(lastThree)) return null;

  const latest = lastThree[lastThree.length - 1];
  if (latest < maxKpa * 0.75) return null;

  const isCritical = latest >= maxKpa * 0.92;
  return {
    id: 'drift_tailings_piezometer',
    domain: 'TAILINGS',
    severity: isCritical ? 'CRITICAL' : 'WARNING',
    title: 'Deriva ascendente en Piezómetros',
    detail: `3 lecturas al alza (${lastThree.map((v) => v.toFixed(1)).join(' → ')} kPa; umbral ${maxKpa} kPa).`,
    route: '/tailings'
  };
}

export interface EppItemCoverageInput {
  id: string;
  name: string;
  stock_current: number;
  stock_min: number;
  is_active: number;
}

export interface EppOutMovementInput {
  item_id: string;
  quantity: number;
  created_at: string;
}

/**
 * Estima días de cobertura de EPP según tasa de consumo en ventana reciente (por defecto 7 días).
 */
export function computeEppCoverageAlerts(
  items: EppItemCoverageInput[],
  outMovements: EppOutMovementInput[],
  windowDays = 7,
  alertDays = 5,
  nowMs = Date.now()
): PredictiveAlert[] {
  const cutoffMs = nowMs - windowDays * 24 * 60 * 60 * 1000;
  const consumedByItem = new Map<string, number>();

  for (const mov of outMovements) {
    const t = new Date(mov.created_at).getTime();
    if (!Number.isFinite(t) || t < cutoffMs) continue;
    const qty = Number(mov.quantity) || 0;
    if (qty <= 0) continue;
    consumedByItem.set(mov.item_id, (consumedByItem.get(mov.item_id) || 0) + qty);
  }

  const alerts: PredictiveAlert[] = [];
  for (const item of items) {
    if (item.is_active !== 1 || item.stock_current <= 0) continue;
    const totalOut = consumedByItem.get(item.id) || 0;
    if (totalOut <= 0) continue;

    const dailyRate = totalOut / windowDays;
    const daysRemaining = item.stock_current / dailyRate;
    if (daysRemaining > alertDays) continue;

    const roundedDays = Math.max(0.5, Math.round(daysRemaining * 10) / 10);
    alerts.push({
      id: `epp_coverage_${item.id}`,
      domain: 'EPP',
      severity: roundedDays <= 2 ? 'CRITICAL' : 'WARNING',
      title: `Cobertura baja de EPP: ${item.name}`,
      detail: `Stock ${item.stock_current} u. (~${roundedDays} días de cobertura al ritmo de ${dailyRate.toFixed(1)} u./día).`,
      route: '/epp-warehouse'
    });
  }

  return alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'CRITICAL' ? -1 : 1));
}
