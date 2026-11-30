import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef, NgZone, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { getApiBaseUrl } from '../../core/constants/api.config';
import { ModalComponent } from '../../shared/ui/modal.component';
import { OfflineSyncService } from '../../core/offline/offline-sync.service';
import { getRealtimeData, saveRealtimeData } from '../../core/storage/local-store.util';
import { CycloneReportPdfComponent } from '../reports/cyclone-report-pdf.component';
import { OperationalFindingsComponent } from '../../shared/ui/operational-findings.component';
import { FindingsService, FindingModule } from '../../core/services/findings.service';
import { getCurrentActiveShift } from '../../shared/utils/roster.util';
import { 
  classifyDamSandAptitude, 
  calculateSolidsMassRecovery, 
  computeTrompCurve, 
  SandClassification, 
  TrompPoint 
} from '../../shared/utils/cyclone-metallurgy.util';

export interface CycloneReport {
  id: string;
  battery_tag: string;
  total_cyclones: number;
  active_cyclones: number;
  feed_pressure_psi: number;
  feed_density_kgm3: number;
  p80_microns: number;
  overflow_density: number;
  underflow_density: number;
  flocculant_ppm: number;
  status: 'OPTIMAL' | 'ATTENTION' | 'CRITICAL';
  shift_code: string;
  notes?: string;
  created_at: string;
}

export interface StationSample {
  id: string;
  station: string;
  sample_time: string;
  battery_tag: string;
  solids_feed: number;
  solids_of: number;
  solids_uf: number;
  mesh200_feed: number;
  mesh200_of: number;
  mesh200_uf: number;
  shift_code: string;
  date: string;
  created_at?: string;
}

export interface GroupedSample {
  time: string;
  rows: StationSample[];
}

export interface GeneralAverages {
  solids_feed: number;
  solids_of: number;
  solids_uf: number;
  mesh200_feed: number;
  mesh200_of: number;
  mesh200_uf: number;
}

