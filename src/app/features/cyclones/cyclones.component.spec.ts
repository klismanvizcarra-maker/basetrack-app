import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CyclonesComponent } from './cyclones.component';

describe('CyclonesComponent (Edición estable de Hora)', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CyclonesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.match(() => true).forEach(r => r.flush({ success: true, data: [] }));
    localStorage.clear();
  });

  it('should update sample_time on all rows in the group without losing rows and keep trackByGroup stable', () => {
    const fixture = TestBed.createComponent(CyclonesComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.rawStationSamples = [
      {
        id: 'spl-1',
        station: comp.selectedStation,
        sample_time: '20:00',
        battery_tag: 'CY1',
        solids_feed: 42,
        solids_of: 20,
        solids_uf: 70,
        mesh200_feed: 24,
        mesh200_of: 23,
        mesh200_uf: 8.5,
        shift_code: comp.selectedShift === 'ALL' ? 'G1' : comp.selectedShift,
        date: comp.filterDate
      },
      {
        id: 'spl-2',
        station: comp.selectedStation,
        sample_time: '20:00',
        battery_tag: 'CY2',
        solids_feed: 41,
        solids_of: 19,
        solids_uf: 71,
        mesh200_feed: 24,
        mesh200_of: 22,
        mesh200_uf: 8.7,
        shift_code: comp.selectedShift === 'ALL' ? 'G1' : comp.selectedShift,
        date: comp.filterDate
      }
    ];
    comp.filterSamples();

    expect(comp.groupedSamples.length).toBe(1);
    const group = comp.groupedSamples[0];
    const keyBefore = comp.trackByGroup(0, group);

    comp.onGroupTimeChange(group, '21:30');

    expect(comp.groupedSamples.length).toBe(1);
    expect(comp.groupedSamples[0].time).toBe('21:30');
    expect(comp.groupedSamples[0].rows.every(r => r.sample_time === '21:30')).toBe(true);
    expect(comp.trackByGroup(0, comp.groupedSamples[0])).toBe(keyBefore);

    // Invalid/empty time restores previous valid time instead of breaking the group
    comp.onGroupTimeChange(comp.groupedSamples[0], '');
    expect(comp.groupedSamples[0].time).toBe('21:30');
  });
});
