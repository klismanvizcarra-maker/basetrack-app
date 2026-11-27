import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ShiftHandoverComponent } from './shift-handover.component';
import { getCurrentActiveShift } from '../../shared/utils/roster.util';

describe('ShiftHandoverComponent (Guardia y fecha actual)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ShiftHandoverComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.match(() => true).forEach(r => r.flush({ success: true, data: [] }));
    localStorage.clear();
  });

  it('should not show stale handover from a previous date as latestHandover and should align newHandover to today active guard', () => {
    const active = getCurrentActiveShift();
    localStorage.setItem(
      'basetrack_shift_handovers',
      JSON.stringify([
        {
          id: 'sh-old',
          shift_code: 'G1_DIA_0101',
          date: '2026-10-01',
          shift_type: 'DIA',
          outgoing_supervisor: 'SUPERVISOR ANTIGUO',
          incoming_supervisor: 'OTRO SUPERVISOR',
          plant_status: 'OK',
          tonnage_processed: 24000,
          status: 'ACCEPTED'
        }
      ])
    );

    const fixture = TestBed.createComponent(ShiftHandoverComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.latestHandover).toBeNull();
    expect(comp.handovers.length).toBe(1);
    expect(comp.newHandover.outgoing_guard).toBe(active.activeGuard.code);
    expect(comp.newHandover.incoming_guard).toBe(active.nextGuard.code);
    expect(comp.newHandover.shift_type).toBe(active.shiftName);
  });

  it('should prevent saving when outgoing and incoming guard are identical and allow markAllChecklistConforme', () => {
    const fixture = TestBed.createComponent(ShiftHandoverComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.markAllChecklistConforme();
    expect(comp.modalChecklist.every(c => c.status === 'CONFORME')).toBe(true);

    comp.newHandover.incoming_guard = comp.newHandover.outgoing_guard;
    expect(comp.hasDuplicateGuardOrSupervisor).toBe(true);

    const beforeCount = comp.handovers.length;
    comp.saveHandover();
    expect(comp.handovers.length).toBe(beforeCount);
    expect(comp.checklistError).toContain('distintos');
  });

  it('should report concise pending count when checklist items are incomplete', () => {
    const fixture = TestBed.createComponent(ShiftHandoverComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.saveHandover();
    expect(comp.pendingChecklistCount).toBe(5);
    expect(comp.checklistError).toContain('Faltan 5 de 5 puntos');
  });
});
