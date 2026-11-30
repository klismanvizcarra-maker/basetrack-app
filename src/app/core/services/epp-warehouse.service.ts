import { Injectable, inject, signal, computed, DestroyRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { getApiBaseUrl } from '../constants/api.config';
import { getRealtimeData, saveRealtimeData } from '../storage/local-store.util';
import { OfflineSyncService } from '../offline/offline-sync.service';
import { AuthService } from '../auth/auth.service';
import { isNetworkError } from '../../shared/utils/http-error.util';
import { siteToday } from '../../shared/utils/site-date.util';

export type EppCategory =
  | 'CABEZA'
  | 'RESPIRATORIA'
  | 'MANOS'
  | 'PIES'
  | 'OJOS'
  | 'AUDITIVA'
  | 'ALTURA'
  | 'CUERPO'
  | 'GENERAL';

export type EppMovementType = 'IN' | 'OUT' | 'ADJUST';

export interface EppItem {
  id: string;
  barcode: string;
  code: string;
  name: string;
  category: EppCategory;
  size: string | null;
  unit: string;
  stock_current: number;
  stock_min: number;
  max_per_withdrawal: number;
  location: string | null;
  description: string | null;
  is_active: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EppMovement {
  id: string;
  item_id: string;
  item_barcode: string;
  item_name: string;
  type: EppMovementType;
  quantity: number;
  stock_before: number;
  stock_after: number;
  user_id: string;
  user_name: string;
  user_dni: string | null;
  user_role: string | null;
  user_guardia: string | null;
  document_ref: string | null;
  reason: string | null;
  site_date: string;
  created_at: string;
}

export interface CreateEppItemInput {
  barcode?: string;
  code?: string;
  name: string;
  category: EppCategory;
  size?: string | null;
  unit: string;
  stock_current: number;
  stock_min: number;
  max_per_withdrawal: number;
  location?: string | null;
  description?: string | null;
  document_ref?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class EppWarehouseService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly offlineSync = inject(OfflineSyncService);
  private readonly authService = inject(AuthService);
  private readonly ITEMS_CACHE_KEY = 'basetrack_epp_items_cache';
  private readonly MOVEMENTS_CACHE_KEY = 'basetrack_epp_movements_cache';

  readonly items = signal<EppItem[]>(getRealtimeData<EppItem[]>(this.ITEMS_CACHE_KEY, []));
  readonly movements = signal<EppMovement[]>(getRealtimeData<EppMovement[]>(this.MOVEMENTS_CACHE_KEY, []));
  readonly loading = signal<boolean>(false);

  readonly lowStockCount = computed(
    () => this.items().filter((i) => i.is_active === 1 && i.stock_current > 0 && i.stock_current <= i.stock_min).length
  );
  readonly outOfStockCount = computed(
    () => this.items().filter((i) => i.is_active === 1 && i.stock_current === 0).length
  );
  readonly criticalAlertCount = computed(() => this.lowStockCount() + this.outOfStockCount());

  constructor() {
    if (typeof window !== 'undefined') {
      const onWsUpdate = (ev: Event) => {
        const detail = (ev as CustomEvent)?.detail;
        if (detail?.entity === 'epp') {
          this.loadItems().catch(() => {});
          this.loadMovements().catch(() => {});
        }
      };
      window.addEventListener('basetrack-ws-update', onWsUpdate);
      this.destroyRef.onDestroy(() => window.removeEventListener('basetrack-ws-update', onWsUpdate));
    }
  }

  async loadItems(includeInactive = false): Promise<EppItem[]> {
    this.loading.set(true);
    try {
      const query = includeInactive ? '?includeInactive=true' : '';
      const res = await firstValueFrom(
        this.http.get<{ success: boolean; data: EppItem[] }>(`${getApiBaseUrl()}/epp/items${query}`)
      );
      const list = res?.data || [];
      this.items.set(list);
      saveRealtimeData(this.ITEMS_CACHE_KEY, list, { skipBroadcast: true });
      return list;
    } catch (err) {
      if (isNetworkError(err)) {
        const cached = getRealtimeData<EppItem[]>(this.ITEMS_CACHE_KEY, []);
        this.items.set(cached);
        return cached;
      }
      throw err;
    } finally {
      this.loading.set(false);
    }
  }

  async findByBarcode(barcode: string): Promise<EppItem> {
    const clean = encodeURIComponent(barcode.trim());
    try {
      const res = await firstValueFrom(
        this.http.get<{ success: boolean; data: EppItem }>(`${getApiBaseUrl()}/epp/items/by-barcode/${clean}`)
      );
      return res.data;
    } catch (err) {
      if (isNetworkError(err)) {
        const match = this.items().find((i) => i.barcode === barcode.trim() && i.is_active === 1);
        if (match) return match;
      }
      throw err;
    }
  }

  async createItem(payload: CreateEppItemInput): Promise<EppItem> {
    const res = await firstValueFrom(
      this.http.post<{ success: boolean; data: EppItem }>(`${getApiBaseUrl()}/epp/items`, payload)
    );
    await this.loadItems();
    return res.data;
  }

  async updateItem(id: string, payload: Partial<CreateEppItemInput> & { is_active?: number }): Promise<EppItem> {
    const res = await firstValueFrom(
      this.http.patch<{ success: boolean; data: EppItem }>(`${getApiBaseUrl()}/epp/items/${id}`, payload)
    );
    await this.loadItems();
    return res.data;
  }

  async withdraw(payload: {
    item_id?: string;
    barcode?: string;
    quantity: number;
    reason?: string;
  }): Promise<{ item: EppItem; movement: EppMovement }> {
    const endpoint = `${getApiBaseUrl()}/epp/withdraw`;
    try {
      const res = await firstValueFrom(
        this.http.post<{ success: boolean; item: EppItem; movement: EppMovement }>(endpoint, payload)
      );
      this.upsertItemInState(res.item);
      this.movements.update((prev) => {
        const next = [res.movement, ...prev];
        saveRealtimeData(this.MOVEMENTS_CACHE_KEY, next, { skipBroadcast: true });
        return next;
      });
      return { item: res.item, movement: res.movement };
    } catch (err) {
      if (!isNetworkError(err)) throw err;
      return this.applyOfflineMovement(endpoint, payload, 'OUT', -Math.abs(payload.quantity));
    }
  }

  async restock(payload: {
    item_id?: string;
    barcode?: string;
    quantity: number;
    document_ref?: string;
    reason?: string;
  }): Promise<{ item: EppItem; movement: EppMovement }> {
    const endpoint = `${getApiBaseUrl()}/epp/restock`;
    try {
      const res = await firstValueFrom(
        this.http.post<{ success: boolean; item: EppItem; movement: EppMovement }>(endpoint, payload)
      );
      this.upsertItemInState(res.item);
      this.movements.update((prev) => {
        const next = [res.movement, ...prev];
        saveRealtimeData(this.MOVEMENTS_CACHE_KEY, next, { skipBroadcast: true });
        return next;
      });
      return { item: res.item, movement: res.movement };
    } catch (err) {
      if (!isNetworkError(err)) throw err;
      return this.applyOfflineMovement(endpoint, payload, 'IN', Math.abs(payload.quantity));
    }
  }

  async adjustStock(payload: {
    item_id: string;
    new_stock: number;
    reason: string;
  }): Promise<{ item: EppItem; movement: EppMovement }> {
    const endpoint = `${getApiBaseUrl()}/epp/adjust`;
    try {
      const res = await firstValueFrom(
        this.http.post<{ success: boolean; item: EppItem; movement: EppMovement }>(endpoint, payload)
      );
      this.upsertItemInState(res.item);
      this.movements.update((prev) => {
        const next = [res.movement, ...prev];
        saveRealtimeData(this.MOVEMENTS_CACHE_KEY, next, { skipBroadcast: true });
        return next;
      });
      return { item: res.item, movement: res.movement };
    } catch (err) {
      if (!isNetworkError(err)) throw err;
      const target = this.items().find((i) => i.id === payload.item_id);
      const delta = target ? payload.new_stock - target.stock_current : 0;
      return this.applyOfflineMovement(endpoint, payload, 'ADJUST', delta, payload.new_stock);
    }
  }

  async loadMovements(filters?: {
    type?: EppMovementType | '';
    date?: string;
    guardia?: string;
    item_id?: string;
    limit?: number;
  }): Promise<EppMovement[]> {
    const params = new URLSearchParams();
    if (filters?.type) params.set('type', filters.type);
    if (filters?.date) params.set('date', filters.date);
    if (filters?.guardia) params.set('guardia', filters.guardia);
    if (filters?.item_id) params.set('item_id', filters.item_id);
    if (filters?.limit) params.set('limit', String(filters.limit));

    const qs = params.toString();
    try {
      const res = await firstValueFrom(
        this.http.get<{ success: boolean; data: EppMovement[] }>(
          `${getApiBaseUrl()}/epp/movements${qs ? `?${qs}` : ''}`
        )
      );
      const list = res?.data || [];
      this.movements.set(list);
      if (!qs) saveRealtimeData(this.MOVEMENTS_CACHE_KEY, list, { skipBroadcast: true });
      return list;
    } catch (err) {
      if (isNetworkError(err)) {
        const cached = getRealtimeData<EppMovement[]>(this.MOVEMENTS_CACHE_KEY, []);
        this.movements.set(cached);
        return cached;
      }
      throw err;
    }
  }

  private async applyOfflineMovement(
    endpoint: string,
    payload: { item_id?: string; barcode?: string; quantity?: number; document_ref?: string; reason?: string },
    type: EppMovementType,
    delta: number,
    exactNewStock?: number
  ): Promise<{ item: EppItem; movement: EppMovement }> {
    const target = this.items().find(
      (i) => (payload.item_id && i.id === payload.item_id) || (payload.barcode && i.barcode === payload.barcode)
    );
    if (!target) {
      throw new Error('EPP no encontrado en caché local para operar sin conexión.');
    }
    const nextStock = exactNewStock !== undefined ? Math.max(0, exactNewStock) : Math.max(0, target.stock_current + delta);
    const updatedItem: EppItem = { ...target, stock_current: nextStock, updated_at: new Date().toISOString() };
    const u = this.authService.currentUser();
    const movement: EppMovement = {
      id: `offline_epp_${Date.now()}`,
      item_id: target.id,
      item_barcode: target.barcode,
      item_name: target.name,
      type,
      quantity: payload.quantity ?? Math.abs(delta),
      stock_before: target.stock_current,
      stock_after: nextStock,
      user_id: u?.id || 'offline',
      user_name: u?.fullName || u?.username || 'Operador (Offline)',
      user_dni: u?.document_id || null,
      user_role: u?.role || null,
      user_guardia: u?.shift || null,
      document_ref: payload.document_ref || null,
      reason: payload.reason ? `${payload.reason} (Pendiente Sync)` : 'Pendiente Sync',
      site_date: siteToday(),
      created_at: new Date().toISOString()
    };

    await this.offlineSync.queueAction(endpoint, 'POST', payload, `EPP ${type} (${target.name})`);
    this.upsertItemInState(updatedItem);
    this.movements.update((prev) => {
      const next = [movement, ...prev];
      saveRealtimeData(this.MOVEMENTS_CACHE_KEY, next, { skipBroadcast: true });
      return next;
    });
    return { item: updatedItem, movement };
  }

  private upsertItemInState(updated: EppItem): void {
    this.items.update((list) => {
      const idx = list.findIndex((i) => i.id === updated.id);
      const next = idx === -1 ? [updated, ...list] : list.map((item, i) => (i === idx ? updated : item));
      saveRealtimeData(this.ITEMS_CACHE_KEY, next, { skipBroadcast: true });
      return next;
    });
  }
}
