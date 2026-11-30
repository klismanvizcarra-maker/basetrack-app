import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { IndexedDbService, SyncQueueItem } from '../storage/indexed-db.service';
import { getRealtimeData, saveRealtimeData } from '../storage/local-store.util';
import { firstValueFrom } from 'rxjs';
import { siteToday } from '../../shared/utils/site-date.util';

export interface FailedSyncItem {
  id: string;
  endpoint: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body: unknown;
  entityName: string;
  timestamp: string;
  failedAt: string;
  reason: string;
}

const FAILED_QUEUE_STORAGE_KEY = 'basetrack_offline_failed';

@Injectable({
  providedIn: 'root'
})
export class OfflineSyncService {
  private http = inject(HttpClient);
  private idb = inject(IndexedDbService);

  public isOnline = signal<boolean>(typeof window !== 'undefined' ? navigator.onLine : true);
  public pendingCount = signal<number>(0);
  public lastSyncTime = signal<string | null>(null);
  public isSyncing = signal<boolean>(false);
  public queueItems = signal<SyncQueueItem[]>([]);
  public failedItems = signal<FailedSyncItem[]>(getRealtimeData<FailedSyncItem[]>(FAILED_QUEUE_STORAGE_KEY, []));
  public showSyncModal = signal<boolean>(false);

