import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PermissionsService } from './permissions.service';

describe('PermissionsService', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should grant full permissions to ADMIN without requiring server override', () => {
    localStorage.setItem('basetrack_token', JSON.stringify('h.e30.s'));
    localStorage.setItem(
      'basetrack_user',
      JSON.stringify({ id: 'u-marckv', username: 'Marckv', role: 'ADMIN', fullName: 'Marck Vizcarra', shift: 'ADMIN' })
    );

    const service = TestBed.inject(PermissionsService);
    expect(service.hasPermission('VIEW_ADMIN')).toBe(true);
    expect(service.hasPermission('CAN_DELETE_RECORDS')).toBe(true);
    expect(service.hasPermission('CAN_RECORD_DATA')).toBe(true);

    // AuthService + PermissionsService constructor requests
    httpMock.match(() => true).forEach(r => r.flush({ success: true, user: { id: 'u-marckv', username: 'Marckv', role: 'ADMIN' }, permissions: {} }));
  });

  it('should deny admin-only permissions for OPERATOR role by default', () => {
    localStorage.setItem('basetrack_token', JSON.stringify('h.e30.s'));
    localStorage.setItem(
      'basetrack_user',
      JSON.stringify({ id: 'u-op1', username: 'op1', role: 'OPERATOR', fullName: 'Operador 1', shift: 'G1' })
    );

    const service = TestBed.inject(PermissionsService);
    expect(service.hasPermission('VIEW_ADMIN')).toBe(false);
    expect(service.hasPermission('CAN_DELETE_RECORDS')).toBe(false);
    expect(service.hasPermission('VIEW_PUMPS')).toBe(true);

    httpMock.match(() => true).forEach(r => r.flush({ success: true, user: { id: 'u-op1', username: 'op1', role: 'OPERATOR' }, permissions: {} }));
  });
});
