import { Injectable, inject, signal, DestroyRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { getApiBaseUrl } from '../constants/api.config';
import { getRealtimeData, saveRealtimeData } from '../storage/local-store.util';
import { OfflineSyncService } from '../offline/offline-sync.service';
import { siteToday } from '../../shared/utils/site-date.util';
import { getCurrentActiveShift } from '../../shared/utils/roster.util';
import { isNetworkError } from '../../shared/utils/http-error.util';

export type FindingModule = 'PUMPS' | 'CYCLONES' | 'CYCLONES_1' | 'CYCLONES_2' | 'TAILINGS';
export type FindingSeverity = 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA';
export type FindingCategory = 'OPERACION' | 'MECANICA' | 'ELECTRICA' | 'INSTRUMENTACION' | 'SEGURIDAD';

export interface OperationalFinding {
  id: number | string;
  module: FindingModule;
  report_date: string;
  shift_code?: string;
  severity?: FindingSeverity;
  category?: FindingCategory;
  equipment_tag?: string | null;
  description: string;
  action_taken?: string | null;
  photo_url?: string | null;
  created_by: string;
  created_at: string;
}

export interface CreateFindingInput {
  module: FindingModule;
  report_date?: string;
  shift_code?: string;
  severity?: FindingSeverity;
  category?: FindingCategory;
  equipment_tag?: string | null;
  description: string;
  action_taken?: string | null;
  photo_url?: string | null;
}

interface FindingsListResponse {
  success: boolean;
  count: number;
  data: OperationalFinding[];
}

interface FindingCreateResponse {
  success: boolean;
  data: OperationalFinding;
}

@Injectable({
  providedIn: 'root'
})
export class FindingsService {
  private http = inject(HttpClient);
  private offlineSync = inject(OfflineSyncService);
  private destroyRef = inject(DestroyRef);

  private findingsByModule = signal<Record<FindingModule, OperationalFinding[]>>({
    PUMPS: [],
    CYCLONES: [],
    CYCLONES_1: [],
    CYCLONES_2: [],
    TAILINGS: []
  });

  private activeDateByModule: Partial<Record<FindingModule, string>> = {};

  constructor() {
    if (typeof window !== 'undefined') {
      const handler = (event: Event) => {
        const customEvent = event as CustomEvent<{
          source?: string;
          key?: string;
          entity?: string;
        }>;
        if (customEvent.detail?.source === 'local') return;
        const key = customEvent.detail?.key || '';
        const entity = customEvent.detail?.entity || '';
        if (entity === 'findings' || key === 'findings' || key.startsWith('basetrack_findings_')) {
          (['PUMPS', 'CYCLONES', 'CYCLONES_1', 'CYCLONES_2', 'TAILINGS'] as FindingModule[]).forEach((mod) => {
            if (this.activeDateByModule[mod]) {
              this.loadFindings(mod, this.activeDateByModule[mod]);
            }
          });
        }
      };
      window.addEventListener('basetrack_cloud_sync', handler);
      this.destroyRef.onDestroy(() => window.removeEventListener('basetrack_cloud_sync', handler));
    }
  }

  private storageKey(mod: FindingModule, dateStr: string): string {
    return `basetrack_findings_${mod.toLowerCase()}_${dateStr}`;
  }

  getFindings(mod: FindingModule): OperationalFinding[] {
    return this.findingsByModule()[mod] || [];
  }

  async loadFindings(mod: FindingModule, date?: string): Promise<OperationalFinding[]> {
    const targetDate = date || siteToday();
    this.activeDateByModule[mod] = targetDate;

    const cached = getRealtimeData<OperationalFinding[]>(this.storageKey(mod, targetDate), []);
    if (cached.length > 0 && this.getFindings(mod).length === 0) {
      this.setModuleFindings(mod, cached);
    }

    try {
      const res = await firstValueFrom(
        this.http.get<FindingsListResponse>(
          `${getApiBaseUrl()}/findings?module=${encodeURIComponent(mod)}&date=${encodeURIComponent(targetDate)}`
        )
      );
      const rows = Array.isArray(res?.data) ? res.data : [];
      this.setModuleFindings(mod, rows);
      saveRealtimeData(this.storageKey(mod, targetDate), rows, { skipBroadcast: true });
      return rows;
    } catch {
      return this.getFindings(mod);
    }
  }

  async addFinding(input: CreateFindingInput): Promise<OperationalFinding> {
    const targetDate = input.report_date || siteToday();
    const shift = input.shift_code || getCurrentActiveShift().activeGuard.code;
    const payload = {
      module: input.module,
      report_date: targetDate,
      shift_code: shift,
      severity: input.severity || 'MEDIA',
      category: input.category || 'OPERACION',
      equipment_tag: input.equipment_tag?.trim() || null,
      description: input.description.trim(),
      action_taken: input.action_taken?.trim() || null,
      photo_url: input.photo_url || null
    };

    try {
      const res = await firstValueFrom(
        this.http.post<FindingCreateResponse>(`${getApiBaseUrl()}/findings`, payload)
      );
      const created = res.data;
      const updated = [created, ...this.getFindings(input.module)];
      this.setModuleFindings(input.module, updated);
      saveRealtimeData(this.storageKey(input.module, targetDate), updated);
      return created;
    } catch (err) {
      if (isNetworkError(err) || !this.offlineSync.isOnline()) {
        const localFinding: OperationalFinding = {
          id: `local-${Date.now()}`,
          module: input.module,
          report_date: targetDate,
          shift_code: shift,
          severity: payload.severity,
          category: payload.category,
          equipment_tag: payload.equipment_tag,
          description: payload.description,
          action_taken: payload.action_taken,
          photo_url: payload.photo_url,
          created_by: 'Local (Pendiente Sync)',
          created_at: new Date().toISOString()
        };
        const updated = [localFinding, ...this.getFindings(input.module)];
        this.setModuleFindings(input.module, updated);
        saveRealtimeData(this.storageKey(input.module, targetDate), updated);
        await this.offlineSync.queueAction('/findings', 'POST', payload, 'Hallazgo Operacional');
        return localFinding;
      }
      throw err;
    }
  }

  async deleteFinding(id: number | string, mod: FindingModule, date?: string): Promise<void> {
    const targetDate = date || this.activeDateByModule[mod] || siteToday();
    const prev = this.getFindings(mod);
    const updated = prev.filter((item) => item.id !== id);
    this.setModuleFindings(mod, updated);
    saveRealtimeData(this.storageKey(mod, targetDate), updated);

    if (typeof id === 'string' && id.startsWith('local-')) {
      return;
    }

    try {
      await firstValueFrom(
        this.http.delete<{ success: boolean }>(`${getApiBaseUrl()}/findings/${id}`)
      );
    } catch (err) {
      if (isNetworkError(err) || !this.offlineSync.isOnline()) {
        await this.offlineSync.queueAction(`/findings/${id}`, 'DELETE', {}, 'Eliminar Hallazgo');
        return;
      }
      this.setModuleFindings(mod, prev);
      saveRealtimeData(this.storageKey(mod, targetDate), prev, { skipBroadcast: true });
      throw err;
    }
  }

  private setModuleFindings(mod: FindingModule, rows: OperationalFinding[]): void {
    this.findingsByModule.update((state) => ({
      ...state,
      [mod]: rows
    }));
  }
}
