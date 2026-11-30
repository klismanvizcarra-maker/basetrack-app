import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, catchError, of } from 'rxjs';
import { getApiBaseUrl } from '../constants/api.config';
import { getRealtimeData, saveRealtimeData } from '../storage/local-store.util';
import { CloudSyncService } from './cloud-sync.service';
import { OfflineSyncService } from '../offline/offline-sync.service';
import { isNetworkError } from '../../shared/utils/http-error.util';

export interface VehicleInfo {
  id?: string;
  plate: string;
  tag: string;
  model: string;
  color: string;
  area: string;
  baseOdometer: number;
  currentOdometer: number;
  lastChecklistDate: string | null;
  lastChecklistTime: string | null;
  lastDriverName: string | null;
  lastOperationalStatus: 'APTO' | 'OBSERVADO' | 'NO_APTO';
  totalChecklists: number;
  is_active?: number | boolean;
  created_at?: string;
  updated_at?: string;
}

export interface InspectionCheckItem {
  id: string;
  category: string;
  name: string;
  status: 'B' | 'M' | 'NA'; // Bueno, Malo, No Aplica
  observation?: string;
}

export interface VehicleChecklist {
  id: string;
  vehicle_plate: string;
  date: string;
  time: string;
  shift: 'G1' | 'G2' | 'G3' | 'G4';
  shift_type: 'DIA' | 'NOCHE';
  driver_name: string;
  driver_dni: string;
  driver_license?: string;
  odometer: number;
  items: InspectionCheckItem[];
  has_observations: boolean;
  observation_notes?: string;
  photo_url?: string;
  operational_status: 'APTO' | 'OBSERVADO' | 'NO_APTO';
  created_at?: string;
}

export interface HandoverVehicleObservation {
  plate: string;
  tag: string;
  model: string;
  area: string;
  date: string;
  time: string;
  shift: string;
  shiftType?: string;
  driverName: string;
  driverDni: string;
  driverLicense?: string;
  odometer: number;
  operationalStatus: 'OBSERVADO' | 'NO_APTO';
  observationNotes: string;
  photoUrl?: string;
  defectiveItems: Array<{ category: string; name: string; observation?: string }>;
}

export const OFFICIAL_VEHICLES_METADATA: VehicleInfo[] = [
  {
    id: 'veh-bmc715',
    plate: 'BMC715',
    tag: 'CAM-01',
    model: 'Toyota Hilux 4x4 Turbodiésel',
    color: 'Blanco Industrial',
    area: 'Supervisión de Operaciones',
    baseOdometer: 48250,
    currentOdometer: 48250,
    lastChecklistDate: null,
    lastChecklistTime: null,
    lastDriverName: null,
    lastOperationalStatus: 'APTO',
    totalChecklists: 0,
    is_active: 1
  },
  {
    id: 'veh-bks921',
    plate: 'BKS921',
    tag: 'CAM-02',
    model: 'Toyota Hilux 4x4 Turbodiésel',
    color: 'Blanco Industrial',
    area: 'Operaciones Bombas / Molienda',
    baseOdometer: 53120,
    currentOdometer: 53120,
    lastChecklistDate: null,
    lastChecklistTime: null,
    lastDriverName: null,
    lastOperationalStatus: 'APTO',
    totalChecklists: 0,
    is_active: 1
  },
  {
    id: 'veh-bks913',
    plate: 'BKS913',
    tag: 'CAM-03',
    model: 'Toyota Hilux 4x4 Turbodiésel',
    color: 'Blanco Industrial',
    area: 'Operaciones Ciclones / Planta',
    baseOdometer: 39800,
    currentOdometer: 39800,
    lastChecklistDate: null,
    lastChecklistTime: null,
    lastDriverName: null,
    lastOperationalStatus: 'APTO',
    totalChecklists: 0,
    is_active: 1
  },
  {
    id: 'veh-bps747',
    plate: 'BPS747',
    tag: 'CAM-04',
    model: 'Toyota Hilux 4x4 Turbodiésel',
    color: 'Blanco Industrial',
    area: 'Presa de Relaves / Auxiliares',
    baseOdometer: 61400,
    currentOdometer: 61400,
    lastChecklistDate: null,
    lastChecklistTime: null,
    lastDriverName: null,
    lastOperationalStatus: 'APTO',
    totalChecklists: 0,
    is_active: 1
  }
];

