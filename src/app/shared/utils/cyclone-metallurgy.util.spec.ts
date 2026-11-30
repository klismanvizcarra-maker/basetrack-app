import { describe, it, expect } from 'vitest';
import {
  classifyDamSandAptitude,
  calculateSolidsMassRecovery,
  computeTrompCurve
} from './cyclone-metallurgy.util';

describe('cyclone-metallurgy.util (GISTM & D.S. 024-2016-EM)', () => {
  it('should classify <= 18% -200M underflow sand as APTO', () => {
    const res = classifyDamSandAptitude(16.5);
    expect(res.status).toBe('APTO');
    expect(res.badgeClass).toBe('badge-emerald');
  });

  it('should classify 18.1% - 20.0% -200M as OBSERVADO', () => {
    const res = classifyDamSandAptitude(19.2);
    expect(res.status).toBe('OBSERVADO');
    expect(res.badgeClass).toBe('badge-warning');
  });

  it('should classify > 20.0% -200M as CRITICO', () => {
    const res = classifyDamSandAptitude(22.4);
    expect(res.status).toBe('CRITICO');
    expect(res.badgeClass).toBe('badge-danger');
  });

  it('should evaluate 1RA stage with 23.5% optimal and 25.5% regular thresholds', () => {
    expect(classifyDamSandAptitude(21.8, '1RA').status).toBe('APTO');
    expect(classifyDamSandAptitude(23.5, '1RA').status).toBe('APTO');
    expect(classifyDamSandAptitude(24.5, '1RA').status).toBe('OBSERVADO');
    expect(classifyDamSandAptitude(25.5, '1RA').status).toBe('OBSERVADO');
    expect(classifyDamSandAptitude(26.1, '1RA').status).toBe('CRITICO');
  });

  it('should handle <= 0 measurements as SIN DATOS SUFICIENTES', () => {
    const res = classifyDamSandAptitude(0);
    expect(res.status).toBe('OBSERVADO');
    expect(res.label).toContain('SIN DATOS');
  });

  it('should calculate two-product solids mass recovery accurately', () => {
    // F=45, O=22, U=74 => Rs = 74*(45-22)/(45*(74-22))*100 = 1702/2340*100 = 72.7%
    const rs = calculateSolidsMassRecovery(45, 22, 74);
    expect(rs).toBe(72.7);
  });

  it('should compute Tromp partition curve including 74um (200M) point and d50', () => {
    const { points, d50 } = computeTrompCurve(45, 75, 16, 72.7);
    expect(points.length).toBe(8);
    expect(d50).toBeGreaterThan(60);
    const mesh200 = points.find(p => p.isMesh200);
    expect(mesh200).toBeDefined();
    expect(mesh200!.sizeMicrons).toBe(74);
    expect(mesh200!.partitionPct).toBeGreaterThanOrEqual(50);
    for (let i = 1; i < points.length; i++) {
      expect(points[i].partitionPct).toBeGreaterThanOrEqual(points[i - 1].partitionPct);
    }
  });
});
