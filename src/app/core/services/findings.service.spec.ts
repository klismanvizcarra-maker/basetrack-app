import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FindingsService } from './findings.service';
import { OfflineSyncService } from '../offline/offline-sync.service';

describe('FindingsService', () => {
  let service: FindingsService;
  let httpMock: HttpTestingController;
  let offlineSyncMock: { isOnline: ReturnType<typeof vi.fn>; queueAction: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    offlineSyncMock = {
      isOnline: vi.fn().mockReturnValue(true),
      queueAction: vi.fn().mockResolvedValue(undefined)
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: OfflineSyncService, useValue: offlineSyncMock }
      ]
    });

    service = TestBed.inject(FindingsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should load findings from API and store them per module', async () => {
    const promise = service.loadFindings('PUMPS', '2026-11-27');

    const req = httpMock.expectOne((r) =>
      r.method === 'GET' && r.url.includes('/findings') && r.url.includes('module=PUMPS')
    );
    req.flush({
      success: true,
      count: 1,
      data: [
        {
          id: 10,
          module: 'PUMPS',
          report_date: '2026-11-27',
          shift_code: 'G1',
          description: 'Vibración leve en bomba 2',
          photo_url: null,
          created_by: 'Operador',
          created_at: '2026-11-27T10:00:00Z'
        }
      ]
    });

    const result = await promise;
    expect(result.length).toBe(1);
    expect(service.getFindings('PUMPS')[0].description).toBe('Vibración leve en bomba 2');
  });

  it('should add a finding via POST and prepend it to module findings', async () => {
    const promise = service.addFinding({
      module: 'CYCLONES',
      report_date: '2026-11-27',
      shift_code: 'G1',
      severity: 'ALTA',
      category: 'MECANICA',
      equipment_tag: 'CY-03',
      description: 'Desgaste en ápex CY3',
      action_taken: 'Programar cambio de ápex',
      photo_url: 'data:image/jpeg;base64,abc'
    });

    const req = httpMock.expectOne((r) => r.method === 'POST' && r.url.includes('/findings'));
    expect(req.request.body.module).toBe('CYCLONES');
    expect(req.request.body.severity).toBe('ALTA');
    expect(req.request.body.category).toBe('MECANICA');
    expect(req.request.body.equipment_tag).toBe('CY-03');
    req.flush({
      success: true,
      data: {
        id: 21,
        module: 'CYCLONES',
        report_date: '2026-11-27',
        shift_code: 'G1',
        severity: 'ALTA',
        category: 'MECANICA',
        equipment_tag: 'CY-03',
        description: 'Desgaste en ápex CY3',
        action_taken: 'Programar cambio de ápex',
        photo_url: 'data:image/jpeg;base64,abc',
        created_by: 'Operador',
        created_at: '2026-11-27T11:00:00Z'
      }
    });

    const created = await promise;
    expect(created.id).toBe(21);
    expect(service.getFindings('CYCLONES').length).toBe(1);
  });

  it('should queue finding offline when network fails', async () => {
    offlineSyncMock.isOnline.mockReturnValue(false);

    const promise = service.addFinding({
      module: 'TAILINGS',
      report_date: '2026-11-27',
      shift_code: 'G2',
      description: 'Nivel de espejo alto'
    });

    const req = httpMock.expectOne((r) => r.method === 'POST' && r.url.includes('/findings'));
    req.error(new ProgressEvent('error'));

    const created = await promise;
    expect(String(created.id).startsWith('local-')).toBe(true);
    expect(offlineSyncMock.queueAction).toHaveBeenCalledTimes(1);
    expect(service.getFindings('TAILINGS').length).toBe(1);
  });

  it('should delete a finding via DELETE', async () => {
    const loadPromise = service.loadFindings('PUMPS', '2026-11-27');
    const getReq = httpMock.expectOne((r) => r.method === 'GET' && r.url.includes('/findings'));
    getReq.flush({
      success: true,
      count: 1,
      data: [
        {
          id: 5,
          module: 'PUMPS',
          report_date: '2026-11-27',
          description: 'Hallazgo temporal',
          created_by: 'Operador',
          created_at: '2026-11-27T09:00:00Z'
        }
      ]
    });
    await loadPromise;

    const delPromise = service.deleteFinding(5, 'PUMPS', '2026-11-27');
    const delReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.includes('/findings/5'));
    delReq.flush({ success: true });
    await delPromise;

    expect(service.getFindings('PUMPS').length).toBe(0);
  });

  it('should load all incidents and update status to RESUELTO', async () => {
    const loadPromise = service.loadAllIncidents();
    const req = httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/findings'));
    req.flush({
      success: true,
      count: 1,
      data: [
        {
          id: 99,
          module: 'INCIDENTS',
          report_date: '2026-11-27',
          severity: 'ALTA',
          status: 'PENDIENTE',
          description: 'Sensor de nivel sin señal',
          created_by: 'Operador',
          created_at: '2026-11-27T10:00:00Z'
        }
      ]
    });
    await loadPromise;
    expect(service.allIncidents().length).toBe(1);

    const patchPromise = service.updateFindingStatus(99, 'RESUELTO', 'Cable reconectado', 'data:image/jpeg;base64,xyz');
    const patchReq = httpMock.expectOne((r) => r.method === 'PATCH' && r.url.includes('/findings/99/status'));
    expect(patchReq.request.body.status).toBe('RESUELTO');
    expect(patchReq.request.body.resolution_photo_url).toBe('data:image/jpeg;base64,xyz');
    patchReq.flush({
      success: true,
      data: {
        id: 99,
        module: 'INCIDENTS',
        report_date: '2026-11-27',
        severity: 'ALTA',
        status: 'RESUELTO',
        resolution_note: 'Cable reconectado',
        resolved_by: 'Operador',
        resolved_by_dni: '41234567',
        resolved_by_role: 'OPERADOR_BOMBAS',
        resolved_at: '2026-11-27T11:00:00Z',
        description: 'Sensor de nivel sin señal',
        created_by: 'Operador',
        created_at: '2026-11-27T10:00:00Z'
      }
    });
    await patchPromise;
    expect(service.allIncidents()[0].status).toBe('RESUELTO');
    expect(service.allIncidents()[0].resolved_by_dni).toBe('41234567');
  });
});