export const DEFAULT_INSPECTION_ITEMS: InspectionCheckItem[] = [
  // 1. Luces y Sistema Eléctrico
  { id: 'luces_principales', category: 'Luces y Eléctrico', name: 'Luces altas, bajas y de posición', status: 'B' },
  { id: 'luces_freno_retro', category: 'Luces y Eléctrico', name: 'Luces de freno y marcha atrás (retro)', status: 'B' },
  { id: 'direccionales_intermitentes', category: 'Luces y Eléctrico', name: 'Luces direccionales e intermitentes de emergencia', status: 'B' },
  { id: 'circulina_pertiga', category: 'Luces y Eléctrico', name: 'Circulina estroboscópica y pértiga con luz LED', status: 'B' },
  { id: 'alarma_retroceso_bocina', category: 'Luces y Eléctrico', name: 'Alarma sonora de retroceso y bocina de cabina', status: 'B' },
  { id: 'faros_neblineros', category: 'Luces y Eléctrico', name: 'Faros neblineros frontales operativos', status: 'B' },

  // 2. Niveles de Fluidos y Mecánica
  { id: 'nivel_aceite_motor', category: 'Niveles y Motor', name: 'Nivel y estado de aceite de motor (varilla)', status: 'B' },
  { id: 'nivel_refrigerante', category: 'Niveles y Motor', name: 'Nivel de refrigerante en depósito / radiador', status: 'B' },
  { id: 'liquido_frenos_embrague', category: 'Niveles y Motor', name: 'Nivel de líquido de frenos y embrague', status: 'B' },
  { id: 'direccion_hidraulica', category: 'Niveles y Motor', name: 'Líquido de dirección hidráulica sin fugas', status: 'B' },
  { id: 'fugas_visibles', category: 'Niveles y Motor', name: 'Inspección inferior libre de goteos o fugas visibles', status: 'B' },

  // 3. Neumáticos y Rodamiento
  { id: 'presion_neumaticos', category: 'Neumáticos', name: 'Presión de inflado en las 4 ruedas (32-35 PSI)', status: 'B' },
  { id: 'cocada_desgaste', category: 'Neumáticos', name: 'Profundidad de cocada / banda de rodamiento adecuada', status: 'B' },
  { id: 'neumatico_repuesto', category: 'Neumáticos', name: 'Neumático de repuesto con presión correcta', status: 'B' },
  { id: 'ajuste_tuercas', category: 'Neumáticos', name: 'Espárragos y tuercas completas con seguro/torque', status: 'B' },

  // 4. Cabina, Visibilidad y Frenos
  { id: 'cinturones_seguridad', category: 'Cabina y Frenos', name: 'Cinturones de 3 puntos operativos en todos los asientos', status: 'B' },
  { id: 'parabrisas_espejos', category: 'Cabina y Frenos', name: 'Parabrisas, lunas y espejos retrovisores limpios y sin trizaduras', status: 'B' },
  { id: 'limpiaparabrisas_plumillas', category: 'Cabina y Frenos', name: 'Plumillas limpiaparabrisas y líquido eyector', status: 'B' },
  { id: 'freno_servicio', category: 'Cabina y Frenos', name: 'Eficacia del freno de servicio (pedal firme sin esponjosidad)', status: 'B' },
  { id: 'freno_estacionamiento', category: 'Cabina y Frenos', name: 'Freno de mano / estacionamiento bloquea correctamente', status: 'B' },

  // 5. Equipo de Emergencia Minero
  { id: 'extintor_pqs', category: 'Equipo Emergencia', name: 'Extintor PQS de 6 o 9 kg vigente con manómetro en verde', status: 'B' },
  { id: 'botiquin_primeros_auxilios', category: 'Equipo Emergencia', name: 'Botiquín de primeros auxilios completo e inspeccionado', status: 'B' },
  { id: 'tacos_seguridad', category: 'Equipo Emergencia', name: '2 cuñas o tacos de seguridad de poliuretano/madera dura', status: 'B' },
  { id: 'conos_seguridad', category: 'Equipo Emergencia', name: '2 conos de seguridad reflectivos de 28 pulgadas', status: 'B' },
  { id: 'gata_llave_ruedas', category: 'Equipo Emergencia', name: 'Gata hidráulica de botella y llave de ruedas', status: 'B' },
  { id: 'jaula_antivuelco', category: 'Equipo Emergencia', name: 'Barra / jaula antivuelco certificada interna y externa', status: 'B' },

  // 6. Documentación Oficial
  { id: 'soat_vigente', category: 'Documentación', name: 'SOAT vigente y póliza de seguro vehicular', status: 'B' },
  { id: 'revision_tecnica', category: 'Documentación', name: 'Certificado de Inspección Técnica Vehicular vigente', status: 'B' },
  { id: 'tarjeta_propiedad', category: 'Documentación', name: 'Tarjeta de identificación vehicular en guantera', status: 'B' }
];

