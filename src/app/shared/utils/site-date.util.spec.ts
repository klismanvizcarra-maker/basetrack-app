import { describe, it, expect, vi, afterEach } from 'vitest';
import { siteToday } from './site-date.util';

describe('site-date.util (Perú UTC-5)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should stay on the same operational day at 23:30 Lima time (04:30 UTC next day)', () => {
    vi.useFakeTimers();
    // 2026-10-16T04:30:00Z == 2026-10-15 23:30 UTC-5
    vi.setSystemTime(new Date('2026-10-16T04:30:00.000Z'));
    expect(siteToday()).toBe('2026-10-15');
  });

  it('should advance to the next calendar day at 00:05 Lima time (05:05 UTC)', () => {
    vi.useFakeTimers();
    // 2026-10-16T05:05:00Z == 2026-10-16 00:05 UTC-5
    vi.setSystemTime(new Date('2026-10-16T05:05:00.000Z'));
    expect(siteToday()).toBe('2026-10-16');
  });
});
