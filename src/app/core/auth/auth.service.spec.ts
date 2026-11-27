import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AuthService } from './auth.service';

function makeJwt(expSecondsFromNow: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      id: 'u-test',
      username: 'Marckv',
      role: 'ADMIN',
      exp: Math.floor(Date.now() / 1000) + expSecondsFromNow
    })
  );
  return `${header}.${payload}.sig`;
}

describe('AuthService', () => {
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

  it('should start unauthenticated when no token is stored', () => {
    const service = TestBed.inject(AuthService);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentUser()).toBeNull();
    expect(service.isAdmin()).toBe(false);
  });

  it('should detect expired and valid JWT tokens via isTokenExpired', () => {
    const service = TestBed.inject(AuthService);
    expect(service.isTokenExpired(makeJwt(-60))).toBe(true);
    expect(service.isTokenExpired(makeJwt(3600))).toBe(false);
  });

  it('should purge expired or legacy demo tokens on initialization', () => {
    localStorage.setItem('basetrack_token', JSON.stringify(makeJwt(-120)));
    localStorage.setItem(
      'basetrack_user',
      JSON.stringify({ id: 'u-1', username: 'Marckv', role: 'ADMIN', fullName: 'Marck Vizcarra' })
    );

    const service = TestBed.inject(AuthService);
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('basetrack_token')).toBeNull();
  });

  it('should restore valid session and expose role signals', () => {
    localStorage.setItem('basetrack_token', JSON.stringify(makeJwt(3600)));
    localStorage.setItem(
      'basetrack_user',
      JSON.stringify({
        id: 'u-marckv',
        username: 'Marckv',
        role: 'ADMIN',
        fullName: 'Marck Vizcarra',
        shift: 'ADMIN'
      })
    );

    const service = TestBed.inject(AuthService);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.isAdmin()).toBe(true);
    expect(service.isSupervisor()).toBe(true);

    // Constructor triggers refreshCurrentUser() when a token exists
    const req = httpMock.expectOne(r => r.url.endsWith('/auth/me'));
    req.flush({
      user: {
        id: 'u-marckv',
        username: 'Marckv',
        role: 'ADMIN',
        fullName: 'Marck Vizcarra',
        shift: 'ADMIN'
      }
    });
  });
});