export const SAMPLE_INITIAL_CHECKLISTS: Record<string, VehicleChecklist[]> = {
  'BMC715': [],
  'BKS921': [],
  'BKS913': [],
  'BPS747': []
};

@Injectable({
  providedIn: 'root'
})
export class VehicleChecklistService {
  private http = inject(HttpClient);
  private cloudSync = inject(CloudSyncService);
  private offlineSync = inject(OfflineSyncService);

  private get apiUrl(): string {
    return `${getApiBaseUrl()}/vehicles`;
  }

  // Reactive State Signals
  public vehiclesSignal = signal<VehicleInfo[]>(this.loadCachedVehicles());
  public selectedPlateSignal = signal<string>('BMC715');
  public checklistsSignal = signal<VehicleChecklist[]>([]);
  public isLoadingSignal = signal<boolean>(false);

  // Computed views
  public vehicles = computed(() => this.vehiclesSignal());
  public selectedPlate = computed(() => this.selectedPlateSignal());
  public currentVehicle = computed(() => {
    const plate = this.selectedPlateSignal();
    return this.vehiclesSignal().find(v => v.plate === plate) || this.vehiclesSignal()[0];
  });
  public checklists = computed(() => this.checklistsSignal());
  public isLoading = computed(() => this.isLoadingSignal());

  constructor() {
    this.refreshVehicles();
    this.selectVehicle('BMC715');
  }

  public selectVehicle(plate: string): void {
    this.selectedPlateSignal.set(plate);
    this.loadChecklistsForPlate(plate);
  }

  public refreshVehicles(): void {
    this.http.get<{ success: boolean; data: VehicleInfo[] }>(`${this.apiUrl}/summary`).pipe(
      tap(res => {
        if (res && res.success && Array.isArray(res.data)) {
          this.vehiclesSignal.set(res.data);
          saveRealtimeData('basetrack_vehicles_summary', res.data, { skipBroadcast: true });
          // If selectedPlate is no longer active or empty, set to first available
          const activePlates = res.data.filter(v => v.is_active !== 0 && v.is_active !== false);
          if (activePlates.length > 0 && !activePlates.some(v => v.plate === this.selectedPlateSignal())) {
            this.selectedPlateSignal.set(activePlates[0].plate);
          }
        }
      }),
      catchError(() => {
        return of({ success: false, data: this.loadCachedVehicles() });
      })
    ).subscribe();
  }

  public loadChecklistsForPlate(plate: string): void {
    if (!plate) return;
    this.isLoadingSignal.set(true);

    // 1. Immediately display cached checklists for this plate with fallback to sample history
    const initialSamples = SAMPLE_INITIAL_CHECKLISTS[plate] || [];
    let cached = getRealtimeData<VehicleChecklist[]>(`basetrack_checklists_${plate}`, []);
    if (!Array.isArray(cached) || cached.length === 0) {
      cached = [...initialSamples];
      saveRealtimeData(`basetrack_checklists_${plate}`, cached, { skipBroadcast: true });
    }
    this.checklistsSignal.set(cached);

    // 2. Fetch remote update from Cloud backend
    this.http.get<{ success: boolean; data: any[] }>(`${this.apiUrl}/checklists?plate=${plate}`).pipe(
      tap(res => {
        this.isLoadingSignal.set(false);
        if (res && res.success && Array.isArray(res.data)) {
          const remoteMapped: VehicleChecklist[] = res.data.map(item => ({
            id: item.id,
            vehicle_plate: item.vehicle_plate,
            date: item.date,
            time: item.time,
            shift: item.shift,
            shift_type: item.shift_type,
            driver_name: item.driver_name,
            driver_dni: item.driver_dni,
            driver_license: item.driver_license,
            odometer: item.odometer,
            items: item.items || [],
            has_observations: Boolean(item.has_observations),
            observation_notes: item.observation_notes,
            photo_url: item.photo_url,
            operational_status: item.operational_status,
            created_at: item.created_at
          }));

          // Deduplicate remote + local cached + initialSamples by both ID and logical uniqueness
          const seenIds = new Set<string>();
          const seenLogical = new Set<string>();
          const deduplicated: VehicleChecklist[] = [];

          for (const item of [...remoteMapped, ...cached, ...initialSamples]) {
            if (!item || !item.id) continue;
            if (seenIds.has(item.id)) continue;

            const logicalKey = `${item.vehicle_plate}_${item.date}_${item.time}_${item.odometer}_${item.driver_dni}`;
            if (seenLogical.has(logicalKey)) continue;

            seenIds.add(item.id);
            seenLogical.add(logicalKey);
            deduplicated.push(item);
          }

          const merged = deduplicated.sort((a, b) => (b.date + ' ' + b.time).localeCompare(a.date + ' ' + a.time));

          if (this.selectedPlateSignal() === plate) {
            this.checklistsSignal.set(merged);
          }
          saveRealtimeData(`basetrack_checklists_${plate}`, merged, { skipBroadcast: true });
        }
      }),
      catchError(err => {
        this.isLoadingSignal.set(false);
        console.warn(`[VehicleChecklistService] Backend no disponible para placa ${plate}, usando caché offline:`, err);
        return of({ success: false, data: cached });
      })
    ).subscribe();
  }

