import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  getRosterForDate,
  getMonthRoster,
  getCurrentActiveShift,
  getLocalDateString
} from './roster.util';

describe('roster.util (Régimen Minero 8x8)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should anchor 2026-09-26 as Block 3 Day 1 (G4 Día, G2 Noche, G1/G3 Descanso)', () => {
    const roster = getRosterForDate('2026-09-26');
    expect(roster.dateStr).toBe('2026-09-26');
    expect(roster.cycleDay).toBe(0);
    expect(roster.blockNumber).toBe(3);
    expect(roster.dayInBlock).toBe(1);
    expect(roster.dayShiftGuard.code).toBe('G4');
    expect(roster.nightShiftGuard.code).toBe('G2');
    expect(roster.offGuards.map(g => g.code)).toEqual(['G1', 'G3']);
    expect(roster.guardStatus.G1.shift).toBe('DESCANSO');
    expect(roster.guardStatus.G1.dayInStage).toBe(1);
    expect(roster.guardStatus.G1.totalDaysInStage).toBe(8);
  });

  it('should cycle identically every 16 days (4 blocks x 4 days)', () => {
    const base = getRosterForDate('2026-09-26');
    const nextCycle = getRosterForDate('2026-10-12'); // +16 días
    expect(nextCycle.cycleDay).toBe(base.cycleDay);
    expect(nextCycle.blockNumber).toBe(base.blockNumber);
    expect(nextCycle.dayShiftGuard.code).toBe(base.dayShiftGuard.code);
    expect(nextCycle.nightShiftGuard.code).toBe(base.nightShiftGuard.code);
  });

  it('should return all days of a month in getMonthRoster', () => {
    const sept = getMonthRoster(2026, 8); // 8 = Septiembre
    expect(sept.monthName).toBe('Septiembre');
    expect(sept.days.length).toBe(30);
    expect(sept.days[25].dateStr).toBe('2026-09-26');
  });

  it('should resolve DIA shift at 10:00 Lima time (15:00 UTC)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-26T15:00:00.000Z')); // 10:00 UTC-5

    const active = getCurrentActiveShift();
    expect(active.shiftName).toBe('DIA');
    expect(active.dateStr).toBe('2026-09-26');
    expect(active.activeGuard.code).toBe('G4');
    expect(active.nextGuard.code).toBe('G2');
  });

  it('should keep operational date on 2026-09-26 during NOCHE shift at 22:00 Lima (03:00 UTC next day) and 02:00 Lima', () => {
    vi.useFakeTimers();
    // 2026-09-27T03:00:00Z == 2026-09-26 22:00 UTC-5
    vi.setSystemTime(new Date('2026-09-27T03:00:00.000Z'));
    const lateNight = getCurrentActiveShift();
    expect(lateNight.shiftName).toBe('NOCHE');
    expect(lateNight.dateStr).toBe('2026-09-26');
    expect(lateNight.activeGuard.code).toBe('G2');

    // 2026-09-27T07:00:00Z == 2026-09-27 02:00 UTC-5 (antes de las 07:00 sigue siendo turno noche del 26)
    vi.setSystemTime(new Date('2026-09-27T07:00:00.000Z'));
    const earlyMorning = getCurrentActiveShift();
    expect(earlyMorning.shiftName).toBe('NOCHE');
    expect(earlyMorning.dateStr).toBe('2026-09-26');
    expect(earlyMorning.activeGuard.code).toBe('G2');
  });

  it('should format local date string without UTC shift', () => {
    const d = new Date(2026, 9, 5, 23, 30, 0);
    expect(getLocalDateString(d)).toBe('2026-10-05');
  });
});