  constructor() {
    this.purgeStaleQueueItems().then(() => this.refreshQueueStatus());

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        console.log('[OfflineSync] Conexión de red restablecida.');
        this.isOnline.set(true);
        this.syncPendingActions();
      });

      window.addEventListener('offline', () => {
        console.warn('[OfflineSync] Se perdió la conexión. Modo Offline activado.');
        this.isOnline.set(false);
      });
    }
  }

  async purgeStaleQueueItems(): Promise<void> {
    try {
      const items = await this.idb.getQueue();
      const now = Date.now();
      for (const item of items) {
        const itemAge = now - new Date(item.timestamp).getTime();
        // Discard stale items older than 24 hours or retried >= 3 times, preserving visibility
        if (itemAge > 24 * 60 * 60 * 1000 || (item.retryCount && item.retryCount >= 3)) {
          this.recordFailedItem(
            item,
            itemAge > 24 * 60 * 60 * 1000 ? 'Expirado (> 24h sin conexión)' : 'Máximo de reintentos alcanzado (3/3)'
          );
          await this.idb.removeFromQueue(item.id);
          console.log(`[OfflineSync] Movido a fallidos ítem obsoleto: ${item.entityName}`);
        }
      }
    } catch (e) {
      console.warn('[OfflineSync] Error purgando cola:', e);
    }
  }

  async clearQueue(): Promise<void> {
    try {
      const items = await this.idb.getQueue();
      for (const item of items) {
        await this.idb.removeFromQueue(item.id);
      }
      await this.refreshQueueStatus();
      console.log('[OfflineSync] Cola offline limpiada por completo.');
    } catch (e) {
      console.error('[OfflineSync] Error clearing queue:', e);
    }
  }

  async refreshQueueStatus(): Promise<void> {
    try {
      const items = await this.idb.getQueue();
      this.queueItems.set(items);
      this.pendingCount.set(items.length);
    } catch (e) {
      console.warn('[OfflineSync] Error refreshing queue status:', e);
    }
  }

  async queueAction(
    endpoint: string,
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    body: any,
    entityName: string
  ): Promise<void> {
    const item: Omit<SyncQueueItem, 'retryCount'> = {
      id: crypto.randomUUID ? crypto.randomUUID() : `offline_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      endpoint,
      method,
      body,
      timestamp: new Date().toISOString(),
      entityName
    };

    await this.idb.addToQueue(item);
    await this.refreshQueueStatus();
    console.log(`[OfflineSync] Acción encolada en IndexedDB: ${entityName} (Total pendientes: ${this.pendingCount()})`);

    // Si por alguna razón estamos online, intentar sincronizar de inmediato
    if (this.isOnline() && !this.isSyncing()) {
      this.syncPendingActions();
    }
  }

  async syncPendingActions(): Promise<void> {
    if (this.isSyncing()) return;
    const items = await this.idb.getQueue();
    if (items.length === 0) return;

    this.isSyncing.set(true);
    console.log(`[OfflineSync] Iniciando sincronización de ${items.length} acciones pendientes con el servidor...`);

    for (const item of items) {
      try {
        if (item.method === 'POST') {
          await firstValueFrom(this.http.post(item.endpoint, item.body));
        } else if (item.method === 'PATCH') {
          await firstValueFrom(this.http.patch(item.endpoint, item.body));
        } else if (item.method === 'PUT') {
          await firstValueFrom(this.http.put(item.endpoint, item.body));
        } else if (item.method === 'DELETE') {
          await firstValueFrom(this.http.delete(item.endpoint));
        }

        await this.idb.removeFromQueue(item.id);
        console.log(`[OfflineSync] Sincronizado con éxito: ${item.entityName}`);
      } catch (err: any) {
        console.error(`[OfflineSync] Error sincronizando ${item.entityName}:`, err);
        const status = err?.status;
        
        // Si es un error 4xx no recuperable, o error de servidor con 2 reintentos, o superó 3 reintentos, registrar y sacar de cola
        if ((status >= 400 && status < 500 && status !== 408) || (status >= 500 && item.retryCount >= 2) || item.retryCount >= 3) {
          const reason = err?.error?.error?.message || err?.error?.message || `Error HTTP ${status || 'de servidor'} (reintentos: ${item.retryCount || 0})`;
          this.recordFailedItem(item, reason);
          console.warn(`[OfflineSync] Movido a fallidos (status ${status}, retries: ${item.retryCount}): ${item.entityName}`);
          await this.idb.removeFromQueue(item.id);
        } else {
          await this.idb.incrementRetry(item.id);
        }

        // Si el servidor está caído o hay error de red, pausar para no saturar
        if (!navigator.onLine) {
          this.isOnline.set(false);
          break;
        }
      }
    }

    await this.refreshQueueStatus();
    this.isSyncing.set(false);
    this.lastSyncTime.set(new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  }

  async forceSyncNow(): Promise<void> {
    this.isOnline.set(navigator.onLine);
    await this.syncPendingActions();
  }

  openSyncDrawer(): void {
    this.refreshQueueStatus();
    this.showSyncModal.set(true);
  }

  closeSyncDrawer(): void {
    this.showSyncModal.set(false);
  }

  private recordFailedItem(item: SyncQueueItem, reason: string): void {
    const entry: FailedSyncItem = {
      id: item.id,
      endpoint: item.endpoint,
      method: item.method,
      body: item.body,
      entityName: item.entityName,
      timestamp: item.timestamp,
      failedAt: new Date().toISOString(),
      reason
    };
    const next = [entry, ...this.failedItems().filter((f) => f.id !== item.id)].slice(0, 25);
    this.failedItems.set(next);
    saveRealtimeData(FAILED_QUEUE_STORAGE_KEY, next, { skipBroadcast: true });
  }

  async retryFailedItem(id: string): Promise<void> {
    const found = this.failedItems().find((f) => f.id === id);
    if (!found) return;
    this.dismissFailedItem(id);
    await this.queueAction(found.endpoint, found.method, found.body, found.entityName);
  }

  dismissFailedItem(id: string): void {
    const next = this.failedItems().filter((f) => f.id !== id);
    this.failedItems.set(next);
    saveRealtimeData(FAILED_QUEUE_STORAGE_KEY, next, { skipBroadcast: true });
  }

  clearFailedItems(): void {
    this.failedItems.set([]);
    saveRealtimeData(FAILED_QUEUE_STORAGE_KEY, [], { skipBroadcast: true });
  }

  // Métodos de almacenamiento en caché para datos de módulos
  async saveModuleCache(key: string, data: any): Promise<void> {
    await this.idb.setCache(key, data);
  }

  async getModuleCache<T = any>(key: string): Promise<T | null> {
    return await this.idb.getCache<T>(key);
  }

  // Exportar respaldo de emergencia local en formato JSON
  async exportEmergencyBackupJson(): Promise<void> {
    try {
      const queue = await this.idb.getQueue();
      const backupData = {
        app: 'BASETRACK INDUSTRIAL APP',
        exportTimestamp: new Date().toISOString(),
        pendingQueueCount: queue.length,
        pendingActionsQueue: queue,
        localStorageSnapshot: {
          basetrack_user: typeof localStorage !== 'undefined' ? localStorage.getItem('basetrack_user') : null,
          basetrack_active_shift: typeof localStorage !== 'undefined' ? localStorage.getItem('basetrack_active_shift') : null,
          shift_handovers: typeof localStorage !== 'undefined' ? localStorage.getItem('shift_handovers') : null,
          pumps_realtime: typeof localStorage !== 'undefined' ? localStorage.getItem('pumps_realtime') : null,
          cyclones_realtime: typeof localStorage !== 'undefined' ? localStorage.getItem('cyclones_realtime') : null,
          tailings_realtime: typeof localStorage !== 'undefined' ? localStorage.getItem('tailings_realtime') : null,
        }
      };

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `BASETRACK_BACKUP_LOCAL_${siteToday()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('[OfflineSync] Error exportando respaldo JSON:', e);
    }
  }
}