  public saveChecklist(checklist: Omit<VehicleChecklist, 'id'>): Observable<{ success: boolean; id?: string }> {
    const newId = 'chk-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const completeChecklist: VehicleChecklist = {
      ...checklist,
      id: newId,
      created_at: new Date().toISOString()
    };

    const targetPlate = checklist.vehicle_plate;
    const initialSamples = SAMPLE_INITIAL_CHECKLISTS[targetPlate] || [];
    let currentList = getRealtimeData<VehicleChecklist[]>(`basetrack_checklists_${targetPlate}`, initialSamples);
    if (!Array.isArray(currentList) || currentList.length === 0) {
      currentList = [...initialSamples];
    }

    // Prepend new checklist and deduplicate by logical key and id
    const logicalKeyNew = `${completeChecklist.vehicle_plate}_${completeChecklist.date}_${completeChecklist.time}_${completeChecklist.odometer}_${completeChecklist.driver_dni}`;
    const filtered = currentList.filter(item => {
      if (item.id === newId) return false;
      const k = `${item.vehicle_plate}_${item.date}_${item.time}_${item.odometer}_${item.driver_dni}`;
      return k !== logicalKeyNew;
    });
    const updatedList = [completeChecklist, ...filtered];
    saveRealtimeData(`basetrack_checklists_${targetPlate}`, updatedList);

    // If currently selected plate matches, update signal immediately
    if (this.selectedPlateSignal() === targetPlate) {
      this.checklistsSignal.set(updatedList);
    }

    // Update vehicle summary locally
    const currentVehicles = this.vehiclesSignal();
    const updatedVehicles = currentVehicles.map(v => {
      if (v.plate === targetPlate) {
        return {
          ...v,
          currentOdometer: Math.max(v.currentOdometer || 0, checklist.odometer),
          lastChecklistDate: checklist.date,
          lastChecklistTime: checklist.time,
          lastDriverName: checklist.driver_name,
          lastOperationalStatus: checklist.operational_status,
          totalChecklists: (v.totalChecklists || 0) + 1
        };
      }
      return v;
    });
    this.vehiclesSignal.set(updatedVehicles);
    saveRealtimeData('basetrack_vehicles_summary', updatedVehicles);

    // Send to central Cloud backend
    const payload = {
      id: newId,
      vehicle_plate: checklist.vehicle_plate,
      date: checklist.date,
      time: checklist.time,
      shift: checklist.shift,
      shift_type: checklist.shift_type,
      driver_name: checklist.driver_name,
      driver_dni: checklist.driver_dni,
      driver_license: checklist.driver_license,
      odometer: checklist.odometer,
      items: checklist.items,
      has_observations: checklist.has_observations,
      observation_notes: checklist.observation_notes,
      photo_url: checklist.photo_url,
      operational_status: checklist.operational_status
    };

