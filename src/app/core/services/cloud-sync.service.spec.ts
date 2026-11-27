import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CloudSyncService } from './cloud-sync.service';
import { saveRealtimeData, isDeviceLocalKey } from '../storage/local-store.util';

describe('CloudSyncService & LocalStore anti-echo', () => {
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

  it('should identify device-local keys so tokens and user state never replicate', () => {
    expect(isDeviceLocalKey('basetrack_token')).toBe(true);
    expect(isDeviceLocalKey('basetrack_user')).toBe(true);
    expect(isDeviceLocalKey('basetrack_device_id')).toBe(true);
    expect(isDeviceLocalKey('basetrack_sync_queue')).toBe(true);
    expect(isDeviceLocalKey('basetrack_pumps_telemetry')).toBe(false);
  });

  it('should enqueue operational mutations when WebSocket is disconnected and preserve queue without token', () => {
    const service = TestBed.inject(CloudSyncService);
    expect(service.pendingCount()).toBe(0);

    service.broadcastChange('pumps_telemetry', 'SET', [{ tag: 'PU001', status: 'Operativo' }], 'basetrack_pumps_telemetry');
    expect(service.pendingCount()).toBe(1);

    const storedQueue = JSON.parse(localStorage.getItem('basetrack_sync_queue') || '[]');
    expect(storedQueue.length).toBe(1);
    expect(storedQueue[0].entity).toBe('pumps_telemetry');
  });

  it('should not emit basetrack_local_change when saveRealtimeData uses skipBroadcast: true', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    saveRealtimeData('pumps_telemetry', [{ tag: 'PU001' }], { skipBroadcast: true });
    expect(dispatchSpy).not.toHaveBeenCalled();

    saveRealtimeData('pumps_telemetry', [{ tag: 'PU002' }]);
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    const event = dispatchSpy.mock.calls[0][0] as CustomEvent;
    expect(event.type).toBe('basetrack_local_change');
    expect(event.detail.key).toBe('basetrack_pumps_telemetry');
    dispatchSpy.mockRestore();
  });
});