@Component({
  selector: 'app-cyclones',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent, CycloneReportPdfComponent, OperationalFindingsComponent],
  template: `
    <div class="cyclones-page animate-fade-in">
      <!-- Top Action Bar -->
      <div class="page-top-bar no-print">
        <div class="top-text">
          <h2>Baterías de Ciclones (Cyclopac & Estaciones)</h2>
          <p class="section-sub">Control granulométrico de malla -200, balance de sólidos y presión manifold</p>
        </div>
        <div class="top-actions">
          <button class="btn btn-secondary action-btn-pdf" (click)="isPdfModalOpen = true" title="Exportar planilla metalúrgica de ciclones en PDF a una sola hoja">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
            </svg>
            <span class="btn-text">Exportar PDF</span>
          </button>
          <button class="btn btn-secondary action-btn" (click)="exportCsv()" title="Exportar reporte en CSV">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span class="btn-text">Exportar CSV</span>
          </button>
          <button class="btn btn-emerald action-btn" (click)="addSampleRow()" title="Agregar nueva muestra directamente a la tabla">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span class="btn-text">Registro de Muestreo</span>
          </button>
          <button class="btn btn-primary action-btn" (click)="isCreateModalOpen = true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span class="btn-text">Nido Cyclopac</span>
          </button>
        </div>
      </div>

      <!-- Controls & Station Tabs -->
      <div class="station-controls-card glass-panel no-print">
        <div class="station-tabs">
          <button
            class="station-tab-btn"
            [class.active]="selectedStation === '1RA ESTACIÓN CICLONES'"
            (click)="selectStation('1RA ESTACIÓN CICLONES')"
          >
            <span class="dot-indicator"></span>
            1RA ESTACIÓN (CY1/2)
          </button>
          <button
            class="station-tab-btn"
            [class.active]="selectedStation === '2DA ESTACIÓN CICLONES'"
            (click)="selectStation('2DA ESTACIÓN CICLONES')"
          >
            <span class="dot-indicator"></span>
            2DA ESTACIÓN (CY3/4)
          </button>
        </div>

        <div class="controls-right-group">
          <div class="station-filters">
            <div class="filter-item">
              <label>Turno:</label>
              <select [(ngModel)]="selectedShift" (change)="filterSamples()">
                <option value="ALL">Todos los turnos</option>
                <option value="G1">Guardia 1 (G1)</option>
                <option value="G2">Guardia 2 (G2)</option>
                <option value="G3">Guardia 3 (G3)</option>
                <option value="G4">Guardia 4 (G4)</option>
              </select>
            </div>
            <div class="filter-item">
              <label>Fecha:</label>
              <input type="date" [(ngModel)]="filterDate" (change)="filterSamples()" />
            </div>
            <button *ngIf="selectedShift !== 'ALL' || filterDate" class="btn-clear-filters" (click)="resetFilters()" title="Quitar filtros">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- View Mode Selector: Planilla vs Curvas & Geotecnia (GISTM) -->
      <div class="view-mode-bar no-print">
        <div class="view-pill-group">
          <button type="button" class="pill-btn" [class.active]="activeView === 'TABLE'" (click)="activeView = 'TABLE'">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="3" y1="9" x2="21" y2="9"></line>
              <line x1="3" y1="15" x2="21" y2="15"></line>
              <line x1="9" y1="3" x2="9" y2="21"></line>
            </svg>
            Planilla Metalúrgica
          </button>
          <button type="button" class="pill-btn" [class.active]="activeView === 'METALLURGY'" (click)="activeView = 'METALLURGY'">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 3v18h18"></path>
              <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3"></path>
            </svg>
            Curva & Geotecnia de Arenas (-200M)
            <span class="pill-badge" [ngClass]="sandClassification.badgeClass">{{ sandClassification.status }}</span>
          </button>
        </div>
      </div>

      <!-- VISTA 1: TABLA Y PROMEDIOS OPERACIONALES -->
      <ng-container *ngIf="activeView === 'TABLE'">
        <!-- Promedios Clave Cards -->
        <div class="promedios-hero-grid no-print">
          <div class="promedio-kpi-card glass-panel">
            <div class="kpi-icon-wrap emerald">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>
              </svg>
            </div>
            <div class="kpi-body">
              <span class="kpi-label">PROMEDIO UF SÓLIDOS</span>
              <div class="kpi-val-row">
                <span class="kpi-val emerald-val">{{ generalAverages.solids_uf | number:'1.2-2' }}%</span>
                <span class="kpi-target-badge">Objetivo: 68 - 72%</span>
              </div>
            </div>
          </div>

          <div class="promedio-kpi-card glass-panel">
            <div class="kpi-icon-wrap cyan">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="2" y1="12" x2="22" y2="12"></line>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
              </svg>
            </div>
            <div class="kpi-body">
              <span class="kpi-label">PROMEDIO UF MALLA -200</span>
              <div class="kpi-val-row">
                <span class="kpi-val cyan-val">{{ generalAverages.mesh200_uf | number:'1.2-2' }}%</span>
                <span class="kpi-target-badge">{{ isFirstStage ? 'Objetivo 1ra Etapa: ≤ 23.5%' : 'Objetivo GISTM: ≤ 18%' }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ÚNICA TABLA METALÚRGICA (Modo Escritorio y Modo Móvil unificados) -->
        <div class="metallurgical-sheet-wrapper glass-panel no-print animate-fade-in">
          <!-- Station Header Banner -->
        <div class="station-banner-header">
          <div class="banner-title-group">
            <h3>{{ selectedStation }}</h3>
          </div>
          <span class="mobile-scroll-hint">↔ Desliza para ver más columnas</span>
        </div>

        <!-- Table Container with smooth horizontal scrolling -->
        <div class="table-responsive">
          <table class="metallurgical-table">
            <thead>
              <tr class="th-main-row">
                <th rowspan="2" class="col-hora sticky-col-1">HORA</th>
                <th rowspan="2" class="col-baterias sticky-col-2">BATERÍAS</th>
                <th colspan="3" class="col-group group-solidos">% SÓLIDOS</th>
                <th colspan="3" class="col-group group-malla">% MALLA 200</th>
                <th rowspan="2" class="col-accion">ACCIÓN</th>
              </tr>
              <tr class="th-sub-row">
                <th class="sub-col">FEED</th>
                <th class="sub-col">OF</th>
                <th class="sub-col uf-col">UF</th>
                <th class="sub-col">FEED</th>
                <th class="sub-col">OF</th>
                <th class="sub-col uf-col">UF</th>
              </tr>
            </thead>
            <tbody>
              <ng-container *ngFor="let group of groupedSamples; trackBy: trackByGroup">
                <tr *ngFor="let row of group.rows; trackBy: trackByRow; let i = index" class="data-row">
                  <!-- Hourly Rowspan with Inline Editing -->
                  <td *ngIf="i === 0" [attr.rowspan]="group.rows.length" class="cell-hora font-bold sticky-col-1">
                    <input
                      type="time"
                      class="table-cell-input hora-input font-bold"
                      [ngModel]="group.time"
                      (ngModelChange)="group.time = $event"
                      (change)="onGroupTimeChange(group, group.time)"
                      title="Editar hora del grupo (HH:mm)"
                    />
                  </td>
                  <!-- Battery Tag Dropdown Selection -->
                  <td class="cell-battery font-bold sticky-col-2">
                    <select
                      class="table-battery-select"
                      [(ngModel)]="row.battery_tag"
                      (change)="onCellChange(row); saveRow(row)"
                      title="Seleccionar batería"
                    >
                      <option *ngFor="let bat of availableBatteries" [value]="bat">{{ bat }}</option>
                    </select>
                  </td>
                  <!-- % Sólidos Direct Inline Inputs -->
                  <td class="cell-val">
                    <input
                      type="number"
                      step="0.01"
                      inputmode="decimal"
                      [(ngModel)]="row.solids_feed"
                      (ngModelChange)="onCellChange(row)"
                      (blur)="saveRow(row)"
                      (focus)="$event.target.select()"
                      class="table-cell-input"
                      placeholder="0.00"
                    />
                  </td>
                  <td class="cell-val">
                    <input
                      type="number"
                      step="0.01"
                      inputmode="decimal"
                      [(ngModel)]="row.solids_of"
                      (ngModelChange)="onCellChange(row)"
                      (blur)="saveRow(row)"
                      (focus)="$event.target.select()"
                      class="table-cell-input"
                      placeholder="0.00"
                    />
                  </td>
                  <td class="cell-val cell-uf font-bold">
                    <input
                      type="number"
                      step="0.01"
                      inputmode="decimal"
                      [(ngModel)]="row.solids_uf"
                      (ngModelChange)="onCellChange(row)"
                      (blur)="saveRow(row)"
                      (focus)="$event.target.select()"
                      class="table-cell-input uf-input font-bold"
                      placeholder="0.00"
                    />
                  </td>
                  <!-- % Malla 200 Direct Inline Inputs -->
                  <td class="cell-val">
                    <input
                      type="number"
                      step="0.01"
                      inputmode="decimal"
                      [(ngModel)]="row.mesh200_feed"
                      (ngModelChange)="onCellChange(row)"
                      (blur)="saveRow(row)"
                      (focus)="$event.target.select()"
                      class="table-cell-input"
                      placeholder="0.00"
                    />
                  </td>
                  <td class="cell-val">
                    <input
                      type="number"
                      step="0.01"
                      inputmode="decimal"
                      [(ngModel)]="row.mesh200_of"
                      (ngModelChange)="onCellChange(row)"
                      (blur)="saveRow(row)"
                      (focus)="$event.target.select()"
                      class="table-cell-input"
                      placeholder="0.00"
                    />
                  </td>
                  <td class="cell-val cell-uf font-bold">
                    <input
                      type="number"
                      step="0.01"
                      inputmode="decimal"
                      [(ngModel)]="row.mesh200_uf"
                      (ngModelChange)="onCellChange(row)"
                      (blur)="saveRow(row)"
                      (focus)="$event.target.select()"
                      class="table-cell-input uf-input font-bold"
                      placeholder="0.00"
                    />
                  </td>

                  <!-- ACCIÓN: Botón para borrar hora completa (CY3 y CY4) -->
                  <td *ngIf="i === 0" [attr.rowspan]="group.rows.length" class="cell-accion text-center">
                    <button
                      type="button"
                      class="btn-trash-action"
                      (click)="deleteHourGroup(group)"
                      title="Eliminar hora completa {{ group.time }} (CY3 y CY4)"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M3 6h18"></path>
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                      </svg>
                    </button>
                  </td>
                </tr>
              </ng-container>

              <!-- Empty state fallback with Reset Action -->
              <tr *ngIf="groupedSamples.length === 0">
                <td colspan="9" class="empty-message-cell">
                  <div class="empty-box">
                    <p>No se encontraron registros de muestreo para los filtros seleccionados.</p>
                    <button class="btn btn-secondary btn-sm" (click)="resetFilters()">
                      Restablecer filtros y mostrar todas las muestras
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="row-promedio-general">
                <td colspan="2" class="cell-promedio-title font-bold sticky-col-combo">PROMEDIO GENERAL</td>
                <td class="cell-promedio-val font-bold">{{ generalAverages.solids_feed | number:'1.2-2' }}</td>
                <td class="cell-promedio-val font-bold">{{ generalAverages.solids_of | number:'1.2-2' }}</td>
                <td class="cell-promedio-val font-bold">{{ generalAverages.solids_uf | number:'1.2-2' }}</td>
                <td class="cell-promedio-val font-bold">{{ generalAverages.mesh200_feed | number:'1.2-2' }}</td>
                <td class="cell-promedio-val font-bold">{{ generalAverages.mesh200_of | number:'1.2-2' }}</td>
                <td class="cell-promedio-val font-bold">{{ generalAverages.mesh200_uf | number:'1.2-2' }}</td>
                <td class="cell-promedio-val font-bold">-</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <!-- Promedios Clave Footer Bar -->
        <div class="promedios-clave-card">
          <span class="clave-title">Promedios Clave:</span>
          <span class="clave-metric">
            UF Sólidos: <strong class="green-highlight">{{ generalAverages.solids_uf | number:'1.2-2' }}%</strong>
          </span>
          <span class="clave-divider">|</span>
          <span class="clave-metric">
            UF Malla 200: <strong class="cyan-highlight">{{ generalAverages.mesh200_uf | number:'1.2-2' }}%</strong>
          </span>
        </div>
      </div>
      </ng-container>

      <!-- VISTA 2: CURVA METALÚRGICA & GEOTECNIA DE ARENAS (GISTM / D.S. 024-2016-EM) -->
      <div *ngIf="activeView === 'METALLURGY'" class="metallurgy-suite no-print animate-fade-in">
        
        <!-- BANNER DE EVALUACIÓN GEOTÉCNICA GISTM -->
        <div class="geotech-card glass-panel" [style.border-left-color]="sandClassification.color">
          <div class="geotech-header">
            <div class="geotech-title-wrap">
              <span class="geotech-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path *ngIf="sandClassification.status === 'APTO'" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                  <path *ngIf="sandClassification.status === 'OBSERVADO'" d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4m0 4h.01"></path>
                  <circle *ngIf="sandClassification.status === 'CRITICO'" cx="12" cy="12" r="10"></circle>
                  <line *ngIf="sandClassification.status === 'CRITICO'" x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>
                </svg>
              </span>
              <div>
                <div class="geotech-tag-row">
                  <span class="norma-pill">{{ isFirstStage ? '1RA ETAPA CLASIFICACIÓN' : 'GISTM / D.S. 024-2016-EM' }}</span>
                  <span class="station-pill">{{ selectedStation }}</span>
                </div>
                <h3 class="geotech-title">
                  {{ isFirstStage ? 'Evaluación de Finos -200 Malla — 1ra Etapa de Clasificación' : 'Evaluación de Finos -200 Malla para Recrecimiento de Dique' }}
                </h3>
              </div>
            </div>
            <div class="geotech-status-badge" [ngClass]="sandClassification.badgeClass">
              {{ sandClassification.label }}
            </div>
          </div>

          <div class="geotech-advice-box" [style.background]="sandClassification.bgColor" [style.border-color]="sandClassification.borderColor">
            <p [style.color]="sandClassification.color">
              <strong>Diagnóstico Operativo:</strong> {{ sandClassification.advice }}
            </p>
          </div>

          <!-- Métricas Clave de Arenas -->
          <div class="geotech-kpis-grid">
            <div class="gkpi-card">
              <span class="gkpi-label">Finos UF Promedio</span>
              <span class="gkpi-val" [style.color]="sandClassification.color">
                {{ generalAverages.mesh200_uf | number:'1.2-2' }}%
              </span>
              <span class="gkpi-sub">Límite Máx: {{ sandLimitMax | number:'1.2-2' }}%</span>
            </div>

            <div class="gkpi-card">
              <span class="gkpi-label">Margen Geotécnico</span>
              <span class="gkpi-val font-bold" [class.green-text]="safetyMargin >= 0" [class.red-text]="safetyMargin < 0">
                {{ safetyMargin >= 0 ? '+' : '' }}{{ safetyMargin | number:'1.2-2' }}%
              </span>
              <span class="gkpi-sub">{{ safetyMargin >= 0 ? 'Dentro de norma' : 'Sobrepasó umbral' }}</span>
            </div>

            <div class="gkpi-card">
              <span class="gkpi-label">Recuperación Masa (Rs)</span>
              <span class="gkpi-val cyan-text">{{ solidsRecoveryPct | number:'1.1-1' }}%</span>
              <span class="gkpi-sub">Sólidos a arenas UF</span>
            </div>

            <div class="gkpi-card">
              <span class="gkpi-label">Corte Estimado (d50)</span>
              <span class="gkpi-val purple-text">{{ trompData.d50 }} µm</span>
              <span class="gkpi-sub">Corte nominal #200 (74µm)</span>
            </div>

            <div class="gkpi-card">
              <span class="gkpi-label">% Sólidos Arenas</span>
              <span class="gkpi-val emerald-text">{{ generalAverages.solids_uf | number:'1.2-2' }}%</span>
              <span class="gkpi-sub">Objetivo: 68 - 72%</span>
            </div>
          </div>
        </div>

        <!-- GRÁFICO 1: CURVA TEMPORAL DE FINOS MALLA -200 -->
        <div class="chart-card glass-panel">
          <div class="chart-header">
            <div>
              <h4 class="chart-title">Tendencia Temporal de Finos (% Malla -200 en Arenas Underflow)</h4>
              <p class="chart-sub">
                {{ isFirstStage
                  ? 'Comportamiento en 1ra etapa de clasificación (Óptimo ≤ 23.5%, Regular 23.5–25.5%, Crítico > 25.5%)'
                  : 'Comportamiento a lo largo de las horas de guardia con banda regulatoria GISTM a 18%' }}
              </p>
            </div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-dot green"></span> Arenas UF</span>
              <span class="legend-item"><span class="legend-line red-dash"></span> {{ isFirstStage ? 'Límite Óptimo (23.5%)' : 'Límite D.S. 024 (18%)' }}</span>
              <span class="legend-item"><span class="legend-band amber"></span> {{ isFirstStage ? 'Regular (23.5-25.5%)' : 'Alerta (18-20%)' }}</span>
              <span class="legend-item"><span class="legend-band red"></span> {{ isFirstStage ? 'Crítico (>25.5%)' : 'Crítico (>20%)' }}</span>
            </div>
          </div>

          <!-- SVG Trend Chart -->
          <div class="svg-container" *ngIf="trendPoints.length > 0; else noTrendData">
            <svg viewBox="0 0 760 220" class="responsive-svg" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#031795" stop-opacity="0.25" />
                  <stop offset="100%" stop-color="#031795" stop-opacity="0.0" />
                </linearGradient>
              </defs>

              <!-- Grid Horizontal Lines -->
              <line x1="70" y1="20" x2="720" y2="20" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="3,3" />
              <text x="62" y="24" fill="var(--text-muted)" font-size="10" text-anchor="end">30%</text>

              <line x1="70" y1="48" x2="720" y2="48" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="3,3" />
              <text x="62" y="52" fill="var(--text-muted)" font-size="10" text-anchor="end">25%</text>

              <!-- Critical Area (>crit) -->
              <rect x="70" y="20" width="650" [attr.height]="trendCritHeight" fill="rgba(239, 68, 68, 0.08)" />

              <!-- Warning Area (max - crit) -->
              <rect x="70" [attr.y]="trendCritY" width="650" [attr.height]="trendWarnHeight" fill="rgba(245, 158, 11, 0.12)" />

              <!-- Crit Line -->
              <line x1="70" [attr.y1]="trendCritY" x2="720" [attr.y2]="trendCritY" stroke="rgba(245, 158, 11, 0.4)" stroke-width="1" stroke-dasharray="2,2" />
              <text x="62" [attr.y]="trendCritY + 3" fill="#f59e0b" font-size="10" font-weight="700" text-anchor="end">{{ sandLimitCrit }}%</text>

              <!-- Optimal Max Limit Line -->
              <line x1="70" [attr.y1]="trendMaxY" x2="720" [attr.y2]="trendMaxY" stroke="#ef4444" stroke-width="2" stroke-dasharray="5,4" />
              <text x="62" [attr.y]="trendMaxY + 3" fill="#ef4444" font-size="11" font-weight="800" text-anchor="end">{{ sandLimitMax }}%</text>
              <text x="715" [attr.y]="trendMaxY - 5" fill="#ef4444" font-size="10" font-weight="800" text-anchor="end">
                {{ isFirstStage ? 'LÍMITE ÓPTIMO 1RA ETAPA (23.5%)' : 'LÍMITE MÁX. GISTM / DS-024 (18.0%)' }}
              </text>

              <!-- 10% Line -->
              <line x1="70" y1="133.3" x2="720" y2="133.3" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="3,3" />
              <text x="62" y="137" fill="var(--text-muted)" font-size="10" text-anchor="end">10%</text>

              <!-- Base Line 0% -->
              <line x1="70" y1="190" x2="720" y2="190" stroke="var(--border-subtle)" stroke-width="1.5" />
              <text x="62" y="194" fill="var(--text-muted)" font-size="10" text-anchor="end">0%</text>

              <!-- Area Fill -->
              <path [attr.d]="trendSvgArea" fill="url(#trendGradient)" />

              <!-- Trend Polyline -->
              <polyline [attr.points]="trendSvgPolyline" fill="none" stroke="#031795" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

              <!-- Data Points -->
              <g *ngFor="let p of trendPoints">
                <circle [attr.cx]="p.x" [attr.cy]="p.y" r="5.5"
                        [attr.fill]="p.isApto ? '#10b981' : (p.isWarn ? '#f59e0b' : '#ef4444')"
                        stroke="#ffffff" stroke-width="2"
                        class="trend-node"
                        (mouseenter)="hoveredTrendPoint = p"
                        (mouseleave)="hoveredTrendPoint = null" />
                <text [attr.x]="p.x" y="206" fill="var(--text-secondary)" font-size="10" font-weight="600" text-anchor="middle">
                  {{ p.time }}
                </text>
                <text [attr.x]="p.x" [attr.y]="p.y - 10" [attr.fill]="p.isApto ? '#059669' : '#dc2626'" font-size="10" font-weight="800" text-anchor="middle">
                  {{ p.ufMesh200 }}%
                </text>
              </g>

              <!-- Tooltip Box if hovered -->
              <g *ngIf="hoveredTrendPoint" [attr.transform]="'translate(' + (hoveredTrendPoint.x > 550 ? hoveredTrendPoint.x - 170 : hoveredTrendPoint.x + 12) + ',' + (hoveredTrendPoint.y - 45) + ')'">
                <rect width="160" height="50" rx="6" fill="#1e293b" opacity="0.95" />
                <text x="10" y="18" fill="#f8fafc" font-size="11" font-weight="700">{{ hoveredTrendPoint.time }} - {{ hoveredTrendPoint.battery }}</text>
                <text x="10" y="32" fill="#38bdf8" font-size="10">Malla -200: {{ hoveredTrendPoint.ufMesh200 }}%</text>
                <text x="10" y="44" fill="#34d399" font-size="10">Sólidos: {{ hoveredTrendPoint.ufSolids }}%</text>
              </g>
            </svg>
          </div>

          <ng-template #noTrendData>
            <div class="empty-chart-box">
              <p>No hay mediciones de Malla -200 registradas para este turno o fecha seleccionada.</p>
            </div>
          </ng-template>
        </div>

        <!-- GRÁFICO 2: CURVA DE PARTICIÓN DE TROMP -->
        <div class="chart-card glass-panel">
          <div class="chart-header">
            <div>
              <h4 class="chart-title">Curva de Partición de Tromp (Corte Hidráulico de Ciclones)</h4>
              <p class="chart-sub">Selectividad granulométrica hacia las arenas (Underflow) calibrada con balance de sólidos</p>
            </div>
            <div class="tromp-summary-badge">
              <span>Corte d50: <strong>{{ trompData.d50 }} µm</strong></span>
              <span>Retención en Malla 200 (74µm): <strong class="green-text">{{ (100 - generalAverages.mesh200_uf) | number:'1.1-1' }}%</strong></span>
            </div>
          </div>

          <div class="svg-container">
            <svg viewBox="0 0 760 220" class="responsive-svg" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="trompGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0284c7" stop-opacity="0.25" />
                  <stop offset="100%" stop-color="#0284c7" stop-opacity="0.0" />
                </linearGradient>
              </defs>

              <!-- Grid Horizontal Lines (0%, 25%, 50%, 75%, 100%) -->
              <line x1="60" y1="20" x2="710" y2="20" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="3,3" />
              <text x="52" y="24" fill="var(--text-muted)" font-size="10" text-anchor="end">100%</text>

              <line x1="60" y1="61.25" x2="710" y2="61.25" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="3,3" />
              <text x="52" y="65" fill="var(--text-muted)" font-size="10" text-anchor="end">75%</text>

              <!-- 50% Cut size d50 line -->
              <line x1="60" y1="102.5" x2="710" y2="102.5" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4,3" />
              <text x="52" y="106" fill="#f59e0b" font-size="10" font-weight="700" text-anchor="end">50%</text>
              <text x="705" y="96" fill="#f59e0b" font-size="10" font-weight="700" text-anchor="end">d50 = {{ trompData.d50 }} µm</text>

              <line x1="60" y1="143.75" x2="710" y2="143.75" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="3,3" />
              <text x="52" y="147" fill="var(--text-muted)" font-size="10" text-anchor="end">25%</text>

              <line x1="60" y1="185" x2="710" y2="185" stroke="var(--border-subtle)" stroke-width="1.5" />
              <text x="52" y="189" fill="var(--text-muted)" font-size="10" text-anchor="end">0%</text>

              <!-- Tromp Polyline -->
              <polyline [attr.points]="trompSvgPolyline" fill="none" stroke="#0284c7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

              <!-- Tromp Nodes -->
              <g *ngFor="let item of trompScaledPoints">
                <circle [attr.cx]="item.x" [attr.cy]="item.y" [attr.r]="item.point.isMesh200 ? 7 : 4.5"
                        [attr.fill]="item.point.isMesh200 ? '#10b981' : '#0284c7'"
                        stroke="#ffffff" [attr.stroke-width]="item.point.isMesh200 ? 2.5 : 1.5" />
                <text [attr.x]="item.x" y="202" fill="var(--text-secondary)" font-size="9.5" font-weight="600" text-anchor="middle">
                  {{ item.point.label }}
                </text>
                <text [attr.x]="item.x" [attr.y]="item.y - 9" [attr.fill]="item.point.isMesh200 ? '#10b981' : 'var(--text-primary)'" font-size="9.5" font-weight="700" text-anchor="middle">
                  {{ item.point.partitionPct }}%
                </text>
              </g>
            </svg>
          </div>

          <div class="tromp-explanation">
            <span class="exp-icon">ℹ️</span>
            <p>
              <strong>Fundamento Geotécnico:</strong> La curva de Tromp demuestra la eficiencia de deslamado. Una retención alta en el tamiz de 74 µm (Malla 200) asegura que las fracciones arcillosas y ultrafinas se evacúen por el overflow hacia la laguna de sedimentación, previniendo el taponamiento de los drenes basales y la acumulación de presión de poros en el cuerpo del dique.
            </p>
          </div>
        </div>

      </div>

      <!-- Telemetry Section: Cyclopac Cluster Batteries -->
      <div class="section-divider no-print">
        <div>
          <h3>Telemetría de Nidos Cyclopac (Manifold & Células)</h3>
          <p class="section-sub">Presión de trabajo, corte granulométrico P80 en micrometros y estado de ápice/vortex</p>
        </div>
      </div>

      <!-- Batteries Grid -->
      <div class="batteries-grid no-print">
        <div *ngFor="let battery of cyclones" class="battery-card glass-panel" [class.optimal]="battery.status === 'OPTIMAL'" [class.attention]="battery.status === 'ATTENTION'">
          <div class="battery-header">
            <div>
              <span class="battery-tag">{{ battery.battery_tag }}</span>
              <span class="active-badge">{{ battery.active_cyclones }} de {{ battery.total_cyclones }} Ciclones Activos</span>
            </div>
            <span class="badge" [class.badge-success]="battery.status === 'OPTIMAL'" [class.badge-warning]="battery.status === 'ATTENTION'" [class.badge-danger]="battery.status === 'CRITICAL'">
              {{ battery.status }}
            </span>
          </div>

          <!-- Cyclone Pod Visual Indicator -->
          <div class="pod-visual">
            <span class="pod-label">Estado de Células:</span>
            <div class="cyclone-dots">
              <span
                *ngFor="let dot of getCycloneDots(battery)"
                class="c-dot"
                [class.active]="dot.active"
                [class.standby]="!dot.active"
                [title]="dot.active ? 'Operativo' : 'Standby / Bloqueado'"
              ></span>
            </div>
          </div>

          <!-- Telemetry parameters -->
          <div class="params-table">
            <div class="param-row">
              <span class="p-name">Presión Alimentación:</span>
              <span class="p-val font-bold" [class.warn]="battery.feed_pressure_psi < 16 || battery.feed_pressure_psi > 22">
                {{ battery.feed_pressure_psi }} PSI
              </span>
            </div>
            <div class="param-row">
              <span class="p-name">Densidad Alimentación:</span>
              <span class="p-val">{{ battery.feed_density_kgm3 }} kg/m³</span>
            </div>
            <div class="param-row">
              <span class="p-name">Corte Granulométrico P80:</span>
              <span class="p-val highlight-purple font-bold">{{ battery.p80_microns }} µm</span>
            </div>
            <div class="param-row">
              <span class="p-name">Densidad Overflow / Underflow:</span>
              <span class="p-val">{{ battery.overflow_density }} / {{ battery.underflow_density }} kg/m³</span>
            </div>
            <div class="param-row">
              <span class="p-name">Floculante Dosificado:</span>
              <span class="p-val">{{ battery.flocculant_ppm }} ppm</span>
            </div>
          </div>

          <div class="battery-footer" *ngIf="battery.notes">
            <p class="battery-notes"><strong>Obs:</strong> {{ battery.notes }}</p>
          </div>
        </div>
      </div>

      <!-- Reporte de Hallazgos Operacionales Independiente por Estación -->
      <app-operational-findings
        class="no-print"
        [module]="activeFindingsModule"
        [moduleTitle]="activeFindingsTitle"
        [reportDate]="filterDate || undefined"
        [shiftCode]="selectedShift === 'ALL' ? undefined : selectedShift">
      </app-operational-findings>

      <!-- MODAL: Registrar Muestreo de Estación (% Sólidos & % Malla 200) -->
      <app-modal [isOpen]="isSampleModalOpen" [title]="'Registrar Muestreo de Estación'" (close)="isSampleModalOpen = false">
        <form (ngSubmit)="saveStationSample()" class="modal-form">
          <!-- Station & Quick Hour Selection -->
          <div class="form-row">
            <div class="form-group">
              <label>Estación</label>
              <select [(ngModel)]="newSample.station" name="station" required>
                <option value="1RA ESTACIÓN CICLONES">1RA ESTACIÓN CICLONES</option>
                <option value="2DA ESTACIÓN CICLONES">2DA ESTACIÓN CICLONES</option>
              </select>
            </div>
            <div class="form-group">
              <label>Batería</label>
              <select [(ngModel)]="newSample.battery_tag" name="battery_tag" required>
                <option value="CY1">CY1</option>
                <option value="CY2">CY2</option>
                <option value="CY3">CY3</option>
                <option value="CY4">CY4</option>
              </select>
            </div>
          </div>

          <!-- Quick Hour Chips for Easy Mobile Touch -->
          <div class="form-group">
            <label>Hora de Muestreo</label>
            <div class="quick-chips-row">
              <button
                type="button"
                *ngFor="let h of quickHours"
                class="chip-btn"
                [class.active]="newSample.sample_time === h"
                (click)="newSample.sample_time = h"
              >
                {{ h }}
              </button>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Guardia / Turno</label>
              <select [(ngModel)]="newSample.shift_code" name="shift_code">
                <option value="G1">Guardia 1 (G1)</option>
                <option value="G2">Guardia 2 (G2)</option>
                <option value="G3">Guardia 3 (G3)</option>
                <option value="G4">Guardia 4 (G4)</option>
              </select>
            </div>
            <div class="form-group">
              <label>Fecha</label>
              <input type="date" [(ngModel)]="newSample.date" name="sample_date" required />
            </div>
          </div>

          <!-- % Sólidos Section -->
          <div class="form-section-header">
            <div class="section-indicator green"></div>
            <span>Parámetros de % SÓLIDOS</span>
          </div>
          <div class="form-row-3">
            <div class="form-group">
              <label>FEED (%)</label>
              <input type="number" step="0.01" inputmode="decimal" [(ngModel)]="newSample.solids_feed" name="solids_feed" required />
            </div>
            <div class="form-group">
              <label>OF (%)</label>
              <input type="number" step="0.01" inputmode="decimal" [(ngModel)]="newSample.solids_of" name="solids_of" required />
            </div>
            <div class="form-group">
              <label class="label-uf">UF (%)</label>
              <input type="number" step="0.01" inputmode="decimal" class="input-uf" [(ngModel)]="newSample.solids_uf" name="solids_uf" required />
            </div>
          </div>

          <!-- % Malla 200 Section -->
          <div class="form-section-header">
            <div class="section-indicator cyan"></div>
            <span>Parámetros de % MALLA -200</span>
          </div>
          <div class="form-row-3">
            <div class="form-group">
              <label>FEED (%)</label>
              <input type="number" step="0.01" inputmode="decimal" [(ngModel)]="newSample.mesh200_feed" name="mesh200_feed" required />
            </div>
            <div class="form-group">
              <label>OF (%)</label>
              <input type="number" step="0.01" inputmode="decimal" [(ngModel)]="newSample.mesh200_of" name="mesh200_of" required />
            </div>
            <div class="form-group">
              <label class="label-uf">UF (%)</label>
              <input type="number" step="0.01" inputmode="decimal" class="input-uf" [(ngModel)]="newSample.mesh200_uf" name="mesh200_uf" required />
            </div>
          </div>

          <div footer class="modal-buttons">
            <button type="button" class="btn btn-secondary" (click)="isSampleModalOpen = false">Cancelar</button>
            <button type="submit" class="btn btn-emerald">Guardar Muestreo</button>
          </div>
        </form>
      </app-modal>

      <!-- MODAL: Registrar Inspección Nido Cyclopac -->
      <app-modal [isOpen]="isCreateModalOpen" [title]="'Registrar Nueva Inspección de Nido de Ciclones'" (close)="isCreateModalOpen = false">
        <form (ngSubmit)="saveCyclone()" class="modal-form">
          <div class="form-row">
            <div class="form-group">
              <label>Identificador de Batería (Tag)</label>
              <input type="text" [(ngModel)]="newCyclone.battery_tag" name="tag" required />
            </div>
            <div class="form-group">
              <label>Estado de Batería</label>
              <select [(ngModel)]="newCyclone.status" name="status">
                <option value="OPTIMAL">Óptimo (OPTIMAL)</option>
                <option value="ATTENTION">Atención / Desvío (ATTENTION)</option>
                <option value="CRITICAL">Crítico (CRITICAL)</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Ciclones Activos</label>
              <input type="number" [(ngModel)]="newCyclone.active_cyclones" name="active" max="14" min="1" />
            </div>
            <div class="form-group">
              <label>Total de Ciclones en Nido</label>
              <input type="number" [(ngModel)]="newCyclone.total_cyclones" name="total" />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Presión Manifold (PSI)</label>
              <input type="number" step="0.1" inputmode="decimal" [(ngModel)]="newCyclone.feed_pressure_psi" name="press" />
            </div>
            <div class="form-group">
              <label>Densidad de Pulpa (kg/m³)</label>
              <input type="number" inputmode="decimal" [(ngModel)]="newCyclone.feed_density_kgm3" name="dens" />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Corte P80 (µm)</label>
              <input type="number" inputmode="decimal" [(ngModel)]="newCyclone.p80_microns" name="p80" />
            </div>
            <div class="form-group">
              <label>Floculante (ppm)</label>
              <input type="number" step="0.1" inputmode="decimal" [(ngModel)]="newCyclone.flocculant_ppm" name="floc" />
            </div>
          </div>

          <div class="form-group">
            <label>Novedades del Nido / Ápex / Vortex</label>
            <textarea rows="2" [(ngModel)]="newCyclone.notes" name="notes"></textarea>
          </div>

          <div footer class="modal-buttons">
            <button type="button" class="btn btn-secondary" (click)="isCreateModalOpen = false">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar Reporte</button>
          </div>
        </form>
      </app-modal>

      <!-- MODAL: Confirmar Eliminación de Fila o Datos por Hora -->
      <app-modal [isOpen]="isDeleteModalOpen" [title]="'Eliminar Muestreo Metalúrgico'" (close)="isDeleteModalOpen = false">
        <div class="delete-modal-content" *ngIf="groupToDelete">
          <div class="delete-warning-banner">
            <span class="warning-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
            </span>
            <div>
              <h4>¿Desea eliminar los datos de las {{ groupToDelete.time }} hrs?</h4>
              <p>Estación: <strong>{{ selectedStation }}</strong></p>
            </div>
          </div>

          <div class="delete-rows-list">
            <span class="list-title">Filas registradas para este horario:</span>
            <div class="row-to-delete-card" *ngFor="let row of groupToDelete.rows">
              <div class="row-info">
                <span class="battery-pill">{{ row.battery_tag }}</span>
                <span class="detail-text">
                  % Sólidos UF: <strong>{{ row.solids_uf | number:'1.2-2' }}%</strong> | Malla -200 UF: <strong>{{ row.mesh200_uf | number:'1.2-2' }}%</strong>
                </span>
              </div>
              <button type="button" class="btn btn-danger-subtle btn-sm" (click)="deleteSingleRow(row)" title="Eliminar solo la fila de {{ row.battery_tag }}">
                Eliminar solo {{ row.battery_tag }}
              </button>
            </div>
          </div>

          <div footer class="modal-buttons">
            <button type="button" class="btn btn-secondary" (click)="isDeleteModalOpen = false">Cancelar</button>
            <button type="button" class="btn btn-danger" (click)="deleteEntireGroup(groupToDelete)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 6h18"></path>
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                <line x1="10" y1="11" x2="10" y2="17"></line>
                <line x1="14" y1="11" x2="14" y2="17"></line>
              </svg>
              Eliminar Horario Completo ({{ groupToDelete.time }})
            </button>
          </div>
        </div>
      </app-modal>

      <!-- Modal Exportar Reporte PDF Oficial a 1 Hoja -->
      <app-cyclone-report-pdf
        [isOpen]="isPdfModalOpen"
        [samples]="filteredStationSamples"
        [station]="selectedStation"
        [shiftCode]="selectedShift"
        [averages]="generalAverages"
        [findings]="findingsService.getFindings(activeFindingsModule)"
        (close)="isPdfModalOpen = false">
      </app-cyclone-report-pdf>
    </div>
  `,
  styles: [`
    .cyclones-page {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    /* Top Action Bar */
    .page-top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 14px;

      .top-text {
        h2 {
          font-size: 1.38rem;
          font-weight: 800;
          color: var(--text-primary);
          line-height: 1.25;

          @media (max-width: 600px) {
            font-size: 1.18rem;
          }
        }

        .section-sub {
          font-size: 0.8rem;
          color: var(--text-muted);
          margin-top: 3px;
        }
      }
    }

    .top-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;

      @media (max-width: 768px) {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;

        .action-btn:last-child {
          grid-column: span 2;
        }
      }
    }

    .action-btn {
      min-height: 42px;
      padding: 8px 16px;
      font-size: 0.85rem;
    }

    .btn-emerald {
      background: linear-gradient(135deg, var(--primary-purple) 0%, var(--primary-violet) 100%);
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(3, 23, 149, 0.35);

      &:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 20px rgba(3, 23, 149, 0.5);
      }
    }

    /* Station Tabs & Controls */
    .station-controls-card {
      padding: 12px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 14px;

      @media (max-width: 768px) {
        padding: 12px;
      }
    }

    .station-tabs {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;

      @media (max-width: 600px) {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
      }
    }

    .station-tab-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 9px 14px;
      border-radius: var(--radius-md);
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
      border: 1px solid var(--border-subtle);
      background: var(--bg-card-subtle);
      color: var(--text-secondary);
      transition: var(--transition-smooth);
      min-height: 40px;

      .dot-indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--text-muted);
        flex-shrink: 0;
      }

      &.active {
        background: var(--primary-bg-subtle);
        border-color: var(--primary-purple);
        color: var(--primary-purple);

        .dot-indicator {
          background: var(--primary-purple);
          box-shadow: 0 0 6px var(--primary-glow);
        }
      }

      &:hover:not(.active) {
        background: var(--bg-card-hover);
        color: var(--text-primary);
      }
    }

    .controls-right-group {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;

      @media (max-width: 768px) {
        width: 100%;
        justify-content: space-between;
      }
    }

    /* View Switcher */
    .view-mode-toggle {
      display: flex;
      background: var(--bg-input);
      padding: 3px;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      gap: 2px;
    }

    .view-toggle-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border: none;
      background: transparent;
      color: var(--text-muted);
      border-radius: var(--radius-sm);
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
      transition: var(--transition-smooth);

      &.active {
        background: var(--bg-card-hover);
        color: var(--primary-lavender);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
      }
    }

    .station-filters {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;

      @media (max-width: 600px) {
        width: 100%;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
        align-items: end;
      }
    }

    .filter-item {
      display: flex;
      align-items: center;
      gap: 6px;

      // En teléfonos la etiqueta va encima: así el selector de fecha cabe completo
      @media (max-width: 600px) {
        flex-direction: column;
        align-items: stretch;
        min-width: 0;

        select, input {
          width: 100%;
          min-width: 0;
        }
      }

      label {
        font-size: 0.74rem;
        font-weight: 600;
        color: var(--text-muted);
      }

      select, input {
        padding: 6px 10px;
        font-size: 0.78rem;
        min-height: 36px;
      }
    }

    .btn-clear-filters {
      background: rgba(248, 113, 113, 0.15);
      color: var(--danger);
      border: 1px solid rgba(248, 113, 113, 0.3);
      border-radius: var(--radius-sm);
      width: 32px;
      height: 32px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.8rem;
      transition: var(--transition-smooth);

      &:hover {
        background: rgba(248, 113, 113, 0.3);
      }
    }

    /* Promedios Hero Grid */
    .promedios-hero-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;

      @media (max-width: 600px) {
        grid-template-columns: 1fr;
        gap: 10px;
      }
    }

    .promedio-kpi-card {
      padding: 16px 20px;
      display: flex;
      align-items: center;
      gap: 16px;
      border-radius: var(--radius-lg);

      .kpi-icon-wrap {
        width: 46px;
        height: 46px;
        border-radius: var(--radius-md);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;

        &.emerald {
          background: rgba(5, 150, 105, 0.15);
          color: #34d399;
          border: 1px solid rgba(5, 150, 105, 0.3);
        }

        &.cyan {
          background: rgba(56, 189, 248, 0.15);
          color: #38bdf8;
          border: 1px solid rgba(56, 189, 248, 0.3);
        }
      }

      .kpi-body {
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex: 1;
      }

      .kpi-label {
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        color: var(--text-muted);
      }

      .kpi-val-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
      }

      .kpi-val {
        font-size: 1.55rem;
        font-weight: 800;
        letter-spacing: -0.02em;

        &.emerald-val { color: #34d399; text-shadow: 0 0 12px rgba(52, 211, 153, 0.3); }
        &.cyan-val { color: #38bdf8; text-shadow: 0 0 12px rgba(56, 189, 248, 0.3); }
      }

      .kpi-target-badge {
        font-size: 0.7rem;
        color: var(--text-secondary);
        background: rgba(255, 255, 255, 0.04);
        padding: 3px 8px;
        border-radius: var(--radius-full);
        border: 1px solid var(--border-subtle);
      }
    }

    /* METALLURGICAL SHEET STYLING (DARK CRAVEAT THEME) */
    .metallurgical-sheet-wrapper {
      border-radius: var(--radius-lg);
      overflow: hidden;
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-card);
    }

    .station-banner-header {
      background: linear-gradient(135deg, var(--primary-purple) 0%, var(--primary-violet) 100%);
      border-bottom: 1px solid rgba(3, 23, 149, 0.3);
      padding: 14px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;

      .banner-title-group {
        display: flex;
        flex-direction: column;
        gap: 3px;

        .banner-badge {
          font-size: 0.68rem;
          font-weight: 700;
          color: #c7d2fe;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        h3 {
          margin: 0;
          color: #ffffff;
          font-size: 1.2rem;
          font-weight: 800;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }
      }

      .mobile-scroll-hint {
        display: none;
        font-size: 0.72rem;
        color: #ffffff;
        background: rgba(255, 255, 255, 0.2);
        padding: 4px 10px;
        border-radius: var(--radius-full);
        border: 1px solid rgba(255, 255, 255, 0.3);

        @media (max-width: 900px) {
          display: inline-block;
        }
      }
    }

    .table-responsive {
      width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .metallurgical-table {
      width: 100%;
      min-width: 680px;
      border-collapse: collapse;
      font-size: 0.86rem;
      color: var(--text-primary);
      text-align: center;

      th, td {
        border: 1px solid var(--border-subtle);
        padding: 10px 14px;
        vertical-align: middle;

        @media (max-width: 640px) {
          padding: 8px 6px;
          font-size: 0.8rem;
        }
      }

      /* Sticky columns */
      .sticky-col-1 {
        position: sticky;
        left: 0;
        z-index: 10;
        background-color: var(--bg-card);
        color: var(--text-primary);
        box-shadow: 2px 0 6px -2px rgba(0, 0, 0, 0.25);
      }

      .sticky-col-2 {
        position: sticky;
        left: 68px;
        z-index: 10;
        background-color: var(--bg-card);
        color: var(--text-primary);
        box-shadow: 2px 0 6px -2px rgba(0, 0, 0, 0.25);
      }

      .sticky-col-combo {
        position: sticky;
        left: 0;
        z-index: 10;
        background-color: var(--primary-purple);
        color: #ffffff;
        box-shadow: 2px 0 6px -2px rgba(0, 0, 0, 0.3);
      }

      /* Headers */
      thead {
        background-color: var(--bg-card-subtle);

        th {
          font-weight: 700;
          color: var(--text-secondary);
          letter-spacing: 0.03em;

          &.sticky-col-1, &.sticky-col-2 {
            background-color: var(--bg-card-subtle);
          }
        }

        .th-main-row {
          .col-hora, .col-baterias {
            font-size: 0.8rem;
            width: 10%;
            color: var(--text-primary);
          }

          .col-accion {
            font-size: 0.8rem;
            width: 75px;
            color: var(--text-primary);
            text-align: center;
          }

          .col-group {
            font-size: 0.84rem;
            font-weight: 800;

            &.group-solidos {
              background: rgba(59, 130, 246, 0.16);
              color: var(--primary-lavender, #60a5fa);
              border-bottom: 1px solid rgba(59, 130, 246, 0.35);
            }

            &.group-malla {
              background: rgba(56, 189, 248, 0.16);
              color: var(--accent-cyan, #38bdf8);
              border-bottom: 1px solid rgba(56, 189, 248, 0.35);
            }
          }
        }

        .th-sub-row {
          background-color: var(--bg-sidebar);

          .sub-col {
            font-size: 0.76rem;
            padding: 8px 10px;
            color: var(--text-muted);

            &.uf-col {
              color: var(--primary-lavender, #60a5fa);
              font-weight: 700;
            }
          }
        }
      }

      /* Body */
      tbody {
        background-color: var(--bg-card);

        .data-row {
          transition: background-color 0.15s ease;

          &:nth-child(even) {
            background-color: var(--bg-card-subtle);
            .sticky-col-1, .sticky-col-2 {
              background-color: var(--bg-card-subtle);
            }
          }

          &:hover {
            background-color: var(--bg-card-hover);
            .sticky-col-1, .sticky-col-2 {
              background-color: var(--bg-card-hover);
            }
          }
        }

        .cell-hora {
          font-size: 0.92rem;
          color: var(--primary-purple);
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          background-color: var(--bg-card-subtle);
        }

        .cell-battery {
          color: var(--accent-cyan, #38bdf8);
          font-weight: 600;
          font-size: 0.9rem;
          background-color: inherit;
        }

        .cell-val {
          color: var(--text-secondary);
          font-variant-numeric: tabular-nums;
          padding: 4px 6px !important;
        }

        .cell-uf {
          color: var(--primary-lavender, #60a5fa);
          font-weight: 800;
          font-size: 0.92rem;
          padding: 4px 6px !important;
        }

        .table-cell-input {
          width: 100%;
          min-width: 58px;
          max-width: 95px;
          padding: 6px 4px;
          text-align: center;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 6px;
          color: var(--text-primary);
          font-family: inherit;
          font-size: 0.88rem;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          outline: none;
          transition: all 0.15s ease-in-out;

          /* Ocultar flechas numéricas */
          -moz-appearance: textfield;
          &::-webkit-outer-spin-button,
          &::-webkit-inner-spin-button {
            -webkit-appearance: none;
            margin: 0;
          }

          &:hover {
            background: rgba(59, 130, 246, 0.08);
            border-color: rgba(59, 130, 246, 0.3);
          }

          &:focus {
            background: var(--bg-card);
            border-color: #3b82f6;
            box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.25);
            color: var(--text-primary);
          }

          &.uf-input {
            color: #38bdf8;
            font-weight: 800;
            &:focus {
              border-color: #38bdf8;
              box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.3);
            }
          }

          &.hora-input {
            font-size: 0.92rem;
            font-weight: 800;
            color: var(--primary-lavender, #818cf8);
            min-width: 112px;
            max-width: 135px;
            width: auto;
            letter-spacing: 0.02em;
            cursor: pointer;
          }
        }

        .table-battery-select {
          padding: 4px 8px;
          background: rgba(59, 130, 246, 0.12);
          border: 1px solid rgba(59, 130, 246, 0.3);
          border-radius: 6px;
          color: var(--accent-cyan, #38bdf8);
          font-weight: 700;
          font-size: 0.85rem;
          cursor: pointer;
          outline: none;
          text-align: center;
          transition: all 0.15s;

          &:hover, &:focus {
            background: rgba(59, 130, 246, 0.22);
            border-color: #3b82f6;
          }

          option {
            background: #1e1e2d;
            color: #ffffff;
          }
        }

        .cell-accion {
          text-align: center;
          vertical-align: middle;
          padding: 8px !important;
        }

        .btn-trash-action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          border-radius: 8px;
          border: 1px solid var(--border-subtle);
          background: var(--bg-input);
          color: var(--text-muted);
          cursor: pointer;
          transition: all 0.2s ease;

          &:hover {
            color: #ef4444;
            background: rgba(239, 68, 68, 0.16);
            border-color: rgba(239, 68, 68, 0.4);
            transform: scale(1.08);
          }
        }

        .empty-message-cell {
          padding: 32px 20px;
        }

        .empty-box {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          color: var(--text-muted);
          font-size: 0.88rem;
        }
      }

      /* Footer */
      tfoot {
        .row-promedio-general {
          background: var(--primary-purple);
          border-top: 2px solid #1e40af;
          color: #ffffff;

          td {
            border: 1px solid #02106b;
            padding: 11px 14px;
            font-size: 0.92rem;
            font-variant-numeric: tabular-nums;
          }

          .cell-promedio-title {
            text-align: center;
            letter-spacing: 0.05em;
            color: #d1fae5;
          }

          .cell-promedio-val {
            color: #ffffff;
            font-weight: 700;
          }
        }
      }
    }

    /* Key Averages Banner */
    .promedios-clave-card {
      background-color: var(--bg-card-subtle);
      padding: 14px 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16px;
      font-size: 0.9rem;
      color: var(--text-secondary);
      border-top: 1px solid var(--border-subtle);
      flex-wrap: wrap;

      .clave-title {
        font-weight: 700;
        color: var(--text-primary);
      }

      .clave-metric {
        color: var(--text-secondary);
      }

      .green-highlight {
        color: #34d399;
        font-size: 1.02rem;
        font-weight: 800;
        text-shadow: 0 0 8px rgba(52, 211, 153, 0.4);
      }

      .cyan-highlight {
        color: #38bdf8;
        font-size: 1.02rem;
        font-weight: 800;
        text-shadow: 0 0 8px rgba(56, 189, 248, 0.4);
      }

      .clave-divider {
        color: rgba(255, 255, 255, 0.15);
        font-weight: 300;
      }
    }

    /* MOBILE CARDS VIEW */
    .mobile-cards-view {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .mobile-view-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 2px 4px;

      .header-badge {
        font-size: 0.85rem;
        font-weight: 800;
        color: #34d399;
        letter-spacing: 0.04em;
      }

      .samples-count {
        font-size: 0.72rem;
        color: var(--text-muted);
      }
    }

    .hour-card {
      padding: 16px;
      border-radius: var(--radius-lg);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .hour-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--border-subtle);
      padding-bottom: 10px;

      .hour-time-badge {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.95rem;
        font-weight: 800;
        color: #38bdf8;
      }

      .batteries-count {
        font-size: 0.72rem;
        color: var(--text-muted);
        background: var(--bg-card-subtle);
        padding: 2px 8px;
        border-radius: var(--radius-full);
      }
    }

    .hour-batteries-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .battery-sample-box {
      background: var(--bg-card-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;

      .box-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .battery-tag-pill {
        font-size: 0.84rem;
        font-weight: 800;
        color: #38bdf8;
        background: rgba(56, 189, 248, 0.15);
        padding: 3px 10px;
        border-radius: var(--radius-sm);
        border: 1px solid rgba(56, 189, 248, 0.3);
      }

      .shift-pill {
        font-size: 0.7rem;
        color: var(--text-muted);
      }
    }

    .params-comparison-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;

      @media (max-width: 480px) {
        grid-template-columns: 1fr;
      }
    }

    .param-block {
      background: rgba(0, 0, 0, 0.25);
      border-radius: var(--radius-sm);
      padding: 8px 10px;
      border: 1px solid rgba(255, 255, 255, 0.04);
    }

    .param-block-title {
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--text-secondary);
      letter-spacing: 0.04em;
      margin-bottom: 6px;
    }

    .param-triplet {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 4px;
      text-align: center;
    }

    .triplet-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 4px 2px;
      border-radius: 4px;

      .t-label {
        font-size: 0.62rem;
        font-weight: 600;
        color: var(--text-muted);
      }

      .t-val {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--text-primary);
      }

      &.highlight-uf {
        background: rgba(5, 150, 105, 0.18);
        border: 1px solid rgba(5, 150, 105, 0.3);

        .t-label { color: #34d399; }
        .bold-green { color: #34d399; font-weight: 800; }
      }
    }

    .empty-cards {
      padding: 24px;
      text-align: center;
      color: var(--text-muted);
      font-size: 0.85rem;
    }

    /* Section divider */
    .section-divider {
      margin-top: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;

      h3 {
        font-size: 1.15rem;
        font-weight: 800;
        color: var(--text-primary);
      }

      .section-sub {
        font-size: 0.78rem;
        color: var(--text-muted);
      }
    }

    /* Batteries Grid */
    .batteries-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 18px;

      @media (max-width: 900px) {
        grid-template-columns: 1fr;
      }
    }

    .battery-card {
      padding: 20px;
      border-radius: var(--radius-lg);
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      gap: 14px;

      &.optimal {
        border-top: 3px solid var(--primary-purple);
      }

      &.attention {
        border-top: 3px solid var(--warning);
      }
    }

    .battery-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
    }

    .battery-tag {
      font-size: 1.2rem;
      font-weight: 800;
      color: var(--primary-lavender);
      display: block;
    }

    .active-badge {
      font-size: 0.74rem;
      color: var(--text-muted);
    }

    .pod-visual {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background: var(--bg-card-subtle);
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
    }

    .pod-label {
      font-size: 0.74rem;
      color: var(--text-muted);
    }

    .cyclone-dots {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .c-dot {
      width: 14px;
      height: 14px;
      border-radius: var(--radius-full);

      &.active {
        background: linear-gradient(135deg, #059669 0%, #047857 100%);
        box-shadow: 0 0 6px rgba(5, 150, 105, 0.4);
      }

      &.standby {
        background: var(--border-color);
        border: 1px dashed var(--tint-neutral-strong, #cbd5e1);
      }
    }

    .params-table {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .param-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.84rem;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.04);
    }

    .p-name {
      color: var(--text-muted);
    }

    .p-val {
      color: var(--text-primary);

      &.warn { color: var(--warning); }
      &.highlight-purple { color: var(--primary-lavender); }
    }

    .battery-footer {
      padding-top: 8px;
      border-top: 1px solid var(--border-subtle);
    }

    .battery-notes {
      font-size: 0.8rem;
      color: var(--text-secondary);
      line-height: 1.4;
    }

    /* Modal Form */
    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .quick-chips-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 4px;
    }

    .chip-btn {
      padding: 6px 11px;
      border-radius: var(--radius-sm);
      background: var(--bg-input);
      border: 1px solid var(--border-subtle);
      color: var(--text-secondary);
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
      min-height: 34px;
      transition: var(--transition-smooth);

      &.active {
        background: var(--primary-bg-subtle);
        border-color: var(--primary-purple);
        color: var(--primary-purple);
      }
    }

    .form-section-header {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.8rem;
      font-weight: 700;
      color: var(--text-primary);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      padding-bottom: 4px;
      margin-top: 6px;

      .section-indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        &.green { background: #34d399; box-shadow: 0 0 8px rgba(52, 211, 153, 0.6); }
        &.cyan { background: #38bdf8; box-shadow: 0 0 8px rgba(56, 189, 248, 0.6); }
      }
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;

      @media (max-width: 480px) {
        grid-template-columns: 1fr;
      }
    }

    .form-row-3 {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 8px;

      @media (max-width: 480px) {
        grid-template-columns: 1fr;
      }
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 5px;

      label {
        font-size: 0.76rem;
        font-weight: 600;
        color: var(--text-secondary);
      }

      .label-uf {
        color: var(--brand-text);
        font-weight: 700;
      }

      .input-uf {
        border-color: rgba(3, 23, 149, 0.4);
        background: rgba(3, 23, 149, 0.04);
      }

      input, select, textarea {
        min-height: 42px;
      }
    }

    .modal-buttons {
      display: flex;
      gap: 10px;
      justify-content: flex-end;
      width: 100%;
      margin-top: 8px;

      @media (max-width: 480px) {
        display: grid;
        grid-template-columns: 1fr 1fr;

        button {
          width: 100%;
          min-height: 44px;
        }
      }
    }
    /* Delete Confirmation Modal */
    .delete-modal-content {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .delete-warning-banner {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 14px;
      background: var(--danger-bg);
      border: 1px solid var(--tint-danger-border, #fecaca);
      border-radius: 10px;

      .warning-icon {
        font-size: 1.8rem;
      }

      h4 {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--tint-danger-text, #991b1b);
      }

      p {
        margin: 4px 0 0;
        font-size: 0.8rem;
        color: var(--tint-danger-text, #b91c1c);
      }
    }

    .delete-rows-list {
      display: flex;
      flex-direction: column;
      gap: 10px;

      .list-title {
        font-size: 0.78rem;
        font-weight: 700;
        color: var(--text-secondary);
      }
    }

    .row-to-delete-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 14px;
      background: var(--bg-card-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;

      .row-info {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .battery-pill {
        font-weight: 800;
        color: var(--primary-purple);
        font-size: 0.82rem;
        background: var(--primary-bg-subtle);
        padding: 3px 8px;
        border-radius: 4px;
        border: 1px solid var(--primary-border);
      }

      .detail-text {
        font-size: 0.78rem;
        color: var(--text-secondary);
      }
    }

    .btn-danger {
      background: #ef4444;
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 8px;
      font-weight: 700;
      border: none;
      cursor: pointer;
      &:hover {
        background: #dc2626;
      }
    }

    .btn-danger-subtle {
      background: var(--bg-card);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: var(--danger);
      font-size: 0.75rem;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s;
      &:hover {
        background: rgba(239, 68, 68, 0.15);
      }
    }

    /* View Mode Bar */
    .view-mode-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 2px;
    }

    .view-pill-group {
      display: inline-flex;
      background: var(--bg-input);
      padding: 4px;
      border-radius: var(--radius-full);
      border: 1px solid var(--border-subtle);
      gap: 4px;

      @media (max-width: 600px) {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
      }

      .pill-btn {
        background: transparent;
        border: none;
        color: var(--text-secondary);
        padding: 7px 16px;
        border-radius: var(--radius-full);
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: var(--transition-smooth);

        &:hover {
          color: var(--text-primary);
        }

        &.active {
          background: var(--bg-card);
          border: 1.5px solid var(--primary-purple);
          color: var(--primary-purple);
          box-shadow: var(--shadow-card);
        }
      }

      .pill-badge {
        font-size: 0.70rem;
        padding: 2px 7px;
        border-radius: var(--radius-full);
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.03em;

        &.badge-emerald { background: rgba(16, 185, 129, 0.15); color: #10b981; }
        &.badge-warning { background: rgba(245, 158, 11, 0.18); color: var(--warning); }
        &.badge-danger { background: rgba(239, 68, 68, 0.18); color: #ef4444; }
        &.badge-muted { background: rgba(148, 163, 184, 0.15); color: #94a3b8; }
      }
    }

    /* Metallurgy & Geotechnics Suite */
    .metallurgy-suite {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .geotech-card {
      padding: 20px;
      border-radius: var(--radius-lg);
      border-left: 5px solid #10b981;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .geotech-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }

    .geotech-title-wrap {
      display: flex;
      align-items: center;
      gap: 12px;

      .geotech-icon {
        font-size: 2rem;
        line-height: 1;
      }

      .geotech-tag-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;

        .norma-pill {
          font-size: 0.72rem;
          font-weight: 800;
          color: var(--brand-text);
          background: rgba(3, 23, 149, 0.08);
          border: 1px solid rgba(3, 23, 149, 0.2);
          padding: 2px 8px;
          border-radius: var(--radius-full);
        }

        .station-pill {
          font-size: 0.72rem;
          font-weight: 700;
          color: var(--text-muted);
        }
      }

      .geotech-title {
        font-size: 1.15rem;
        font-weight: 800;
        color: var(--text-primary);
        margin: 0;
      }
    }

    .geotech-status-badge {
      font-size: 0.82rem;
      font-weight: 800;
      padding: 6px 14px;
      border-radius: var(--radius-full);
      letter-spacing: 0.02em;

      &.badge-emerald { background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.35); }
      &.badge-warning { background: rgba(245, 158, 11, 0.15); color: var(--warning); border: 1px solid rgba(245, 158, 11, 0.35); }
      &.badge-danger { background: rgba(239, 68, 68, 0.15); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.35); }
      &.badge-muted { background: rgba(148, 163, 184, 0.15); color: var(--text-muted); border: 1px solid rgba(148, 163, 184, 0.35); }
    }

    .geotech-advice-box {
      padding: 12px 16px;
      border-radius: var(--radius-md);
      border: 1px solid transparent;

      p {
        margin: 0;
        font-size: 0.86rem;
        line-height: 1.45;
      }
    }

    .geotech-kpis-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;

      @media (max-width: 1024px) {
        grid-template-columns: repeat(3, 1fr);
      }
      @media (max-width: 600px) {
        grid-template-columns: 1fr 1fr;
      }
    }

    .gkpi-card {
      background: var(--bg-card-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 4px;

      .gkpi-label {
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--text-muted);
        text-transform: uppercase;
      }

      .gkpi-val {
        font-size: 1.25rem;
        font-weight: 800;
        letter-spacing: -0.02em;
      }

      .gkpi-sub {
        font-size: 0.70rem;
        color: var(--text-secondary);
      }
    }

    .green-text { color: #10b981; }
    .red-text { color: #ef4444; }
    .cyan-text { color: #0284c7; }
    .purple-text { color: #8b5cf6; }
    .emerald-text { color: var(--success); }

    /* Chart Cards */
    .chart-card {
      padding: 20px;
      border-radius: var(--radius-lg);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .chart-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;

      .chart-title {
        font-size: 1rem;
        font-weight: 800;
        color: var(--text-primary);
        margin: 0 0 4px 0;
      }

      .chart-sub {
        font-size: 0.76rem;
        color: var(--text-muted);
        margin: 0;
      }
    }

    .chart-legend {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-secondary);

      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .legend-dot.green {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #10b981;
      }

      .legend-line.red-dash {
        width: 18px;
        height: 2px;
        background: #ef4444;
      }

      .legend-band.amber {
        width: 14px;
        height: 8px;
        background: rgba(245, 158, 11, 0.25);
        border: 1px solid rgba(245, 158, 11, 0.5);
      }

      .legend-band.red {
        width: 14px;
        height: 8px;
        background: rgba(239, 68, 68, 0.25);
        border: 1px solid rgba(239, 68, 68, 0.5);
      }
    }

    .svg-container {
      width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      background: var(--bg-card);
      border-radius: var(--radius-md);
      padding: 10px 0;

      .responsive-svg {
        width: 100%;
        max-width: 960px;
        max-height: 260px;
        min-width: 600px;
        height: auto;
        margin: 0 auto;
        display: block;
      }
    }

    .trend-node {
      transition: all 0.2s ease;
      cursor: pointer;

      &:hover {
        r: 8;
      }
    }

    .tromp-summary-badge {
      display: inline-flex;
      align-items: center;
      gap: 16px;
      padding: 6px 14px;
      background: var(--bg-card-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-full);
      font-size: 0.78rem;
      color: var(--text-secondary);
    }

    .tromp-explanation {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 16px;
      background: rgba(2, 132, 199, 0.06);
      border: 1px solid rgba(2, 132, 199, 0.2);
      border-radius: var(--radius-md);

      .exp-icon {
        font-size: 1.1rem;
      }

      p {
        margin: 0;
        font-size: 0.80rem;
        line-height: 1.45;
        color: var(--text-secondary);
      }
    }

    .empty-chart-box {
      padding: 30px;
      text-align: center;
      color: var(--text-muted);
      font-size: 0.86rem;
    }

    :host-context([data-theme="dark"]),
    :host-context(.dark-theme) {
      .c-dot.standby {
        background: #1e293b;
        border-color: #334155;
      }
      .delete-warning-banner {
        background: rgba(239, 68, 68, 0.15);
        border-color: rgba(239, 68, 68, 0.35);
        h4 { color: #fca5a5; }
        p { color: #f87171; }
      }
    }
  `]
})
export class CyclonesComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  offlineSync = inject(OfflineSyncService);
  private cdr = inject(ChangeDetectorRef);
  private ngZone = inject(NgZone);
  public findingsService = inject(FindingsService);

  get activeFindingsModule(): FindingModule {
    return this.selectedStation === '1RA ESTACIÓN CICLONES' ? 'CYCLONES_1' : 'CYCLONES_2';
  }

  get activeFindingsTitle(): string {
    return this.selectedStation === '1RA ESTACIÓN CICLONES'
      ? '1ra Estación (CY1/2)'
      : '2da Estación (CY3/4)';
  }

  activeView: 'TABLE' | 'METALLURGY' = 'TABLE';
  hoveredTrendPoint: any = null;

  cyclones: CycloneReport[] = [];
  rawStationSamples: StationSample[] = [];
  filteredStationSamples: StationSample[] = [];
  groupedSamples: GroupedSample[] = [];

  selectedStation: string = '1RA ESTACIÓN CICLONES';
  selectedShift: string = 'ALL';
  filterDate: string = '';

  isDeleteModalOpen = false;
  isPdfModalOpen = false;
  groupToDelete: GroupedSample | null = null;

  quickHours: string[] = ['20:00', '23:00', '02:00', '05:00', '08:00', '11:00', '14:00', '17:00'];

  generalAverages: GeneralAverages = {
    solids_feed: 0,
    solids_of: 0,
    solids_uf: 0,
    mesh200_feed: 0,
    mesh200_of: 0,
    mesh200_uf: 0
  };

  isSampleModalOpen = false;
  isCreateModalOpen = false;

  newSample = {
    station: '1RA ESTACIÓN CICLONES',
    sample_time: '20:00',
    battery_tag: 'CY1',
    shift_code: 'G1',
    solids_feed: 0,
    solids_of: 0,
    solids_uf: 0,
    mesh200_feed: 0,
    mesh200_of: 0,
    mesh200_uf: 0,
    date: getCurrentActiveShift().dateStr
  };

  newCyclone = {
    battery_tag: 'CYCLOPAC-BATERIA-03',
    total_cyclones: 12,
    active_cyclones: 10,
    feed_pressure_psi: 18.2,
    feed_density_kgm3: 1650,
    p80_microns: 149,
    overflow_density: 1285,
    underflow_density: 1970,
    flocculant_ppm: 14.0,
    status: 'OPTIMAL' as const,
    notes: 'Inspección de rutina completada'
  };

  private isLocallyMutating = false;

  private syncListener = (e: any) => {
    if (e.detail?.source === 'local' || this.isLocallyMutating) return;
    const ent = (e.detail?.entity || '').toLowerCase();
    const key = (e.detail?.key || '').toLowerCase();
    if (ent.includes('cyclone') || ent.includes('ciclone') || key.includes('cyclone')) {
      this.ngZone.run(() => {
        this.loadStationSamples();
        this.loadCyclones();
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      });
    }
  };

  ngOnInit(): void {
    this.newSample.shift_code = getCurrentActiveShift().activeGuard.code;
    // Inicializar con fallback de datos reales de inmediato
    this.useFallbackData();
    this.loadCyclones();
    this.loadStationSamples();

    if (typeof window !== 'undefined') {
      window.addEventListener('basetrack_cloud_sync', this.syncListener);
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('basetrack_cloud_sync', this.syncListener);
    }
  }

  selectStation(station: string): void {
    this.selectedStation = station;
    this.newSample.station = station;
    if (station === '1RA ESTACIÓN CICLONES') {
      this.newSample.battery_tag = 'CY1';
    } else {
      this.newSample.battery_tag = 'CY3';
    }
    this.loadStationSamples();
  }

  resetFilters(): void {
    this.selectedShift = 'ALL';
    this.filterDate = '';
    this.filterSamples();
  }

  useFallbackData(): void {
    this.rawStationSamples = [];
    this.filterSamples();
  }

  loadStationSamples(): void {
    const cached = getRealtimeData<StationSample[]>('cyclone_samples', []);
    if (cached && cached.length > 0) {
      this.rawStationSamples = cached;
      this.filterSamples();
    }

    const url = `${getApiBaseUrl()}/cyclones/station-samples?station=${encodeURIComponent(this.selectedStation)}`;
    this.http.get<any>(url).subscribe({
      next: (res) => {
        if (res.success && res.data && res.data.length > 0) {
          this.rawStationSamples = res.data;
          saveRealtimeData('cyclone_samples', this.rawStationSamples, { skipBroadcast: true });
          this.filterSamples();
        } else if (!cached || cached.length === 0) {
          this.useFallbackData();
        }
      },
      error: () => {
        if (!cached || cached.length === 0) {
          this.useFallbackData();
        }
      }
    });
  }

  filterSamples(): void {
    const targetStation = this.selectedStation.toLowerCase().trim();
    let list = this.rawStationSamples.filter(s => s.station.toLowerCase().trim().includes(targetStation.includes('1ra') ? '1ra' : '2da'));

    if (this.selectedShift !== 'ALL') {
      list = list.filter(s => s.shift_code === this.selectedShift);
    }

    if (this.filterDate) {
      list = list.filter(s => s.date === this.filterDate);
    }

    this.filteredStationSamples = list;
    this.groupSamples(list);
    this.computeAverages(list);
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  groupSamples(samples: StationSample[]): void {
    const map = new Map<string, StationSample[]>();
    for (const s of samples) {
      if (!map.has(s.sample_time)) {
        map.set(s.sample_time, []);
      }
      map.get(s.sample_time)!.push(s);
    }

    this.groupedSamples = Array.from(map.entries())
      .map(([time, rows]) => ({
        time,
        rows: rows.sort((a, b) => a.battery_tag.localeCompare(b.battery_tag))
      }))
      .sort((a, b) => {
        const order = ['20:00', '23:00', '02:00', '05:00', '08:00', '11:00', '14:00', '17:00'];
        const idxA = order.indexOf(a.time);
        const idxB = order.indexOf(b.time);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        return a.time.localeCompare(b.time);
      });
  }

  computeAverages(samples: StationSample[]): void {
    if (samples.length === 0) {
      this.generalAverages = {
        solids_feed: 0,
        solids_of: 0,
        solids_uf: 0,
        mesh200_feed: 0,
        mesh200_of: 0,
        mesh200_uf: 0
      };
      return;
    }

    const counts = {
      solids_feed: 0,
      solids_of: 0,
      solids_uf: 0,
      mesh200_feed: 0,
      mesh200_of: 0,
      mesh200_uf: 0
    };

    const sum = samples.reduce((acc, c) => {
      const sf = Number(c.solids_feed || 0);
      if (sf > 0) { acc.solids_feed += sf; counts.solids_feed++; }
      const so = Number(c.solids_of || 0);
      if (so > 0) { acc.solids_of += so; counts.solids_of++; }
      const su = Number(c.solids_uf || 0);
      if (su > 0) { acc.solids_uf += su; counts.solids_uf++; }
      const mf = Number(c.mesh200_feed || 0);
      if (mf > 0) { acc.mesh200_feed += mf; counts.mesh200_feed++; }
      const mo = Number(c.mesh200_of || 0);
      if (mo > 0) { acc.mesh200_of += mo; counts.mesh200_of++; }
      const mu = Number(c.mesh200_uf || 0);
      if (mu > 0) { acc.mesh200_uf += mu; counts.mesh200_uf++; }
      return acc;
    }, { solids_feed: 0, solids_of: 0, solids_uf: 0, mesh200_feed: 0, mesh200_of: 0, mesh200_uf: 0 });

    this.generalAverages = {
      solids_feed: counts.solids_feed > 0 ? Number((sum.solids_feed / counts.solids_feed).toFixed(2)) : 0,
      solids_of: counts.solids_of > 0 ? Number((sum.solids_of / counts.solids_of).toFixed(2)) : 0,
      solids_uf: counts.solids_uf > 0 ? Number((sum.solids_uf / counts.solids_uf).toFixed(2)) : 0,
      mesh200_feed: counts.mesh200_feed > 0 ? Number((sum.mesh200_feed / counts.mesh200_feed).toFixed(2)) : 0,
      mesh200_of: counts.mesh200_of > 0 ? Number((sum.mesh200_of / counts.mesh200_of).toFixed(2)) : 0,
      mesh200_uf: counts.mesh200_uf > 0 ? Number((sum.mesh200_uf / counts.mesh200_uf).toFixed(2)) : 0
    };
  }

  get isFirstStage(): boolean {
    return String(this.selectedStation || '').includes('1RA');
  }

  get sandLimitMax(): number {
    return this.isFirstStage ? 23.5 : 18.0;
  }

  get sandLimitCrit(): number {
    return this.isFirstStage ? 25.5 : 20.0;
  }

  get trendMaxY(): number {
    return Number((190 - (this.sandLimitMax / 30) * 170).toFixed(1));
  }

  get trendCritY(): number {
    return Number((190 - (this.sandLimitCrit / 30) * 170).toFixed(1));
  }

  get trendCritHeight(): number {
    return Number(Math.max(0, this.trendCritY - 20).toFixed(1));
  }

  get trendWarnHeight(): number {
    return Number(Math.max(0, this.trendMaxY - this.trendCritY).toFixed(1));
  }

  get sandClassification(): SandClassification {
    return classifyDamSandAptitude(this.generalAverages.mesh200_uf, this.isFirstStage ? '1RA' : '2DA');
  }

  get solidsRecoveryPct(): number {
    return calculateSolidsMassRecovery(
      this.generalAverages.solids_feed,
      this.generalAverages.solids_of,
      this.generalAverages.solids_uf
    );
  }

  get trompData(): { points: TrompPoint[]; d50: number } {
    return computeTrompCurve(
      this.generalAverages.mesh200_feed,
      this.generalAverages.mesh200_of,
      this.generalAverages.mesh200_uf,
      this.solidsRecoveryPct
    );
  }

  get safetyMargin(): number {
    const val = Number(this.generalAverages.mesh200_uf || 0);
    return val > 0 ? Number((this.sandLimitMax - val).toFixed(2)) : 0;
  }

  get trendPoints(): Array<{
    x: number;
    y: number;
    time: string;
    battery: string;
    ufMesh200: number;
    ufSolids: number;
    isApto: boolean;
    isWarn: boolean;
    isCrit: boolean;
  }> {
    const samples = (this.filteredStationSamples || []).filter(s => Number(s.mesh200_uf || 0) > 0);
    if (samples.length === 0) return [];

    const width = 760;
    const paddingX = 70;
    const paddingRight = 40;
    const availWidth = width - paddingX - paddingRight;
    const step = samples.length > 1 ? availWidth / (samples.length - 1) : availWidth / 2;

    const minY = 20;
    const maxY = 190;
    const maxVal = 30;

    return samples.map((s, idx) => {
      const val = Number(s.mesh200_uf || 0);
      const clamped = Math.min(Math.max(val, 0), maxVal);
      const x = Number((paddingX + (samples.length === 1 ? availWidth / 2 : idx * step)).toFixed(1));
      const y = Number((maxY - (clamped / maxVal) * (maxY - minY)).toFixed(1));

      return {
        x,
        y,
        time: s.sample_time,
        battery: s.battery_tag,
        ufMesh200: val,
        ufSolids: Number(s.solids_uf || 0),
        isApto: val <= this.sandLimitMax,
        isWarn: val > this.sandLimitMax && val <= this.sandLimitCrit,
        isCrit: val > this.sandLimitCrit
      };
    });
  }

  get trendSvgPolyline(): string {
    const pts = this.trendPoints;
    if (pts.length === 0) return '';
    return pts.map(p => `${p.x},${p.y}`).join(' ');
  }

  get trendSvgArea(): string {
    const pts = this.trendPoints;
    if (pts.length === 0) return '';
    const first = pts[0];
    const last = pts[pts.length - 1];
    return `M ${first.x} 190 L ` + pts.map(p => `${p.x} ${p.y}`).join(' L ') + ` L ${last.x} 190 Z`;
  }

  get trompSvgPolyline(): string {
    const pts = this.trompData.points;
    if (!pts || pts.length === 0) return '';

    const width = 750;
    const paddingX = 60;
    const availWidth = width - paddingX - 40;
    const minY = 20;
    const maxY = 185;
    const step = availWidth / (pts.length - 1);

    return pts.map((p, idx) => {
      const x = paddingX + idx * step;
      const y = maxY - (p.partitionPct / 100) * (maxY - minY);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  }

  get trompScaledPoints(): Array<{ x: number; y: number; point: TrompPoint }> {
    const pts = this.trompData.points;
    if (!pts || pts.length === 0) return [];

    const width = 750;
    const paddingX = 60;
    const availWidth = width - paddingX - 40;
    const minY = 20;
    const maxY = 185;
    const step = availWidth / (pts.length - 1);

    return pts.map((p, idx) => ({
      x: Number((paddingX + idx * step).toFixed(1)),
      y: Number((maxY - (p.partitionPct / 100) * (maxY - minY)).toFixed(1)),
      point: p
    }));
  }

  trackByGroup(index: number, group: GroupedSample): string {
    return group.rows[0]?.id || String(index);
  }

  trackByRow(index: number, row: StationSample): string {
    return row.id;
  }

  get availableBatteries(): string[] {
    if (this.selectedStation.toLowerCase().includes('1ra')) {
      return ['CY1', 'CY2'];
    }
    return ['CY3', 'CY4'];
  }

  addSampleRow(): void {
    const is1ra = this.selectedStation.toLowerCase().includes('1ra');
    const now = new Date();
    const currentHour = `${String(now.getHours()).padStart(2, '0')}:00`;

    // Determinar la siguiente hora en secuencia
    let targetHour = currentHour;
    if (this.groupedSamples.length > 0) {
      const lastGroup = this.groupedSamples[this.groupedSamples.length - 1];
      targetHour = this.getNextQuickHour(lastGroup.time);
    } else {
      targetHour = this.quickHours[0] || '20:00';
    }

    // Agregar la hora completa: exactamente dos muestras (CY3 y CY4 para 2da, o CY1 y CY2 para 1ra)
    const batteries = is1ra ? ['CY1', 'CY2'] : ['CY3', 'CY4'];
    const finalShift = this.selectedShift !== 'ALL' ? this.selectedShift : getCurrentActiveShift().activeGuard.code;
    const finalDate = this.filterDate || getCurrentActiveShift().dateStr;

    for (const bat of batteries) {
      const newId = 'spl-' + Date.now() + '-' + bat.toLowerCase() + '-' + Math.random().toString(36).substring(2, 6);
      const newSample: StationSample = {
        id: newId,
        station: this.selectedStation,
        sample_time: targetHour,
        battery_tag: bat,
        solids_feed: 0,
        solids_of: 0,
        solids_uf: 0,
        mesh200_feed: 0,
        mesh200_of: 0,
        mesh200_uf: 0,
        shift_code: finalShift,
        date: finalDate,
        created_at: new Date().toISOString()
      };
      this.rawStationSamples.push(newSample);
      this.saveRowToBackend(newSample, true);
    }

    saveRealtimeData('cyclone_samples', this.rawStationSamples);
    this.filterSamples();
  }

  deleteHourGroup(group: GroupedSample): void {
    for (const row of group.rows) {
      const id = row.id;
      if (id && !id.startsWith('s-')) {
        const deleteUrl = `${getApiBaseUrl()}/cyclones/station-samples/${id}`;
        if (this.offlineSync.isOnline()) {
          this.http.delete<any>(deleteUrl).subscribe({
            next: () => console.log(`Deleted sample ${id}`),
            error: (err) => console.warn('Delete error or offline', err)
          });
        } else {
          this.offlineSync.queueAction(deleteUrl, 'DELETE' as any, {}, `Eliminar muestra ${row.station} ${row.sample_time} ${row.battery_tag}`);
        }
      }
    }

    const rowIds = new Set(group.rows.map(r => r.id).filter(Boolean));
    const targetStation = this.selectedStation.toLowerCase().trim();

    this.rawStationSamples = this.rawStationSamples.filter(s => {
      if (s.id && rowIds.has(s.id)) return false;
      if (s.sample_time === group.time && s.station.toLowerCase().trim().includes(targetStation.includes('1ra') ? '1ra' : '2da')) {
        return false;
      }
      return true;
    });

    saveRealtimeData('cyclone_samples', this.rawStationSamples);
    this.filterSamples();
    if (this.groupToDelete) {
      this.isDeleteModalOpen = false;
      this.groupToDelete = null;
    }
  }

  getNextQuickHour(currentTime: string): string {
    const idx = this.quickHours.indexOf(currentTime);
    if (idx !== -1 && idx < this.quickHours.length - 1) {
      return this.quickHours[idx + 1];
    }
    const parts = (currentTime || '00:00').split(':');
    const h = (parseInt(parts[0] || '0', 10) + 1) % 24;
    return `${String(h).padStart(2, '0')}:00`;
  }

  onGroupTimeChange(group: GroupedSample, newTime: string): void {
    const cleanTime = (newTime || '').trim();
    const fallbackTime = group.rows[0]?.sample_time || '20:00';
    if (!/^\d{2}:\d{2}$/.test(cleanTime)) {
      group.time = fallbackTime;
      return;
    }
    if (cleanTime === fallbackTime && group.rows.every(r => r.sample_time === cleanTime)) {
      return;
    }

    this.isLocallyMutating = true;
    try {
      group.time = cleanTime;
      const rowIds = new Set(group.rows.map(r => r.id));
      for (const s of this.rawStationSamples) {
        if (rowIds.has(s.id)) {
          s.sample_time = cleanTime;
        }
      }
      for (const row of group.rows) {
        row.sample_time = cleanTime;
        this.saveRowToBackend(row);
      }
      saveRealtimeData('cyclone_samples', this.rawStationSamples);
      this.filterSamples();
    } finally {
      setTimeout(() => {
        this.isLocallyMutating = false;
      }, 600);
    }
  }

  onCellChange(row: StationSample): void {
    row.solids_feed = Number(row.solids_feed || 0);
    row.solids_of = Number(row.solids_of || 0);
    row.solids_uf = Number(row.solids_uf || 0);
    row.mesh200_feed = Number(row.mesh200_feed || 0);
    row.mesh200_of = Number(row.mesh200_of || 0);
    row.mesh200_uf = Number(row.mesh200_uf || 0);

    saveRealtimeData('cyclone_samples', this.rawStationSamples);
    this.computeAverages(this.filteredStationSamples);
  }

  saveRow(row: StationSample): void {
    this.onCellChange(row);
    this.saveRowToBackend(row);
  }

  saveRowToBackend(row: StationSample, isNew = false): void {
    const endpoint = `${getApiBaseUrl()}/cyclones/station-samples/${row.id}`;
    const payload = {
      station: row.station,
      sample_time: row.sample_time,
      battery_tag: row.battery_tag,
      solids_feed: Number(row.solids_feed || 0),
      solids_of: Number(row.solids_of || 0),
      solids_uf: Number(row.solids_uf || 0),
      mesh200_feed: Number(row.mesh200_feed || 0),
      mesh200_of: Number(row.mesh200_of || 0),
      mesh200_uf: Number(row.mesh200_uf || 0),
      shift_code: row.shift_code || getCurrentActiveShift().activeGuard.code,
      date: row.date || getCurrentActiveShift().dateStr
    };

    if (this.offlineSync.isOnline()) {
      this.http.put<any>(endpoint, payload).subscribe({
        next: () => {},
        error: () => {
          this.offlineSync.queueAction(endpoint, 'PUT' as any, payload, `Muestra ${row.sample_time} ${row.battery_tag}`);
        }
      });
    } else {
      this.offlineSync.queueAction(endpoint, 'PUT' as any, payload, `Muestra ${row.sample_time} ${row.battery_tag}`);
    }
  }

  openSampleModal(): void {
    this.addSampleRow();
  }

  saveStationSample(): void {
    this.addSampleRow();
    this.isSampleModalOpen = false;
  }

  openDeleteModal(group: GroupedSample): void {
    this.groupToDelete = group;
    this.isDeleteModalOpen = true;
  }

  deleteSingleRow(row: StationSample): void {
    const id = row.id;
    if (id && !id.startsWith('s-')) {
      const deleteUrl = `${getApiBaseUrl()}/cyclones/station-samples/${id}`;
      if (this.offlineSync.isOnline()) {
        this.http.delete<any>(deleteUrl).subscribe({
          next: () => console.log(`Deleted sample ${id}`),
          error: (err) => console.warn('Delete error or offline', err)
        });
      } else {
        this.offlineSync.queueAction(deleteUrl, 'DELETE' as any, {}, `Eliminar muestra ${row.station} ${row.sample_time} ${row.battery_tag}`);
      }
    }

    this.rawStationSamples = this.rawStationSamples.filter(s => s !== row && s.id !== id);
    saveRealtimeData('cyclone_samples', this.rawStationSamples);
    this.filterSamples();
    if (this.groupToDelete) {
      this.groupToDelete.rows = this.groupToDelete.rows.filter(r => r !== row && r.id !== id);
      if (this.groupToDelete.rows.length === 0) {
        this.isDeleteModalOpen = false;
        this.groupToDelete = null;
      }
    }
  }

  deleteEntireGroup(group: GroupedSample): void {
    for (const row of group.rows) {
      const id = row.id;
      if (id && !id.startsWith('s-') && !id.startsWith('temp-') && !id.startsWith('sample-')) {
        const deleteUrl = `${getApiBaseUrl()}/cyclones/station-samples/${id}`;
        if (this.offlineSync.isOnline()) {
          this.http.delete<any>(deleteUrl).subscribe({
            next: () => console.log(`Deleted sample ${id}`),
            error: (err) => console.warn('Delete error or offline', err)
          });
        } else {
          this.offlineSync.queueAction(deleteUrl, 'DELETE' as any, {}, `Eliminar muestra ${row.station} ${row.sample_time} ${row.battery_tag}`);
        }
      }
    }

    const rowIds = new Set(group.rows.map(r => r.id).filter(Boolean));
    const targetStation = this.selectedStation.toLowerCase().trim();

    this.rawStationSamples = this.rawStationSamples.filter(s => {
      if (s.id && rowIds.has(s.id)) return false;
      if (s.sample_time === group.time && s.station.toLowerCase().trim().includes(targetStation.includes('1ra') ? '1ra' : '2da')) {
        return false;
      }
      return true;
    });

    saveRealtimeData('cyclone_samples', this.rawStationSamples);
    this.filterSamples();
    this.isDeleteModalOpen = false;
    this.groupToDelete = null;
  }

  exportCsv(): void {
    const headers = ['ESTACION', 'HORA', 'BATERIA', 'SOLIDOS_FEED', 'SOLIDOS_OF', 'SOLIDOS_UF', 'MALLA200_FEED', 'MALLA200_OF', 'MALLA200_UF', 'TURNO', 'FECHA'];
    const rows = this.filteredStationSamples.map(s => [
      s.station,
      s.sample_time,
      s.battery_tag,
      s.solids_feed,
      s.solids_of,
      s.solids_uf,
      s.mesh200_feed,
      s.mesh200_of,
      s.mesh200_uf,
      s.shift_code,
      s.date
    ]);

    rows.push([
      'PROMEDIO GENERAL',
      '-',
      '-',
      this.generalAverages.solids_feed,
      this.generalAverages.solids_of,
      this.generalAverages.solids_uf,
      this.generalAverages.mesh200_feed,
      this.generalAverages.mesh200_of,
      this.generalAverages.mesh200_uf,
      this.selectedShift,
      this.filterDate || getCurrentActiveShift().dateStr
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${this.selectedStation.replace(/\s+/g, '_').toLowerCase()}_reporte.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  loadCyclones(): void {
    this.http.get<any>(`${getApiBaseUrl()}/cyclones`).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.cyclones = res.data;
        }
      },
      error: () => {
        const curShift = getCurrentActiveShift().activeGuard.code;
        this.cyclones = [
          {
            id: 'c-1', battery_tag: 'CYCLOPAC-BATERIA-01', total_cyclones: 12,
            active_cyclones: 10, feed_pressure_psi: 18.5, feed_density_kgm3: 1650,
            p80_microns: 148, overflow_density: 1280, underflow_density: 1980,
            flocculant_ppm: 14.2, status: 'OPTIMAL', shift_code: curShift,
            notes: 'Ciclones 03 y 07 en standby. P80 en 148 µm en rango óptimo de flotación.',
            created_at: new Date().toISOString()
          },
          {
            id: 'c-2', battery_tag: 'CYCLOPAC-BATERIA-02', total_cyclones: 12,
            active_cyclones: 9, feed_pressure_psi: 17.2, feed_density_kgm3: 1640,
            p80_microns: 155, overflow_density: 1295, underflow_density: 1960,
            flocculant_ppm: 13.8, status: 'ATTENTION', shift_code: curShift,
            notes: 'Ciclón 11 cerrado por arenado en ápice (Apex).',
            created_at: new Date().toISOString()
          }
        ];
      }
    });
  }

  getCycloneDots(battery: CycloneReport) {
    const dots = [];
    for (let i = 0; i < battery.total_cyclones; i++) {
      dots.push({ active: i < battery.active_cyclones });
    }
    return dots;
  }

  saveCyclone(): void {
    const endpoint = `${getApiBaseUrl()}/cyclones`;
    if (this.offlineSync.isOnline()) {
      this.http.post<any>(endpoint, this.newCyclone).subscribe({
        next: () => {
          this.isCreateModalOpen = false;
          this.loadCyclones();
        },
        error: () => {
          this.offlineSync.queueAction(endpoint, 'POST', this.newCyclone, 'Ciclón ' + this.newCyclone.battery_tag);
          this.isCreateModalOpen = false;
        }
      });
    } else {
      this.offlineSync.queueAction(endpoint, 'POST', this.newCyclone, 'Ciclón ' + this.newCyclone.battery_tag);
      this.isCreateModalOpen = false;
    }
  }
}
