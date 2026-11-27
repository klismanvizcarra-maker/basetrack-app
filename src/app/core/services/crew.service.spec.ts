import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CrewService } from './crew.service';

describe('CrewService', () => {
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

  it('should sanitize legacy GUARDIA_A shift codes to G1 when loading cached members', () => {
    localStorage.setItem(
      'basetrack_crew_members',
      JSON.stringify([
        {
          id: 'm-1',
          name: 'GONGORA CUSI JOSE LUIS',
          document_id: '41234567',
          primary_role: 'SUPERVISOR',
          shift_code: 'GUARDIA_A',
          radio_channel: 'CH-1',
          status: 'EN_TURNO'
        }
      ])
    );

    const service = TestBed.inject(CrewService);
    service.loadCrew('GUARDIA_A').subscribe();

    httpMock.match(() => true).forEach(r => {
      if (r.request.url.includes('/crew/members')) {
        r.error(new ProgressEvent('error'));
      } else {
        r.flush({ success: true, data: [] });
      }
    });

    expect(service.allMembers().length).toBe(1);
    expect(service.allMembers()[0].shift_code).toBe('G1');

    const sup = service.getActiveSupervisorForShift('G1');
    expect(sup?.name).toBe('GONGORA CUSI JOSE LUIS');
  });
});