    return new Observable(observer => {
      this.http.post<{ success: boolean; id: string }>(`${this.apiUrl}/checklists`, payload).subscribe({
        next: (res) => {
          const finalId = res?.id || newId;
          if (finalId !== newId) {
            const list = getRealtimeData<VehicleChecklist[]>(`basetrack_checklists_${targetPlate}`, []);
            const updated = list.map(item => item.id === newId ? { ...item, id: finalId } : item);
            saveRealtimeData(`basetrack_checklists_${targetPlate}`, updated);
            if (this.selectedPlateSignal() === targetPlate) {
              this.checklistsSignal.set(updated);
            }
          }
          this.refreshVehicles();
          observer.next({ success: true, id: finalId });
          observer.complete();
        },
        error: (err) => {
          if (isNetworkError(err)) {
            this.offlineSync
              .queueAction(`${this.apiUrl}/checklists`, 'POST', payload, `Checklist 4x4 (${targetPlate})`)
              .catch(() => {});
          }
          console.warn('[VehicleChecklistService] Guardado en modo local contingencia:', err);
          observer.next({ success: true, id: newId });
          observer.complete();
        }
      });
    });
  }

  // -------------------------------------------------------------
  // Fleet Management (Padrón de Camionetas Mineras - Admin Actions)
  // -------------------------------------------------------------

  public getAllVehiclesAdmin(): Observable<{ success: boolean; data: VehicleInfo[] }> {
    return this.http.get<{ success: boolean; data: VehicleInfo[] }>(`${this.apiUrl}?includeInactive=true`).pipe(
      tap(res => {
        if (res && res.success && Array.isArray(res.data)) {
          this.vehiclesSignal.set(res.data);
          // Caché de una lectura GET: no debe emitirse como cambio local (ADR-014/015)
          saveRealtimeData('basetrack_vehicles_summary', res.data, { skipBroadcast: true });
        }
      })
    );
  }

  public createVehicle(vehicle: {
    plate: string;
    tag: string;
    model: string;
    color: string;
    area: string;
    baseOdometer: number;
    is_active?: number | boolean;
  }): Observable<{ success: boolean; data?: VehicleInfo; message?: string }> {
    return this.http.post<{ success: boolean; data?: VehicleInfo; message?: string }>(this.apiUrl, vehicle).pipe(
      tap(res => {
        if (res && res.success && res.data) {
          const current = this.vehiclesSignal();
          const exists = current.some(v => v.plate === res.data!.plate);
          const updated = exists
            ? current.map(v => v.plate === res.data!.plate ? { ...v, ...res.data } : v)
            : [...current, res.data];
          this.vehiclesSignal.set(updated);
          saveRealtimeData('basetrack_vehicles_summary', updated);
        }
      })
    );
  }

  public updateVehicle(idOrPlate: string, vehicle: Partial<VehicleInfo>): Observable<{ success: boolean; data?: VehicleInfo; message?: string }> {
    return this.http.put<{ success: boolean; data?: VehicleInfo; message?: string }>(`${this.apiUrl}/${idOrPlate}`, vehicle).pipe(
      tap(res => {
        if (res && res.success && res.data) {
          const updatedList = this.vehiclesSignal().map(v => 
            (v.id === idOrPlate || v.plate === idOrPlate) ? { ...v, ...res.data } : v
          );
          this.vehiclesSignal.set(updatedList);
          saveRealtimeData('basetrack_vehicles_summary', updatedList);
          if (res.data.plate && this.selectedPlateSignal() === idOrPlate) {
            this.selectedPlateSignal.set(res.data.plate);
          }
        }
      })
    );
  }

  public toggleVehicleStatus(idOrPlate: string, isActive?: boolean): Observable<{ success: boolean; message?: string; is_active?: number }> {
    return this.http.patch<{ success: boolean; message?: string; is_active?: number }>(`${this.apiUrl}/${idOrPlate}/status`, { is_active: isActive }).pipe(
      tap(res => {
        if (res && res.success) {
          const newStatus = res.is_active !== undefined ? res.is_active : (isActive ? 1 : 0);
          const updatedList = this.vehiclesSignal().map(v => 
            (v.id === idOrPlate || v.plate === idOrPlate) ? { ...v, is_active: newStatus } : v
          );
          this.vehiclesSignal.set(updatedList);
          saveRealtimeData('basetrack_vehicles_summary', updatedList);
        }
      })
    );
  }

  public deleteVehicle(idOrPlate: string): Observable<{ success: boolean; message?: string; decommissioned?: boolean }> {
    return this.http.delete<{ success: boolean; message?: string; decommissioned?: boolean }>(`${this.apiUrl}/${idOrPlate}`).pipe(
      tap(res => {
        if (res && res.success) {
          if (res.decommissioned) {
            const updatedList = this.vehiclesSignal().map(v => 
              (v.id === idOrPlate || v.plate === idOrPlate) ? { ...v, is_active: 0 } : v
            );
            this.vehiclesSignal.set(updatedList);
            saveRealtimeData('basetrack_vehicles_summary', updatedList);
          } else {
            const updatedList = this.vehiclesSignal().filter(v => v.id !== idOrPlate && v.plate !== idOrPlate);
            this.vehiclesSignal.set(updatedList);
            saveRealtimeData('basetrack_vehicles_summary', updatedList);
          }
        }
      })
    );
  }

  /**
   * Obtiene exclusivamente los vehículos con estado OBSERVADO o NO_APTO en su checklist más reciente.
   * Regla estricta: Si el vehículo está en estado APTO (Verde) sin fallas, se EXCLUYE totalmente del informe.
   */
  public getObservedOrNonAptoVehicles(customList?: VehicleChecklist[]): HandoverVehicleObservation[] {
    const activeVehicles = this.vehiclesSignal().filter(v => v.is_active !== 0 && v.is_active !== false);
    const plates = activeVehicles.map(v => v.plate);
    const vehiclesMeta = this.vehiclesSignal();
    const result: HandoverVehicleObservation[] = [];

    for (const plate of plates) {
      const meta = vehiclesMeta.find(v => v.plate === plate) || OFFICIAL_VEHICLES_METADATA.find(v => v.plate === plate);
      
      let latest: VehicleChecklist | null = null;
      if (customList && customList.length > 0) {
        const forPlate = customList.filter(c => c.vehicle_plate === plate);
        if (forPlate.length > 0) {
          latest = forPlate.sort((a, b) => (b.date + ' ' + b.time).localeCompare(a.date + ' ' + a.time))[0];
        }
      }

      if (!latest) {
        const initial = SAMPLE_INITIAL_CHECKLISTS[plate] || [];
        const cached = getRealtimeData<VehicleChecklist[]>(`basetrack_checklists_${plate}`, initial);
        if (cached && cached.length > 0) {
          latest = cached[0];
        }
      }

      if (!latest) continue;

      // REGLA ESTRICTA: Solo incluir si tiene observaciones o NO es APTO
      const hasDefectiveItems = Array.isArray(latest.items) && latest.items.some(i => i.status === 'M');
      const hasObsNotes = Boolean(latest.observation_notes && latest.observation_notes.trim().length > 0);
      const isNotApto = latest.operational_status === 'NO_APTO';
      const isObservado = latest.operational_status === 'OBSERVADO';
      const hasObsFlag = Boolean(latest.has_observations);

      const requiresInclusion = isNotApto || isObservado || hasObsFlag || hasDefectiveItems || (hasObsNotes && latest.operational_status !== 'APTO');

      // Si es VERDE APTO (sin observaciones ni fallas), NO SE INCLUYE EN EL INFORME
      if (!requiresInclusion) {
        continue;
      }

      const defectiveItems = (latest.items || [])
        .filter(i => i.status === 'M' || (i.observation && i.observation.trim().length > 0))
        .map(i => ({
          category: i.category,
          name: i.name,
          observation: i.observation || ''
        }));

      let notes = (latest.observation_notes || '').trim();
      if (!notes && defectiveItems.length > 0) {
        notes = defectiveItems.map(d => `${d.name}: ${d.observation || 'Con falla técnica'}`).join('; ');
      }
      if (!notes) {
        notes = isNotApto ? 'Unidad fuera de servicio por no conformidad en inspección técnica.' : 'Inspección pre-uso registra observaciones operativas.';
      }

      result.push({
        plate: latest.vehicle_plate,
        tag: meta?.tag || 'CAM',
        model: meta?.model || 'Toyota Hilux 4x4 Turbodiésel',
        area: meta?.area || 'Operaciones de Planta',
        date: latest.date,
        time: latest.time,
        shift: latest.shift ? `${latest.shift} (${latest.shift_type || ''})` : (latest.shift_type || ''),
        shiftType: latest.shift_type,
        driverName: latest.driver_name || 'Conductor asignado',
        driverDni: latest.driver_dni || '---',
        driverLicense: latest.driver_license,
        odometer: latest.odometer || meta?.baseOdometer || 0,
        operationalStatus: isNotApto ? 'NO_APTO' : 'OBSERVADO',
        observationNotes: notes,
        photoUrl: latest.photo_url,
        defectiveItems
      });
    }

    return result;
  }

  private loadCachedVehicles(): VehicleInfo[] {
    return getRealtimeData<VehicleInfo[]>('basetrack_vehicles_summary', OFFICIAL_VEHICLES_METADATA);
  }
}
