import { describe, it, expect } from 'vitest';
import {
  detectCycloneFinesDrift,
  detectFreeboardDrift,
  detectPiezometerDrift,
  computeEppCoverageAlerts
} from './predictive-alerts.util';

describe('predictive-alerts.util', () => {
  it('detectCycloneFinesDrift detects 3 ascending samples near threshold ignoring zeros', () => {
    const alert = detectCycloneFinesDrift([18.0, 0, 20.5, 22.1, 24.0], 23.5, 25.5, '1ra Estación');
    expect(alert).not.toBeNull();
    expect(alert?.domain).toBe('CYCLONES');
    expect(alert?.severity).toBe('CRITICAL');
  });

  it('detectCycloneFinesDrift returns null when series is not ascending', () => {
    const alert = detectCycloneFinesDrift([21.0, 22.5, 22.0], 23.5, 25.5, '1ra Estación');
    expect(alert).toBeNull();
  });

  it('detectFreeboardDrift detects 3 descending readings near minimum freeboard', () => {
    const alert = detectFreeboardDrift([2.1, 1.95, 1.75, 1.62], 1.5);
    expect(alert).not.toBeNull();
    expect(alert?.domain).toBe('TAILINGS');
    expect(alert?.severity).toBe('CRITICAL');
  });

  it('detectPiezometerDrift detects 3 ascending kPa readings above 75% of max', () => {
    const alert = detectPiezometerDrift([120, 140, 155, 168], 180);
    expect(alert).not.toBeNull();
    expect(alert?.severity).toBe('CRITICAL');
  });

  it('computeEppCoverageAlerts flags items with <= 5 days of coverage', () => {
    const now = new Date('2026-11-29T12:00:00Z').getTime();
    const items = [
      { id: 'epp-1', name: 'Guantes HyFlex', stock_current: 10, stock_min: 5, is_active: 1 },
      { id: 'epp-2', name: 'Casco MSA', stock_current: 100, stock_min: 10, is_active: 1 }
    ];
    const movements = [
      { item_id: 'epp-1', quantity: 35, created_at: '2026-11-28T10:00:00Z' },
      { item_id: 'epp-2', quantity: 7, created_at: '2026-11-28T10:00:00Z' }
    ];

    const alerts = computeEppCoverageAlerts(items, movements, 7, 5, now);
    expect(alerts.length).toBe(1);
    expect(alerts[0].id).toBe('epp_coverage_epp-1');
    expect(alerts[0].severity).toBe('CRITICAL');
  });
});
