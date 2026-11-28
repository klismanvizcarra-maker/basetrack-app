import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FindingSeverity, OperationalFinding } from '../../core/services/findings.service';

@Component({
  selector: 'app-pdf-findings-section',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="doc-section" *ngIf="findings && findings.length > 0">
      <div class="section-heading">
        <span>ANEXO DE INSPECCIÓN — REPORTE DE HALLAZGOS OPERACIONALES</span>
        <span class="heading-count">{{ findings.length }} {{ findings.length === 1 ? 'REGISTRO' : 'REGISTROS' }}</span>
      </div>

      <!-- Executive Severity Summary Strip -->
      <div class="pdf-summary-strip">
        <span class="sum-chip"><strong>Total:</strong> {{ findings.length }}</span>
        <span class="sum-chip sum-crit" *ngIf="countBy('CRITICA') > 0">Crítica: {{ countBy('CRITICA') }}</span>
        <span class="sum-chip sum-alta" *ngIf="countBy('ALTA') > 0">Alta: {{ countBy('ALTA') }}</span>
        <span class="sum-chip sum-media" *ngIf="countBy('MEDIA') > 0">Media: {{ countBy('MEDIA') }}</span>
        <span class="sum-chip sum-baja" *ngIf="countBy('BAJA') > 0">Baja: {{ countBy('BAJA') }}</span>
      </div>

      <div class="pdf-findings-list">
        <div
          class="pdf-finding-card"
          *ngFor="let item of findings; let i = index"
          [attr.data-sev]="item.severity || 'MEDIA'"
        >
          <div class="pdf-finding-body">
            <div class="pdf-finding-meta">
              <span class="pdf-f-idx">H-{{ padIndex(i + 1) }}</span>
              <span class="pdf-f-sev" [attr.data-sev]="item.severity || 'MEDIA'">{{ item.severity || 'MEDIA' }}</span>
              <span class="pdf-f-cat">{{ formatCategory(item.category) }}</span>
              <span class="pdf-f-tag" *ngIf="item.equipment_tag">{{ item.equipment_tag }}</span>
              <span class="pdf-f-shift" *ngIf="item.shift_code">{{ item.shift_code }}</span>
              <span class="pdf-f-author">{{ item.created_by }}</span>
              <span class="pdf-f-date">{{ item.report_date }}</span>
            </div>

            <p class="pdf-finding-desc">{{ item.description }}</p>

            <div class="pdf-finding-action" *ngIf="item.action_taken">
              <strong>Acción inmediata / recomendación:</strong> {{ item.action_taken }}
            </div>

            <div class="pdf-sig-row">
              <span><strong>Reportado por:</strong> {{ item.created_by }}<ng-container *ngIf="item.created_by_dni"> (DNI {{ item.created_by_dni }})</ng-container></span>
              <span *ngIf="item.status === 'RESUELTO'"><strong>Resuelto por:</strong> {{ item.resolved_by || 'Registrado' }}<ng-container *ngIf="item.resolved_by_dni"> (DNI {{ item.resolved_by_dni }})</ng-container></span>
              <span *ngIf="item.status !== 'RESUELTO'" class="pdf-sig-pending">Estado: PENDIENTE</span>
            </div>
          </div>

          <div class="pdf-finding-photo-box" *ngIf="item.photo_url">
            <div class="pdf-finding-photo">
              <img [src]="item.photo_url" alt="Evidencia de hallazgo" />
            </div>
            <span class="photo-caption">Evidencia H-{{ padIndex(i + 1) }}</span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .doc-section {
      margin-top: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .section-heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #031795;
      color: #ffffff;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.06em;
      padding: 5px 9px;
      border-radius: 3px 3px 0 0;
      text-transform: uppercase;
    }

    .heading-count {
      background: rgba(255, 255, 255, 0.16);
      padding: 1px 6px;
      border-radius: 3px;
      font-size: 8px;
    }

    .pdf-summary-strip {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      padding: 5px 9px;
      background: #f1f5f9;
      border-left: 1px solid #cbd5e1;
      border-right: 1px solid #cbd5e1;
      border-bottom: 1px solid #cbd5e1;
      font-size: 8px;
    }

    .sum-chip {
      padding: 1px 6px;
      border-radius: 3px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      font-weight: 700;
    }

    .sum-crit { background: #fee2e2; border-color: #fca5a5; color: #b91c1c; }
    .sum-alta { background: #ffedd5; border-color: #fdba74; color: #c2410c; }
    .sum-media { background: #dbeafe; border-color: #93c5fd; color: #1d4ed8; }
    .sum-baja { background: #dcfce7; border-color: #86efac; color: #15803d; }

    .pdf-findings-list {
      border: 1px solid #cbd5e1;
      border-top: none;
      border-radius: 0 0 3px 3px;
      padding: 7px 9px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      background: #ffffff;
    }

    .pdf-finding-card {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 9px;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #2563eb;
      border-radius: 4px;
      background: #f8fafc;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .pdf-finding-card[data-sev="BAJA"] { border-left-color: #16a34a; }
    .pdf-finding-card[data-sev="MEDIA"] { border-left-color: #2563eb; }
    .pdf-finding-card[data-sev="ALTA"] { border-left-color: #ea580c; }
    .pdf-finding-card[data-sev="CRITICA"] { border-left-color: #dc2626; }

    .pdf-finding-body {
      flex: 1;
      min-width: 0;
    }

    .pdf-finding-meta {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-wrap: wrap;
      font-size: 8px;
      color: #475569;
      margin-bottom: 4px;
    }

    .pdf-f-idx {
      font-weight: 800;
      color: #0f172a;
      background: #e2e8f0;
      padding: 1px 4px;
      border-radius: 2px;
    }

    .pdf-f-sev {
      color: #ffffff;
      background: #2563eb;
      padding: 1px 5px;
      border-radius: 2px;
      font-weight: 800;
      font-size: 7.5px;
    }

    .pdf-f-sev[data-sev="BAJA"] { background: #16a34a; }
    .pdf-f-sev[data-sev="MEDIA"] { background: #2563eb; }
    .pdf-f-sev[data-sev="ALTA"] { background: #ea580c; }
    .pdf-f-sev[data-sev="CRITICA"] { background: #dc2626; }

    .pdf-f-cat {
      background: #eef2ff;
      color: #3730a3;
      padding: 1px 4px;
      border-radius: 2px;
      font-weight: 700;
    }

    .pdf-f-tag {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      padding: 0 4px;
      border-radius: 2px;
      font-weight: 700;
    }

    .pdf-f-shift {
      background: #e0f2fe;
      color: #0369a1;
      padding: 1px 4px;
      border-radius: 2px;
      font-weight: 700;
    }

    .pdf-f-author {
      font-weight: 700;
      color: #0f172a;
    }

    .pdf-finding-desc {
      margin: 0;
      font-size: 9.5px;
      line-height: 1.4;
      color: #0f172a;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .pdf-finding-action {
      margin-top: 4px;
      padding: 3px 6px;
      border-radius: 3px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #14532d;
      font-size: 8.5px;
      line-height: 1.3;
    }

    .pdf-sig-row {
      margin-top: 4px;
      padding-top: 3px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 7.8px;
      color: #334155;
    }

    .pdf-sig-pending {
      color: #b45309;
      font-weight: 700;
    }

    .pdf-finding-photo-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }

    .pdf-finding-photo {
      width: 148px;
      height: 102px;
      border: 1px solid #94a3b8;
      border-radius: 3px;
      overflow: hidden;
      background: #ffffff;
    }

    .pdf-finding-photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .photo-caption {
      font-size: 7.5px;
      font-weight: 700;
      color: #475569;
    }
  `]
})
export class PdfFindingsSectionComponent {
  @Input() findings: OperationalFinding[] = [];

  countBy(sev: FindingSeverity): number {
    return (this.findings || []).filter((f) => (f.severity || 'MEDIA') === sev).length;
  }

  padIndex(num: number): string {
    return String(Math.max(1, num)).padStart(2, '0');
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
}
