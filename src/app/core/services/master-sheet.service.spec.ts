import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MasterSheetService } from './master-sheet.service';

describe('MasterSheetService (Tiered Storage & Freeboard)', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should load cached window synchronously from localStorage and flush background fetch', () => {
    localStorage.setItem(
      'basetrack_master_sheet_records',
      JSON.stringify([
        { fecha: '2026-10-20', cotaCoronaMsnm: 4450, cotaEmbalseMsnm: 4446.8, elevacionCotaMsnm: 0, bordeLibreM: 3.2 },
        { fecha: '2026-10-19', cotaCoronaMsnm: 4450, cotaEmbalseMsnm: 4448.5, elevacionCotaMsnm: 0, bordeLibreM: 1.5 }
      ])
    );

    const service = TestBed.inject(MasterSheetService);
    expect(service.entries().length).toBe(2);
    expect(service.selectedDate()).toBe('2026-10-20');
    expect(service.freeboardEval().status).toBe('WARNING');

    service.selectDate('2026-10-19');
    expect(service.freeboardEval().status).toBe('CRITICAL');

    const req = httpMock.expectOne(r => r.url.endsWith('/dashboard/master-sheet'));
    req.flush({ success: true, data: [] });
  });
});
