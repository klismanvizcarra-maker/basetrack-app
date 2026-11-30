import { Component, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { getRealtimeData } from '../../core/storage/local-store.util';
import { PlantParametersService } from '../../core/services/plant-parameters.service';
import { EppWarehouseService } from '../../core/services/epp-warehouse.service';
import {
  PredictiveAlert,
  detectCycloneFinesDrift,
  detectFreeboardDrift,
  detectPiezometerDrift,
  computeEppCoverageAlerts
} from '../utils/predictive-alerts.util';

@Component({
  selector: 'app-predictive-alerts-banner',
  standalone: true,
  imports: [CommonModule, RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="predictive-banner" *ngIf="alerts().length > 0" role="region" aria-label="Alertas predictivas de deriva">
      <div class="predictive-head">
        <div class="predictive-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M3 3v18h18"></path>
            <path d="M18 9l-5 5-4-4-3 3"></path>
          </svg>
          <strong>Alertas Predictivas de Deriva ({{ alerts().length }})</strong>
        </div>
        <button type="button" class="predictive-toggle" (click)="collapsed.set(!collapsed())">
          {{ collapsed() ? 'Mostrar' : 'Ocultar' }}
        </button>
      </div>
      <div class="predictive-list" *ngIf="!collapsed()">
        <a
          class="predictive-item"
          *ngFor="let a of alerts()"
          [routerLink]="a.route"
          [class.is-critical]="a.severity === 'CRITICAL'"
        >
          <span class="predictive-badge">{{ a.domain }}</span>
          <div class="predictive-copy">
            <strong>{{ a.title }}</strong>
            <span>{{ a.detail }}</span>
          </div>
          <span class="predictive-arrow">→</span>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .predictive-banner {
      margin: 0 0 14px 0;
      padding: 10px 14px;
      border-radius: 12px;
      border: 1px solid rgba(245, 158, 11, 0.38);
      background: rgba(245, 158, 11, 0.08);
      color: var(--text-primary);
    }
    .predictive-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .predictive-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.84rem;
      color: #b45309;
    }
    :host-context(.dark) .predictive-title { color: #fbbf24; }
    .predictive-toggle {
      background: transparent;
      border: 1px solid rgba(245, 158, 11, 0.35);
      border-radius: 6px;
      padding: 2px 8px;
      font-size: 0.74rem;
      font-weight: 600;
      color: inherit;
      cursor: pointer;
    }
    .predictive-list {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 8px;
      margin-top: 8px;
    }
    .predictive-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-subtle, #e2e8f0);
      text-decoration: none;
      color: inherit;
      font-size: 0.78rem;
    }
    .predictive-item.is-critical {
      border-color: rgba(239, 68, 68, 0.45);
    }
    .predictive-badge {
      font-size: 0.65rem;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(245, 158, 11, 0.16);
      color: #b45309;
      flex-shrink: 0;
    }
    .predictive-item.is-critical .predictive-badge {
      background: rgba(239, 68, 68, 0.15);
      color: #dc2626;
    }
    .predictive-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }
    .predictive-copy span {
      color: var(--text-secondary, #64748b);
      font-size: 0.72rem;
    }
    .predictive-arrow {
      font-weight: 700;
      opacity: 0.6;
    }
  `]
})
export class PredictiveAlertsBannerComponent implements OnInit {
  private readonly plantParams = inject(PlantParametersService);
  private readonly eppService = inject(EppWarehouseService);

  readonly collapsed = signal(false);
  private readonly refreshTick = signal(0);

  readonly alerts = computed<PredictiveAlert[]>(() => {
    this.refreshTick();
    const list: PredictiveAlert[] = [];
    const params = this.plantParams.parameters();

    const cycloneRows = getRealtimeData<Array<{ station?: string; mesh_200_uf?: number }>>('cyclones_realtime', []);
    if (Array.isArray(cycloneRows) && cycloneRows.length > 0) {
      const s1 = cycloneRows
        .filter((r) => (r.station || '').includes('1') || (r.station || '').toUpperCase().includes('CY1'))
        .map((r) => Number(r.mesh_200_uf || 0));
      const s2 = cycloneRows
        .filter((r) => (r.station || '').includes('2') || (r.station || '').toUpperCase().includes('CY3'))
        .map((r) => Number(r.mesh_200_uf || 0));

      const a1 = detectCycloneFinesDrift(s1, 23.5, 25.5, '1ra Estación');
      const a2 = detectCycloneFinesDrift(s2, 20.0, 22.0, '2da Estación');
      if (a1) list.push(a1);
      if (a2) list.push(a2);
    }

    const tailingsRows = getRealtimeData<Array<{ freeboard_m?: number; piezometer_kpa?: number }>>('tailings_realtime', []);
    if (Array.isArray(tailingsRows) && tailingsRows.length > 0) {
      const freeboardAlert = detectFreeboardDrift(
        tailingsRows.map((r) => Number(r.freeboard_m || 0)),
        params.tailings_min_freeboard_meters || 2.5
      );
      const piezoAlert = detectPiezometerDrift(
        tailingsRows.map((r) => Number(r.piezometer_kpa || 0)),
        params.tailings_max_piezometer_kpa || 120
      );
      if (freeboardAlert) list.push(freeboardAlert);
      if (piezoAlert) list.push(piezoAlert);
    }

    const eppItems = this.eppService.items();
    const eppOut = this.eppService.movements().filter((m) => m.type === 'OUT');
    if (eppItems.length > 0 && eppOut.length > 0) {
      list.push(...computeEppCoverageAlerts(eppItems, eppOut).slice(0, 3));
    }

    return list;
  });

  ngOnInit(): void {
    this.eppService.loadItems().catch(() => {});
    this.eppService.loadMovements({ type: 'OUT', limit: 100 }).catch(() => {});
    this.refreshTick.update((n) => n + 1);
  }
}
