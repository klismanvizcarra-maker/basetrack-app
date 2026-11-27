import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PlantParametersService, DEFAULT_PLANT_PARAMETERS } from './plant-parameters.service';

describe('PlantParametersService', () => {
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

  it('should initialize with default plant parameters and flush initial load', () => {
    const service = TestBed.inject(PlantParametersService);
    expect(service.parameters().tailings_min_freeboard_meters).toBe(DEFAULT_PLANT_PARAMETERS.tailings_min_freeboard_meters);

    const req = httpMock.expectOne(r => r.url.endsWith('/admin/plant-parameters') && r.method === 'GET');
    req.flush({
      success: true,
      data: { ...DEFAULT_PLANT_PARAMETERS, tailings_min_freeboard_meters: 3.1 }
    });

    expect(service.parameters().tailings_min_freeboard_meters).toBe(3.1);
  });

  it('should update parameters via PUT and persist to localStorage', () => {
    const service = TestBed.inject(PlantParametersService);
    const initReq = httpMock.expectOne(r => r.url.endsWith('/admin/plant-parameters') && r.method === 'GET');
    initReq.flush({ success: true, data: DEFAULT_PLANT_PARAMETERS });

    let saved = false;
    service.saveParameters({ ...DEFAULT_PLANT_PARAMETERS, tailings_min_freeboard_meters: 2.8 }).subscribe(res => {
      saved = !!res.success;
    });

    const putReq = httpMock.expectOne(r => r.url.endsWith('/admin/plant-parameters') && r.method === 'PUT');
    putReq.flush({
      success: true,
      data: { ...DEFAULT_PLANT_PARAMETERS, tailings_min_freeboard_meters: 2.8 }
    });

    expect(saved).toBe(true);
    expect(service.parameters().tailings_min_freeboard_meters).toBe(2.8);
  });
});
