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
            <strong>Vista Previa — Reporte Oficial de Incidentes</strong>
            <span>{{ incidents.length }} {{ incidents.length === 1 ? 'registro' : 'registros' }} listos para exportar</span>
          </div>
          <div class="toolbar-btns">
            <button type="button" class="btn-export" (click)="downloadPdf()">Descargar PDF</button>
            <button type="button" class="btn-close-modal" (click)="close.emit()">Cerrar</button>
          </div>
        </div>

        <div class="pdf-scroll-area">
          <div id="printable-incidents-report" class="printable-doc">
            <header class="doc-header">
              <div class="brand-block">
                <div class="brand-title">BASETRACK APP</div>
                <div class="brand-sub">REPORTE OFICIAL DE INCIDENTES Y TRAZABILIDAD OPERACIONAL</div>
              </div>
              <div class="doc-meta">
                <div><strong>Fecha Emisión:</strong> {{ today }}</div>
                <div><strong>Filtro Aplicado:</strong> {{ filterSummary || 'Todos los registros' }}</div>
              </div>
            </header>

            <section class="kpi-strip">
              <div class="kpi-box"><span>Total</span><strong>{{ incidents.length }}</strong></div>
              <div class="kpi-box kpi-pend"><span>Pendientes</span><strong>{{ pendingCount }}</strong></div>
              <div class="kpi-box kpi-res"><span>Resueltos</span><strong>{{ resolvedCount }}</strong></div>
              <div class="kpi-box kpi-crit"><span>Críticos/Altos Pend.</span><strong>{{ criticalPendingCount }}</strong></div>
            </section>

            <section class="doc-list" *ngIf="incidents.length > 0; else emptyDoc">
              <article
                class="doc-card"
                *ngFor="let item of incidents; let i = index"
                [attr.data-sev]="item.severity || 'MEDIA'"
              >
                <div class="doc-card-main">
                  <div class="doc-card-badges">
                    <span class="c-idx">INC-{{ pad(i + 1) }}</span>
                    <span class="c-status" [attr.data-status]="item.status || 'PENDIENTE'">{{ item.status || 'PENDIENTE' }}</span>
                    <span class="c-sev" [attr.data-sev]="item.severity || 'MEDIA'">{{ item.severity || 'MEDIA' }}</span>
                    <span class="c-area">{{ formatModule(item.module) }}</span>
                    <span class="c-tag" *ngIf="item.equipment_tag">{{ item.equipment_tag }}</span>
                    <span class="c-shift" *ngIf="item.shift_code">{{ item.shift_code }}</span>
                  </div>

                  <p class="c-desc">{{ item.description }}</p>

                  <div class="c-action" *ngIf="item.action_taken">
                    <strong>Acción inmediata:</strong> {{ item.action_taken }}
                  </div>

                  <div class="c-sigs">
                    <div>
                      <strong>Reportado por:</strong> {{ item.created_by }}
                      <span *ngIf="item.created_by_dni"> (DNI {{ item.created_by_dni }})</span>
                      • {{ item.report_date }}
                    </div>
                    <div *ngIf="(item.status || 'PENDIENTE') === 'RESUELTO'">
                      <strong>Resuelto por:</strong> {{ item.resolved_by || 'Registrado' }}
                      <span *ngIf="item.resolved_by_dni"> (DNI {{ item.resolved_by_dni }})</span>
                      <span *ngIf="item.resolution_note"> — {{ item.resolution_note }}</span>
                    </div>
                  </div>
                </div>

                <div class="doc-card-photos" *ngIf="item.photo_url || item.resolution_photo_url">
                  <div class="p-box" *ngIf="item.photo_url">
                    <img [src]="item.photo_url" alt="Foto Antes" />
                    <span>Antes</span>
                  </div>
                  <div class="p-box" *ngIf="item.resolution_photo_url">
                    <img [src]="item.resolution_photo_url" alt="Foto Después" />
                    <span>Después</span>
                  </div>
                </div>
              </article>
            </section>

            <ng-template #emptyDoc>
              <div class="doc-empty">No existen incidentes para los filtros seleccionados.</div>
            </ng-template>

            <footer class="doc-footer">
              <span>BASETRACK APP — Reporte de Incidentes &amp; Seguridad Operacional</span>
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

    .doc-list { display: flex; flex-direction: column; gap: 8px; }

    .doc-card {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #2563eb;
      border-radius: 4px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .doc-card[data-sev="BAJA"] { border-left-color: #16a34a; }
    .doc-card[data-sev="MEDIA"] { border-left-color: #2563eb; }
    .doc-card[data-sev="ALTA"] { border-left-color: #ea580c; }
    .doc-card[data-sev="CRITICA"] { border-left-color: #dc2626; }

    .doc-card-main { flex: 1; min-width: 0; }
    .doc-card-badges { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 4px; font-size: 8px; }

    .c-idx { background: #e2e8f0; color: #0f172a; padding: 1px 5px; border-radius: 2px; font-weight: 800; }
    .c-status { padding: 1px 5px; border-radius: 2px; font-weight: 800; }
    .c-status[data-status="PENDIENTE"] { background: #fef3c7; color: #b45309; }
    .c-status[data-status="RESUELTO"] { background: #dcfce7; color: #15803d; }
    .c-sev { padding: 1px 5px; border-radius: 2px; font-weight: 800; color: #fff; background: #2563eb; }
    .c-sev[data-sev="BAJA"] { background: #16a34a; }
    .c-sev[data-sev="ALTA"] { background: #ea580c; }
    .c-sev[data-sev="CRITICA"] { background: #dc2626; }
    .c-area { background: #eff6ff; color: #1d4ed8; padding: 1px 5px; border-radius: 2px; font-weight: 700; }
    .c-tag { border: 1px solid #cbd5e1; padding: 0 4px; border-radius: 2px; font-weight: 700; }
    .c-shift { background: #e0f2fe; color: #0369a1; padding: 1px 4px; border-radius: 2px; font-weight: 700; }

    .c-desc { margin: 0; font-size: 9.5px; line-height: 1.4; white-space: pre-wrap; }
    .c-action { margin-top: 4px; font-size: 8.5px; color: #334155; background: #f8fafc; padding: 3px 6px; border-radius: 2px; }

    .c-sigs {
      margin-top: 5px;
      padding-top: 4px;
      border-top: 1px dashed #cbd5e1;
      font-size: 8px;
      color: #334155;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .doc-card-photos { display: flex; gap: 6px; flex-shrink: 0; }
    .p-box { display: flex; flex-direction: column; align-items: center; gap: 2px; }
    .p-box img { width: 108px; height: 78px; object-fit: cover; border: 1px solid #94a3b8; border-radius: 3px; }
    .p-box span { font-size: 7.5px; font-weight: 700; color: #475569; }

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

  downloadPdf(): void {
    this.pdfService.exportToPdf('printable-incidents-report', `Reporte_Incidentes_${this.today}`);
  }
}
