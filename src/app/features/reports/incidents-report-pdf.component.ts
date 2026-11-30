import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OperationalFinding, FindingModule } from '../../core/services/findings.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { siteToday } from '../../shared/utils/site-date.util';

@Component({
  selector: 'app-incidents-report-pdf',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="pdf-modal-backdrop" *ngIf="isOpen" (click)="close.emit()">
      <div class="pdf-modal-shell" (click)="$event.stopPropagation()">
        <div class="pdf-toolbar no-print">
          <div>
            <strong>{{ incidents.length === 1 ? 'Vista Previa — Ficha Completa de Evento' : 'Vista Previa — Reporte Completo de Eventos' }}</strong>
            <span>{{ incidents.length }} {{ incidents.length === 1 ? 'evento seleccionado' : 'eventos seleccionados' }} con reporte y absolución en un solo PDF</span>
          </div>
          <div class="toolbar-btns">
            <button type="button" class="btn-export" [disabled]="isExporting || incidents.length === 0" (click)="downloadPdf()">
              {{ isExporting ? 'Generando PDF...' : 'Descargar PDF' }}
            </button>
            <button type="button" class="btn-close-modal" (click)="close.emit()">Cerrar</button>
          </div>
        </div>

        <div class="pdf-scroll-area">
          <div id="printable-incidents-report" class="printable-doc">
            <div data-pdf-block>
              <header class="doc-header">
                <div class="brand-block">
                  <div class="brand-title">BASETRACK APP</div>
                  <div class="brand-sub">
                    {{ incidents.length === 1
                      ? 'FICHA INTEGRAL DE EVENTO OPERACIONAL Y ABSOLUCIÓN'
                      : 'REPORTE OFICIAL DE EVENTOS, TRAZABILIDAD Y PROBLEMAS ABSUELTOS' }}
                  </div>
                </div>
                <div class="doc-meta">
                  <div><strong>Fecha Emisión:</strong> {{ today }}</div>
                  <div><strong>Alcance:</strong> {{ filterSummary || (incidents.length === 1 ? 'Evento individual' : 'Eventos seleccionados') }}</div>
                  <div><strong>Eventos incluidos:</strong> {{ incidents.length }}</div>
                </div>
              </header>

              <section class="kpi-strip" *ngIf="incidents.length > 1">
                <div class="kpi-box"><span>Total</span><strong>{{ incidents.length }}</strong></div>
                <div class="kpi-box kpi-pend"><span>Pendientes</span><strong>{{ pendingCount }}</strong></div>
                <div class="kpi-box kpi-res"><span>Absueltos</span><strong>{{ resolvedCount }}</strong></div>
                <div class="kpi-box kpi-crit"><span>Críticos/Altos Pend.</span><strong>{{ criticalPendingCount }}</strong></div>
              </section>
            </div>

            <section class="doc-list" *ngIf="incidents.length > 0; else emptyDoc">
              <article
                class="event-dossier"
                data-pdf-block
                *ngFor="let item of incidents; let i = index"
                [attr.data-sev]="item.severity || 'MEDIA'"
              >
                <div class="dossier-head">
                  <div class="dossier-badges">
                    <span class="c-idx">EVENTO #{{ pad(i + 1) }}</span>
                    <span class="c-status" [attr.data-status]="item.status || 'PENDIENTE'">
                      {{ (item.status || 'PENDIENTE') === 'RESUELTO' ? 'PROBLEMA ABSUELTO' : 'PENDIENTE' }}
                    </span>
                    <span class="c-sev" [attr.data-sev]="item.severity || 'MEDIA'">SEVERIDAD {{ item.severity || 'MEDIA' }}</span>
                    <span class="c-area">{{ formatModule(item.module) }}</span>
                    <span class="c-cat">{{ formatCategory(item.category) }}</span>
                    <span class="c-tag" *ngIf="item.equipment_tag">Equipo: {{ item.equipment_tag }}</span>
                    <span class="c-shift" *ngIf="item.shift_code">{{ item.shift_code }}</span>
                  </div>
                  <div class="dossier-sla" [class.sla-res]="item.status === 'RESUELTO'">
                    {{ formatElapsed(item) }}
                  </div>
                </div>

                <div class="dossier-grid">
                  <div class="dossier-section section-report">
                    <div class="section-title">1. REPORTE DEL EVENTO Y PROBLEMA DETECTADO</div>
                    <p class="c-desc">{{ item.description }}</p>
                    <div class="c-action" *ngIf="item.action_taken">
                      <strong>Acción inmediata tomada:</strong> {{ item.action_taken }}
                    </div>
                    <div class="sig-card">
                      <span class="sig-role">REPORTADO POR</span>
                      <strong>{{ item.created_by }}</strong>
                      <span class="sig-detail">
                        <ng-container *ngIf="item.created_by_dni">DNI: {{ item.created_by_dni }} • </ng-container>
                        <ng-container *ngIf="item.created_by_role">{{ item.created_by_role }} • </ng-container>
                        {{ item.report_date }} {{ formatTime(item.created_at) }}
                      </span>
                    </div>
                  </div>

                  <div
                    class="dossier-section"
                    [class.section-resolution]="(item.status || 'PENDIENTE') === 'RESUELTO'"
                    [class.section-pending]="(item.status || 'PENDIENTE') !== 'RESUELTO'"
                  >
                    <div class="section-title">2. ABSOLUCIÓN DEL PROBLEMA Y CIERRE OPERACIONAL</div>

                    <ng-container *ngIf="(item.status || 'PENDIENTE') === 'RESUELTO'; else pendingBlock">
                      <p class="c-desc">
                        {{ item.resolution_note || 'Evento atendido y absuelto conforme a procedimiento operativo.' }}
                      </p>
                      <div class="sig-card sig-card-res">
                        <span class="sig-role">ABSUELTO / CERRADO POR</span>
                        <strong>{{ item.resolved_by || 'Registrado' }}</strong>
                        <span class="sig-detail">
                          <ng-container *ngIf="item.resolved_by_dni">DNI: {{ item.resolved_by_dni }} • </ng-container>
                          <ng-container *ngIf="item.resolved_by_role">{{ item.resolved_by_role }} • </ng-container>
                          <ng-container *ngIf="item.resolved_at">{{ formatDateTime(item.resolved_at) }}</ng-container>
                        </span>
                      </div>
                    </ng-container>

                    <ng-template #pendingBlock>
                      <div class="pending-note">
                        Este evento aún se encuentra <strong>PENDIENTE</strong> de absolución y firma de cierre.
                      </div>
                    </ng-template>
                  </div>
                </div>

                <div class="dossier-photos" *ngIf="item.photo_url || item.resolution_photo_url">
                  <div class="section-title photos-title">3. EVIDENCIA FOTOGRÁFICA COMPARATIVA (ANTES / DESPUÉS)</div>
                  <div class="photos-grid">
                    <div class="p-box">
                      <div class="p-frame" *ngIf="item.photo_url; else noBeforePhoto">
                        <img [src]="item.photo_url" alt="Evidencia del reporte (Antes)" />
                      </div>
                      <ng-template #noBeforePhoto>
                        <div class="p-empty">Sin fotografía inicial adjunta</div>
                      </ng-template>
                      <span class="p-caption">Evidencia Inicial (Antes)</span>
                    </div>

                    <div class="p-box">
                      <div class="p-frame p-frame-after" *ngIf="item.resolution_photo_url; else noAfterPhoto">
                        <img [src]="item.resolution_photo_url" alt="Evidencia de absolución (Después)" />
                      </div>
                      <ng-template #noAfterPhoto>
                        <div class="p-empty">
                          {{ (item.status || 'PENDIENTE') === 'RESUELTO' ? 'Sin fotografía de cierre adjunta' : 'Pendiente de fotografía de cierre' }}
                        </div>
                      </ng-template>
                      <span class="p-caption p-caption-after">Evidencia de Absolución (Después)</span>
                    </div>
                  </div>
                </div>
              </article>
            </section>

            <ng-template #emptyDoc>
              <div class="doc-empty" data-pdf-block>No existen eventos seleccionados para exportar.</div>
            </ng-template>

            <footer class="doc-footer" data-pdf-block>
              <span>BASETRACK APP — Reporte Integral de Eventos y Problemas Absueltos</span>
              <span>Documento generado el {{ today }}</span>
            </footer>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .pdf-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.72);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9990;
      padding: 1rem;
    }

    .pdf-modal-shell {
      width: min(980px, 96vw);
      max-height: 92vh;
      background: #f1f5f9;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
    }

    .pdf-toolbar {
      background: #031795;
      color: #ffffff;
      padding: 0.8rem 1.1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }

    .pdf-toolbar strong { display: block; font-size: 0.95rem; }
    .pdf-toolbar span { font-size: 0.76rem; color: rgba(255, 255, 255, 0.8); }

    .toolbar-btns { display: flex; gap: 0.5rem; }

    .btn-export {
      border: none;
      background: #ffffff;
      color: #031795;
      font-weight: 800;
      font-size: 0.8rem;
      padding: 0.48rem 0.95rem;
      border-radius: 7px;
      cursor: pointer;
    }

    .btn-close-modal {
      border: 1px solid rgba(255, 255, 255, 0.35);
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
      font-weight: 600;
      font-size: 0.8rem;
      padding: 0.48rem 0.85rem;
      border-radius: 7px;
      cursor: pointer;
    }

    .pdf-scroll-area {
      overflow-y: auto;
      padding: 1.2rem;
    }

    .printable-doc {
      background: #ffffff;
      padding: 20px 24px;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      font-family: Arial, sans-serif;
    }

    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #031795;
      color: #ffffff;
      padding: 12px 16px;
      border-radius: 4px;
      margin-bottom: 12px;
      gap: 12px;
    }

    .brand-title { font-size: 16px; font-weight: 800; letter-spacing: 0.04em; }
    .brand-sub { font-size: 10px; opacity: 0.88; margin-top: 2px; }
    .doc-meta { font-size: 9.5px; text-align: right; line-height: 1.45; }

    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }

    .kpi-box {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 6px 10px;
      background: #f8fafc;
    }

    .kpi-box span { display: block; font-size: 8.5px; color: #475569; text-transform: uppercase; font-weight: 700; }
    .kpi-box strong { font-size: 15px; color: #0f172a; }
    .kpi-pend strong { color: #b45309; }
    .kpi-res strong { color: #15803d; }
    .kpi-crit strong { color: #dc2626; }

    .doc-list { display: flex; flex-direction: column; gap: 14px; }

    .event-dossier {
      border: 1px solid #cbd5e1;
      border-top: 4px solid #2563eb;
      border-radius: 6px;
      background: #ffffff;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .event-dossier[data-sev="BAJA"] { border-top-color: #16a34a; }
    .event-dossier[data-sev="MEDIA"] { border-top-color: #2563eb; }
    .event-dossier[data-sev="ALTA"] { border-top-color: #ea580c; }
    .event-dossier[data-sev="CRITICA"] { border-top-color: #dc2626; }

    .dossier-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding-bottom: 8px;
      border-bottom: 1px solid #e2e8f0;
    }

    .dossier-badges { display: flex; flex-wrap: wrap; gap: 5px; font-size: 8.5px; align-items: center; }

    .c-idx { background: #0f172a; color: #ffffff; padding: 2px 7px; border-radius: 3px; font-weight: 800; }
    .c-status { padding: 2px 7px; border-radius: 3px; font-weight: 800; }
    .c-status[data-status="PENDIENTE"] { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
    .c-status[data-status="RESUELTO"] { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .c-sev { padding: 2px 7px; border-radius: 3px; font-weight: 800; color: #fff; background: #2563eb; }
    .c-sev[data-sev="BAJA"] { background: #16a34a; }
    .c-sev[data-sev="ALTA"] { background: #ea580c; }
    .c-sev[data-sev="CRITICA"] { background: #dc2626; }
    .c-area { background: #eff6ff; color: #1d4ed8; padding: 2px 6px; border-radius: 3px; font-weight: 700; }
    .c-cat { background: #f1f5f9; color: #334155; padding: 2px 6px; border-radius: 3px; font-weight: 700; }
    .c-tag { border: 1px solid #94a3b8; color: #0f172a; padding: 1px 6px; border-radius: 3px; font-weight: 700; }
    .c-shift { background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 3px; font-weight: 700; }

    .dossier-sla {
      font-size: 8.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: #fef3c7;
      color: #b45309;
    }
    .dossier-sla.sla-res { background: #dcfce7; color: #15803d; }

    .dossier-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .dossier-section {
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 9px 11px;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .section-resolution {
      background: #f0fdf4;
      border-color: #86efac;
    }

    .section-pending {
      background: #fffbeb;
      border-color: #fde68a;
    }

    .section-title {
      font-size: 8.5px;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #031795;
      text-transform: uppercase;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 4px;
    }

    .section-resolution .section-title { color: #15803d; border-bottom-color: #bbf7d0; }
    .section-pending .section-title { color: #b45309; border-bottom-color: #fde68a; }

    .c-desc { margin: 0; font-size: 10px; line-height: 1.45; white-space: pre-wrap; color: #0f172a; }
    .c-action {
      font-size: 9px;
      color: #1e293b;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      padding: 5px 7px;
      border-radius: 4px;
    }

    .pending-note {
      font-size: 9.5px;
      color: #92400e;
      line-height: 1.4;
      padding: 8px 0;
    }

    .sig-card {
      margin-top: auto;
      padding-top: 6px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      flex-direction: column;
      gap: 1px;
      font-size: 8.5px;
      color: #334155;
    }

    .sig-card-res { border-top-color: #86efac; }
    .sig-role { font-size: 7.5px; font-weight: 800; color: #64748b; letter-spacing: 0.05em; }
    .sig-card strong { font-size: 9.5px; color: #0f172a; }
    .sig-detail { font-size: 8px; color: #475569; }

    .dossier-photos {
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 8px 10px;
      background: #ffffff;
    }

    .photos-title { margin-bottom: 8px; }

    .photos-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .p-box { display: flex; flex-direction: column; gap: 4px; }
    .p-frame {
      height: 175px;
      border: 1px solid #94a3b8;
      border-radius: 4px;
      background: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .p-frame-after { border-color: #22c55e; background: #f0fdf4; }
    .p-frame img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .p-empty {
      height: 175px;
      border: 1px dashed #cbd5e1;
      border-radius: 4px;
      background: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 8.5px;
      color: #64748b;
      text-align: center;
      padding: 8px;
    }
    .p-caption { font-size: 8px; font-weight: 800; color: #475569; text-align: center; text-transform: uppercase; }
    .p-caption-after { color: #15803d; }

    .doc-empty { text-align: center; padding: 20px; font-size: 10px; color: #64748b; }

    .doc-footer {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8px;
      color: #64748b;
    }
  `]
})
export class IncidentsReportPdfComponent {
  private pdfService = inject(PdfExportService);

  @Input() isOpen = false;
  @Input() incidents: OperationalFinding[] = [];
  @Input() filterSummary = '';
  @Output() close = new EventEmitter<void>();

  isExporting = false;

  get today(): string {
    return siteToday();
  }

  get pendingCount(): number {
    return this.incidents.filter((i) => (i.status || 'PENDIENTE') === 'PENDIENTE').length;
  }

  get resolvedCount(): number {
    return this.incidents.filter((i) => i.status === 'RESUELTO').length;
  }

  get criticalPendingCount(): number {
    return this.incidents.filter(
      (i) => (i.status || 'PENDIENTE') === 'PENDIENTE' && (i.severity === 'CRITICA' || i.severity === 'ALTA')
    ).length;
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  formatModule(mod: FindingModule): string {
    const map: Record<FindingModule, string> = {
      PUMPS: 'Bombas',
      CYCLONES: 'Ciclones',
      CYCLONES_1: 'Ciclones 1ra Est.',
      CYCLONES_2: 'Ciclones 2da Est.',
      TAILINGS: 'Reporte de Descarga',
      INCIDENTS: 'General / Planta'
    };
    return map[mod] || mod;
  }

  formatCategory(cat?: string): string {
    const map: Record<string, string> = {
      OPERACION: 'Operación',
      MECANICA: 'Mecánica',
      ELECTRICA: 'Eléctrica',
      INSTRUMENTACION: 'Instrumentación',
      SEGURIDAD: 'Seguridad / Ambiental'
    };
    return map[cat || 'OPERACION'] || 'Operación';
  }

  formatTime(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  }

  formatDateTime(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatElapsed(item: OperationalFinding): string {
    const start = new Date(item.created_at).getTime();
    if (Number.isNaN(start)) return '';
    const end =
      (item.status || 'PENDIENTE') === 'RESUELTO' && item.resolved_at
        ? new Date(item.resolved_at).getTime()
        : Date.now();
    const diffMin = Math.max(1, Math.round((end - start) / 60000));
    const prefix = (item.status || 'PENDIENTE') === 'RESUELTO' ? 'Absuelto en' : 'Abierto hace';
    if (diffMin < 60) return `${prefix} ${diffMin} min`;
    const hours = Math.round(diffMin / 60);
    if (hours < 24) return `${prefix} ${hours} h`;
    const days = Math.round(hours / 24);
    return `${prefix} ${days} d`;
  }

  async downloadPdf(): Promise<void> {
    if (this.isExporting || this.incidents.length === 0) return;
    this.isExporting = true;
    try {
      const filename =
        this.incidents.length === 1
          ? `Evento_Completo_${this.incidents[0].report_date}_${this.incidents[0].id}`
          : `Reporte_Eventos_Completo_${this.today}`;
      await this.pdfService.exportBlocksToPdf('printable-incidents-report', '[data-pdf-block]', filename, 4);
    } finally {
      this.isExporting = false;
    }
  }
}
