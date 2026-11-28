import { Component, OnInit, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FindingsService, FindingModule } from '../../core/services/findings.service';

@Component({
  selector: 'app-critical-incidents-alert',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    @if (criticalPending().length > 0) {
      <section class="critical-alert-banner" aria-label="Alertas de incidentes críticos pendientes">
        <div class="alert-left">
          <div class="alert-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="19" height="19">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div class="alert-content">
            <div class="alert-title">
              <strong>{{ criticalPending().length }} {{ criticalPending().length === 1 ? 'Incidente Crítico/Alto Pendiente' : 'Incidentes Críticos/Altos Pendientes' }}</strong>
              <span class="alert-sub">Requieren seguimiento de guardia o cierre operacional</span>
            </div>
            <div class="alert-items">
              @for (item of criticalPending().slice(0, 3); track item.id) {
                <div class="alert-chip">
                  <span class="chip-sev" [attr.data-sev]="item.severity">{{ item.severity }}</span>
                  <span class="chip-area">{{ formatModule(item.module) }}</span>
                  <span class="chip-desc">{{ item.description }}</span>
                </div>
              }
            </div>
          </div>
        </div>

        <a routerLink="/incidents" class="alert-cta">
          Ver en Reporte de Incidentes &rarr;
        </a>
      </section>
    }
  `,
  styles: [`
    .critical-alert-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 0.85rem 1.1rem;
      border-radius: 12px;
      background: linear-gradient(135deg, #fef2f2 0%, #fff7ed 100%);
      border: 1px solid #fecaca;
      border-left: 5px solid #dc2626;
      margin-bottom: 1rem;
    }

    .alert-left {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      flex: 1;
      min-width: 240px;
    }

    .alert-icon {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: #fee2e2;
      color: #dc2626;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .alert-content {
      flex: 1;
      min-width: 0;
    }

    .alert-title {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-wrap: wrap;
      font-size: 0.88rem;
      color: #991b1b;
    }

    .alert-sub {
      font-size: 0.76rem;
      color: #b45309;
      font-weight: 600;
    }

    .alert-items {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      margin-top: 0.35rem;
    }

    .alert-chip {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.78rem;
      color: #1e293b;
      min-width: 0;
    }

    .chip-sev {
      font-size: 0.65rem;
      font-weight: 800;
      padding: 1px 5px;
      border-radius: 4px;
      color: #ffffff;
      background: #ea580c;
      flex-shrink: 0;
    }

    .chip-sev[data-sev="CRITICA"] {
      background: #dc2626;
    }

    .chip-area {
      font-weight: 700;
      color: #031795;
      flex-shrink: 0;
    }

    .chip-desc {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .alert-cta {
      display: inline-flex;
      align-items: center;
      padding: 0.5rem 0.9rem;
      border-radius: 8px;
      background: #dc2626;
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 700;
      text-decoration: none;
      white-space: nowrap;
    }

    .alert-cta:hover {
      background: #b91c1c;
    }
  `]
})
export class CriticalIncidentsAlertComponent implements OnInit {
  private findingsService = inject(FindingsService);

  criticalPending = computed(() =>
    this.findingsService
      .allIncidents()
      .filter(
        (i) =>
          (i.status || 'PENDIENTE') === 'PENDIENTE' &&
          (i.severity === 'CRITICA' || i.severity === 'ALTA')
      )
  );

  ngOnInit(): void {
    this.findingsService.loadAllIncidents();
  }

  formatModule(mod: FindingModule): string {
    const map: Record<FindingModule, string> = {
      PUMPS: 'Bombas',
      CYCLONES: 'Ciclones',
      CYCLONES_1: 'Ciclones 1ra Est.',
      CYCLONES_2: 'Ciclones 2da Est.',
      TAILINGS: 'Descarga',
      INCIDENTS: 'Planta'
    };
    return map[mod] || mod;
  }
}
