import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  FindingsService,
  FindingModule,
  FindingSeverity,
  FindingCategory,
  OperationalFinding
} from '../../core/services/findings.service';
import { PermissionsService } from '../../core/auth/permissions.service';
import { compressImageToJpeg } from '../../shared/utils/image-compress.util';
import { siteToday } from '../../shared/utils/site-date.util';
import { serverErrorMessage } from '../../shared/utils/http-error.util';
import { IncidentsReportPdfComponent } from '../reports/incidents-report-pdf.component';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-incidents',
  standalone: true,
  imports: [CommonModule, FormsModule, IncidentsReportPdfComponent],
  template: `
    <div class="incidents-page animate-fade-in">
      <!-- Top Page Header -->
      <header class="page-banner">
        <div>
          <div class="banner-eyebrow">GESTIÓN DE NOVEDADES &amp; SEGUIMIENTO OPERACIONAL</div>
          <h2>Reporte de Incidentes</h2>
          <p>Listado consolidado de incidentes y hallazgos generados en todas las áreas con seguimiento de resolución.</p>
        </div>

        <div class="banner-actions">
          <button type="button" class="btn-refresh" (click)="exportCsv()" [disabled]="filteredIncidents().length === 0">
            <span>Exportar Excel (CSV)</span>
          </button>

          <button type="button" class="btn-refresh" (click)="openSelectedPdf()" [disabled]="filteredIncidents().length === 0 && selectedCount() === 0">
            <span>{{ selectedCount() > 0 ? 'Exportar PDF (' + selectedCount() + ')' : 'Exportar PDF' }}</span>
          </button>

          <button type="button" class="btn-refresh" (click)="refresh()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16">
              <polyline points="23 4 23 10 17 10"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
            <span>Actualizar</span>
          </button>

          @if (permissions.canRecordData()) {
            <button type="button" class="btn-new-incident" (click)="showComposer.set(!showComposer())">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              <span>{{ showComposer() ? 'Cerrar Formulario' : 'Registrar Incidente' }}</span>
            </button>
          }
        </div>
      </header>

      <!-- KPI Summary Cards -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Total Reportados</span>
          <strong class="kpi-value">{{ totalCount() }}</strong>
        </div>
        <div class="kpi-card kpi-pending">
          <span class="kpi-label">Pendientes</span>
          <strong class="kpi-value">{{ pendingCount() }}</strong>
        </div>
        <div class="kpi-card kpi-resolved">
          <span class="kpi-label">Resueltos</span>
          <strong class="kpi-value">{{ resolvedCount() }}</strong>
        </div>
        <div class="kpi-card kpi-critical">
          <span class="kpi-label">Críticos / Altos Pendientes</span>
          <strong class="kpi-value">{{ criticalPendingCount() }}</strong>
        </div>
      </section>

      <!-- Optional Direct Incident Composer -->
      @if (showComposer() && permissions.canRecordData()) {
        <section class="composer-panel">
          <h3>Nuevo Reporte de Incidente</h3>
          <div class="composer-grid">
            <div>
              <label class="field-label">Área / Origen</label>
              <select class="form-control" [(ngModel)]="newModule">
                <option value="INCIDENTS">General / Planta</option>
                <option value="PUMPS">Reporte de Bombas</option>
                <option value="CYCLONES_1">Ciclones — 1ra Estación (CY1/2)</option>
                <option value="CYCLONES_2">Ciclones — 2da Estación (CY3/4)</option>
                <option value="TAILINGS">Reporte de Descarga</option>
              </select>
            </div>
            <div>
              <label class="field-label">Severidad</label>
              <select class="form-control" [(ngModel)]="newSeverity">
                <option value="BAJA">Baja</option>
                <option value="MEDIA">Media</option>
                <option value="ALTA">Alta</option>
                <option value="CRITICA">Crítica</option>
              </select>
            </div>
            <div>
              <label class="field-label">Categoría</label>
              <select class="form-control" [(ngModel)]="newCategory">
                <option value="OPERACION">Operación</option>
                <option value="MECANICA">Mecánica</option>
                <option value="ELECTRICA">Eléctrica</option>
                <option value="INSTRUMENTACION">Instrumentación</option>
                <option value="SEGURIDAD">Seguridad / Ambiental</option>
              </select>
            </div>
            <div>
              <label class="field-label">Equipo / Tag (Opcional)</label>
              <input type="text" class="form-control" [(ngModel)]="newEquipmentTag" placeholder="Ej: B-102, CY-03..." />
            </div>
          </div>

          <div class="composer-text-row">
            <div>
              <label class="field-label">Descripción del Incidente *</label>
              <textarea class="form-control" rows="2" [(ngModel)]="newDescription" placeholder="Describe qué ocurrió, ubicación y condición observada..."></textarea>
            </div>
            <div>
              <label class="field-label">Acción Inmediata (Opcional)</label>
              <textarea class="form-control" rows="2" [(ngModel)]="newActionTaken" placeholder="Acción tomada o recomendación inicial..."></textarea>
            </div>
          </div>

          <div class="composer-footer">
            <div class="photo-controls">
              <label class="btn-photo">
                <input type="file" accept="image/*" capture="environment" (change)="onPhotoSelected($event)" hidden />
                <span>{{ isCompressing() ? 'Procesando...' : (photoPreview() ? 'Cambiar Fotografía' : 'Adjuntar Fotografía (Opcional)') }}</span>
              </label>
              @if (photoPreview()) {
                <div class="photo-thumb">
                  <img [src]="photoPreview()" alt="Vista previa" (click)="lightboxImage.set(photoPreview())" />
                  <button type="button" (click)="photoPreview.set(null)">&times;</button>
                </div>
              }
            </div>
            <button
              type="button"
              class="btn-submit"
              (click)="createIncident()"
              [disabled]="isSubmitting() || isCompressing() || !newDescription.trim()"
            >
              {{ isSubmitting() ? 'Guardando...' : 'Guardar Incidente' }}
            </button>
          </div>
        </section>
      }

      <!-- Filters Toolbar -->
      <section class="filters-bar">
        <div class="filter-tabs" role="tablist" aria-label="Filtrar por estado">
          <button type="button" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">
            Todos ({{ totalCount() }})
          </button>
          <button type="button" [class.active]="statusFilter() === 'PENDIENTE'" (click)="statusFilter.set('PENDIENTE')">
            Pendientes ({{ pendingCount() }})
          </button>
          <button type="button" [class.active]="statusFilter() === 'RESUELTO'" (click)="statusFilter.set('RESUELTO')">
            Resueltos ({{ resolvedCount() }})
          </button>
        </div>

        <div class="filter-selects">
          <select class="form-control" [ngModel]="moduleFilter()" (ngModelChange)="moduleFilter.set($event)">
            <option value="ALL">Todas las Áreas</option>
            <option value="PUMPS">Reporte de Bombas</option>
            <option value="CYCLONES_1">Ciclones — 1ra Estación</option>
            <option value="CYCLONES_2">Ciclones — 2da Estación</option>
            <option value="TAILINGS">Reporte de Descarga</option>
            <option value="INCIDENTS">General / Planta</option>
          </select>

          <select class="form-control" [ngModel]="severityFilter()" (ngModelChange)="severityFilter.set($event)">
            <option value="ALL">Todas las Severidades</option>
            <option value="CRITICA">Crítica</option>
            <option value="ALTA">Alta</option>
            <option value="MEDIA">Media</option>
            <option value="BAJA">Baja</option>
          </select>

          <select class="form-control" [ngModel]="shiftFilter()" (ngModelChange)="shiftFilter.set($event)">
            <option value="ALL">Todas las Guardias</option>
            <option value="G1">Guardia G1</option>
            <option value="G2">Guardia G2</option>
            <option value="G3">Guardia G3</option>
            <option value="G4">Guardia G4</option>
          </select>

          <input
            type="date"
            class="form-control date-input"
            [ngModel]="dateFrom()"
            (ngModelChange)="dateFrom.set($event)"
            title="Desde fecha"
            aria-label="Desde fecha"
          />

          <input
            type="date"
            class="form-control date-input"
            [ngModel]="dateTo()"
            (ngModelChange)="dateTo.set($event)"
            title="Hasta fecha"
            aria-label="Hasta fecha"
          />

          <input
            type="search"
            class="form-control search-input"
            [ngModel]="searchText()"
            (ngModelChange)="searchText.set($event)"
            placeholder="Buscar descripción, tag o autor..."
          />

          @if (hasActiveFilters()) {
            <button type="button" class="btn-clear-filters" (click)="clearFilters()">Limpiar</button>
          }
        </div>
      </section>

      @if (errorMessage()) {
        <div class="error-banner">{{ errorMessage() }}</div>
      }

      <!-- Incidents List -->
      @if (filteredIncidents().length > 0) {
        <div class="selection-bar">
          <label class="selection-toggle">
            <input
              type="checkbox"
              [checked]="allVisibleSelected()"
              (change)="toggleSelectAllVisible()"
            />
            <span>Seleccionar todos visibles ({{ filteredIncidents().length }})</span>
          </label>

          <div class="selection-bar-actions">
            @if (selectedCount() > 0) {
              <span class="selection-count">{{ selectedCount() }} {{ selectedCount() === 1 ? 'evento seleccionado' : 'eventos seleccionados' }}</span>
              <button type="button" class="btn-selection-pdf" (click)="openSelectedPdf()">
                Ver Reporte + Absolución ({{ selectedCount() }})
              </button>
              <button type="button" class="btn-clear-selection" (click)="clearSelection()">Limpiar selección</button>
            } @else {
              <span class="selection-hint">Marca uno o varios eventos para verlos juntos en un solo PDF, o usa "Ver / PDF" en cada tarjeta.</span>
            }
          </div>
        </div>

        <div class="incidents-list">
          @for (item of filteredIncidents(); track item.id) {
            <article
              class="incident-card"
              [attr.data-sev]="item.severity || 'MEDIA'"
              [class.is-resolved]="(item.status || 'PENDIENTE') === 'RESUELTO'"
              [class.is-selected]="isSelected(item)"
            >
              <div class="incident-main">
                <div class="incident-badges">
                  <label class="event-select-check" title="Seleccionar evento para reporte PDF">
                    <input
                      type="checkbox"
                      [checked]="isSelected(item)"
                      (change)="toggleSelection(item)"
                    />
                  </label>
                  <span class="status-pill" [attr.data-status]="item.status || 'PENDIENTE'">
                    {{ (item.status || 'PENDIENTE') === 'RESUELTO' ? 'RESUELTO' : 'PENDIENTE' }}
                  </span>
                  <span class="sev-pill" [attr.data-sev]="item.severity || 'MEDIA'">{{ item.severity || 'MEDIA' }}</span>
                  <span class="area-pill">{{ formatModule(item.module) }}</span>
                  <span class="cat-pill">{{ formatCategory(item.category) }}</span>
                  @if (item.equipment_tag) {
                    <span class="tag-pill">Equipo: {{ item.equipment_tag }}</span>
                  }
                  @if (item.shift_code) {
                    <span class="shift-pill">{{ item.shift_code }}</span>
                  }
                  <span class="sla-pill" [class.sla-overdue]="isOverdue(item)" [class.sla-resolved]="item.status === 'RESUELTO'">
                    {{ formatElapsed(item) }}
                  </span>
                  <span class="meta-text">{{ item.created_by }} • {{ item.report_date }} {{ formatTime(item.created_at) }}</span>
                </div>

                <p class="incident-desc">{{ item.description }}</p>

                @if (item.action_taken) {
                  <div class="incident-action">
                    <strong>Acción inmediata:</strong> {{ item.action_taken }}
                  </div>
                }

                <!-- Doble Firma Digital: Reportado por & Resuelto por -->
                <div class="signatures-strip">
                  <div class="sig-box sig-reporter">
                    <span class="sig-label">FIRMA REPORTADO POR</span>
                    <strong class="sig-name">{{ item.created_by }}</strong>
                    <span class="sig-meta">
                      @if (item.created_by_dni) { DNI: {{ item.created_by_dni }} • }
                      @if (item.created_by_role) { {{ item.created_by_role }} • }
                      {{ item.report_date }} {{ formatTime(item.created_at) }}
                    </span>
                  </div>

                  @if ((item.status || 'PENDIENTE') === 'RESUELTO') {
                    <div class="sig-box sig-resolver">
                      <span class="sig-label">FIRMA RESUELTO POR</span>
                      <strong class="sig-name">{{ item.resolved_by || 'Registrado' }}</strong>
                      <span class="sig-meta">
                        @if (item.resolved_by_dni) { DNI: {{ item.resolved_by_dni }} • }
                        @if (item.resolved_by_role) { {{ item.resolved_by_role }} • }
                        @if (item.resolved_at) { {{ formatDateTime(item.resolved_at) }} }
                      </span>
                      @if (item.resolution_note) {
                        <span class="sig-note">Cierre: {{ item.resolution_note }}</span>
                      }
                    </div>
                  } @else {
                    <div class="sig-box sig-pending">
                      <span class="sig-label">FIRMA DE CIERRE</span>
                      <span class="sig-pending-text">Pendiente de resolución</span>
                    </div>
                  }
                </div>

                <!-- Inline Resolution Note & Closure Photo Prompt -->
                @if (resolvingId() === item.id) {
                  <div class="resolve-inline-box">
                    <input
                      type="text"
                      class="form-control"
                      [(ngModel)]="resolutionNoteInput"
                      placeholder="Nota de cierre / cómo se resolvió (opcional)..."
                    />
                    <label class="btn-photo-close">
                      <input type="file" accept="image/*" capture="environment" (change)="onResolutionPhotoSelected($event)" hidden />
                      <span>{{ isCompressingClosure() ? 'Procesando...' : (resolutionPhotoPreview() ? 'Cambiar Foto Cierre' : '+ Foto Cierre') }}</span>
                    </label>
                    @if (resolutionPhotoPreview()) {
                      <div class="photo-thumb">
                        <img [src]="resolutionPhotoPreview()" alt="Foto de cierre" (click)="lightboxImage.set(resolutionPhotoPreview())" />
                        <button type="button" (click)="resolutionPhotoPreview.set(null)">&times;</button>
                      </div>
                    }
                    <button type="button" class="btn-confirm-resolve" [disabled]="isCompressingClosure()" (click)="confirmResolve(item)">Confirmar Resuelto</button>
                    <button type="button" class="btn-cancel-resolve" (click)="cancelResolve()">Cancelar</button>
                  </div>
                }
              </div>

              <div class="incident-aside">
                @if (item.photo_url || item.resolution_photo_url) {
                  <div class="before-after-strip">
                    @if (item.photo_url) {
                      <button type="button" class="photo-frame" (click)="lightboxImage.set(item.photo_url || null)" title="Ampliar foto inicial (Antes)">
                        <img [src]="item.photo_url" alt="Evidencia inicial" />
                        <span class="photo-tag">Antes</span>
                      </button>
                    }
                    @if (item.resolution_photo_url) {
                      <button type="button" class="photo-frame photo-after" (click)="lightboxImage.set(item.resolution_photo_url || null)" title="Ampliar foto de cierre (Después)">
                        <img [src]="item.resolution_photo_url" alt="Evidencia de cierre" />
                        <span class="photo-tag tag-after">Después</span>
                      </button>
                    }
                  </div>
                }

                <div class="incident-actions">
                  <button type="button" class="btn-event-pdf" (click)="openSinglePdf(item)" title="Ver reporte completo y absolución en PDF">
                    Ver / PDF
                  </button>

                  @if (permissions.canRecordData()) {
                    @if ((item.status || 'PENDIENTE') === 'PENDIENTE') {
                      <button type="button" class="btn-resolve" (click)="startResolve(item)">
                        Marcar Resuelto
                      </button>
                    }
                  }

                  @if (permissions.canDeleteRecords()) {
                    <button type="button" class="btn-delete" (click)="deleteIncident(item)" title="Eliminar incidente">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                      </svg>
                    </button>
                  }
                </div>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="empty-state">
          <strong>No hay incidentes que coincidan con el filtro actual</strong>
          <p>Los hallazgos e incidentes reportados en Bombas, Ciclones y Descarga aparecerán automáticamente aquí.</p>
        </div>
      }

      @if (lightboxImage()) {
        <div class="lightbox-backdrop" (click)="lightboxImage.set(null)">
          <div class="lightbox-content" (click)="$event.stopPropagation()">
            <button type="button" class="lightbox-close" (click)="lightboxImage.set(null)">&times;</button>
            <img [src]="lightboxImage()" alt="Evidencia ampliada" />
          </div>
        </div>
      }

      <app-incidents-report-pdf
        [isOpen]="isPdfModalOpen()"
        [incidents]="pdfIncidents()"
        [filterSummary]="pdfScopeSummary()"
        (close)="closePdfModal()">
      </app-incidents-report-pdf>
    </div>
  `,
  styles: [`
    .incidents-page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .page-banner {
      background: var(--primary-purple, #031795);
      color: #ffffff;
      border-radius: 14px;
      padding: 1.2rem 1.4rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      box-shadow: 0 4px 14px rgba(3, 23, 149, 0.16);
    }

    .banner-eyebrow {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: rgba(255, 255, 255, 0.8);
    }

    .page-banner h2 {
      margin: 0.15rem 0 0.25rem;
      font-size: 1.35rem;
      font-weight: 800;
      color: #ffffff;
    }

    .page-banner p {
      margin: 0;
      font-size: 0.84rem;
      color: rgba(255, 255, 255, 0.86);
    }

    .banner-actions {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }

    .btn-refresh {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.55rem 0.9rem;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.35);
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }

    .btn-new-incident {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.58rem 1rem;
      border-radius: 9px;
      border: none;
      background: #ffffff;
      color: var(--primary-purple, #031795);
      font-size: 0.82rem;
      font-weight: 800;
      cursor: pointer;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0.85rem;
    }

    .kpi-card {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 12px;
      padding: 0.9rem 1.1rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .kpi-label {
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
    }

    .kpi-value {
      font-size: 1.55rem;
      font-weight: 800;
      color: var(--text-primary, #0f172a);
    }

    .kpi-pending .kpi-value { color: #d97706; }
    .kpi-resolved .kpi-value { color: #16a34a; }
    .kpi-critical .kpi-value { color: #dc2626; }

    .composer-panel {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #cbd5e1);
      border-radius: 12px;
      padding: 1.1rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }

    .composer-panel h3 {
      margin: 0;
      font-size: 1rem;
      color: var(--text-primary, #0f172a);
    }

    .composer-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 0.75rem;
    }

    .composer-text-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 0.75rem;
    }

    .field-label {
      display: block;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #475569;
      margin-bottom: 0.3rem;
    }

    .form-control {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 0.5rem 0.7rem;
      font-family: inherit;
      font-size: 0.85rem;
      background: var(--bg-card, #ffffff);
      color: var(--text-primary, #0f172a);
    }

    .composer-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .photo-controls {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }

    .btn-photo {
      padding: 0.48rem 0.85rem;
      border: 1px dashed #94a3b8;
      border-radius: 8px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
    }

    .photo-thumb {
      position: relative;
      width: 56px;
      height: 44px;
      border-radius: 6px;
      overflow: hidden;
      border: 1px solid #cbd5e1;
    }

    .photo-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      cursor: zoom-in;
    }

    .photo-thumb button {
      position: absolute;
      top: 1px;
      right: 1px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: none;
      background: rgba(15, 23, 42, 0.8);
      color: #fff;
      font-size: 11px;
      cursor: pointer;
    }

    .btn-submit {
      padding: 0.55rem 1.1rem;
      border-radius: 8px;
      border: none;
      background: var(--primary-purple, #031795);
      color: #ffffff;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
    }

    .btn-submit:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .filters-bar {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 12px;
      padding: 0.85rem 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.85rem;
      flex-wrap: wrap;
    }

    .filter-tabs {
      display: inline-flex;
      background: var(--bg-card-subtle, #f1f5f9);
      padding: 3px;
      border-radius: 8px;
      gap: 4px;
    }

    .filter-tabs button {
      border: none;
      background: transparent;
      padding: 0.42rem 0.75rem;
      border-radius: 6px;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--text-secondary, #475569);
      cursor: pointer;
    }

    .filter-tabs button.active {
      background: var(--primary-purple, #031795);
      color: #ffffff;
    }

    .filter-selects {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-wrap: wrap;
      flex: 1;
      justify-content: flex-end;
    }

    .filter-selects .form-control {
      width: auto;
      min-width: 160px;
    }

    .search-input {
      min-width: 200px;
    }

    .date-input {
      min-width: 138px !important;
    }

    .btn-clear-filters {
      padding: 0.46rem 0.75rem;
      border-radius: 7px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #475569;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
    }

    .sla-pill {
      padding: 0.12rem 0.48rem;
      border-radius: 999px;
      background: #f1f5f9;
      color: #475569;
      font-weight: 700;
      font-size: 0.68rem;
    }

    .sla-pill.sla-overdue {
      background: #fee2e2;
      color: #b91c1c;
    }

    .sla-pill.sla-resolved {
      background: #ecfdf5;
      color: #047857;
    }

    .btn-photo-close {
      padding: 0.44rem 0.7rem;
      border-radius: 7px;
      border: 1px dashed #94a3b8;
      background: #ffffff;
      color: #334155;
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
    }

    .before-after-strip {
      display: flex;
      gap: 0.4rem;
    }

    .photo-frame {
      position: relative;
      width: 96px;
      height: 74px;
      padding: 0;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #cbd5e1;
      cursor: zoom-in;
    }

    .photo-frame.photo-after {
      border-color: #86efac;
    }

    .photo-tag {
      position: absolute;
      bottom: 2px;
      left: 2px;
      background: rgba(15, 23, 42, 0.78);
      color: #ffffff;
      font-size: 0.62rem;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 4px;
    }

    .photo-tag.tag-after {
      background: #15803d;
    }

    .error-banner {
      padding: 0.65rem 0.9rem;
      border-radius: 8px;
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      font-size: 0.82rem;
    }

    .selection-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
      padding: 0.65rem 0.9rem;
      border-radius: 10px;
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #e2e8f0);
    }

    .selection-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--text-primary, #0f172a);
      cursor: pointer;
    }

    .selection-toggle input,
    .event-select-check input {
      width: 16px;
      height: 16px;
      accent-color: #031795;
      cursor: pointer;
    }

    .selection-bar-actions {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-wrap: wrap;
    }

    .selection-hint {
      font-size: 0.78rem;
      color: var(--text-secondary, #64748b);
    }

    .selection-count {
      font-size: 0.78rem;
      font-weight: 700;
      color: #031795;
      background: #eff6ff;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
    }

    .btn-selection-pdf {
      border: none;
      background: #031795;
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 700;
      padding: 0.42rem 0.8rem;
      border-radius: 7px;
      cursor: pointer;
    }

    .btn-clear-selection {
      border: 1px solid var(--border-color, #cbd5e1);
      background: transparent;
      color: var(--text-secondary, #475569);
      font-size: 0.76rem;
      font-weight: 600;
      padding: 0.38rem 0.7rem;
      border-radius: 7px;
      cursor: pointer;
    }

    .event-select-check {
      display: inline-flex;
      align-items: center;
      margin-right: 0.15rem;
      cursor: pointer;
    }

    .incidents-list {
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
    }

    .incident-card {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #e2e8f0);
      border-left: 5px solid #2563eb;
      border-radius: 12px;
      padding: 1rem 1.15rem;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
    }

    .incident-card[data-sev="BAJA"] { border-left-color: #16a34a; }
    .incident-card[data-sev="MEDIA"] { border-left-color: #2563eb; }
    .incident-card[data-sev="ALTA"] { border-left-color: #ea580c; }
    .incident-card[data-sev="CRITICA"] { border-left-color: #dc2626; }
    .incident-card.is-resolved { opacity: 0.92; background: var(--bg-card-subtle, #fafcff); }
    .incident-card.is-selected {
      border-color: #031795;
      box-shadow: 0 0 0 2px rgba(3, 23, 149, 0.14);
    }

    .incident-main {
      flex: 1;
      min-width: 0;
    }

    .incident-badges {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
      margin-bottom: 0.5rem;
      font-size: 0.72rem;
    }

    .status-pill {
      padding: 0.16rem 0.55rem;
      border-radius: 999px;
      font-weight: 800;
      font-size: 0.68rem;
    }

    .status-pill[data-status="PENDIENTE"] {
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fcd34d;
    }

    .status-pill[data-status="RESUELTO"] {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #86efac;
    }

    .sev-pill {
      padding: 0.14rem 0.5rem;
      border-radius: 999px;
      font-weight: 800;
      font-size: 0.68rem;
      color: #ffffff;
      background: #2563eb;
    }

    .sev-pill[data-sev="BAJA"] { background: #16a34a; }
    .sev-pill[data-sev="MEDIA"] { background: #2563eb; }
    .sev-pill[data-sev="ALTA"] { background: #ea580c; }
    .sev-pill[data-sev="CRITICA"] { background: #dc2626; }

    .area-pill {
      padding: 0.14rem 0.5rem;
      border-radius: 5px;
      background: #eff6ff;
      color: #1d4ed8;
      font-weight: 700;
    }

    .cat-pill {
      padding: 0.14rem 0.45rem;
      border-radius: 5px;
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
    }

    .tag-pill {
      padding: 0.14rem 0.45rem;
      border-radius: 5px;
      border: 1px solid #cbd5e1;
      font-weight: 700;
      color: #0f172a;
    }

    .shift-pill {
      padding: 0.12rem 0.4rem;
      border-radius: 4px;
      background: #e0f2fe;
      color: #0369a1;
      font-weight: 700;
    }

    .meta-text {
      color: #64748b;
    }

    .incident-desc {
      margin: 0;
      font-size: 0.9rem;
      line-height: 1.48;
      color: var(--text-primary, #0f172a);
      white-space: pre-wrap;
    }

    .incident-action {
      margin-top: 0.45rem;
      padding: 0.42rem 0.65rem;
      border-radius: 6px;
      background: var(--bg-card-subtle, #f8fafc);
      border: 1px solid var(--border-color, #e2e8f0);
      font-size: 0.8rem;
      color: var(--text-secondary, #334155);
    }

    .signatures-strip {
      margin-top: 0.65rem;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 0.55rem;
    }

    .sig-box {
      padding: 0.5rem 0.7rem;
      border-radius: 8px;
      border: 1px solid var(--border-color, #cbd5e1);
      background: var(--bg-card-subtle, #f8fafc);
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .sig-box.sig-resolver {
      background: #f0fdf4;
      border-color: #86efac;
    }

    .sig-box.sig-pending {
      border-style: dashed;
      background: #fffbeb;
      border-color: #fcd34d;
    }

    .sig-label {
      font-size: 0.64rem;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: #64748b;
    }

    .sig-resolver .sig-label { color: #15803d; }
    .sig-pending .sig-label { color: #b45309; }

    .sig-name {
      font-size: 0.82rem;
      color: var(--text-primary, #0f172a);
    }

    .sig-meta {
      font-size: 0.72rem;
      color: var(--text-secondary, #475569);
    }

    .sig-note {
      font-size: 0.75rem;
      color: #166534;
      margin-top: 0.1rem;
    }

    .sig-pending-text {
      font-size: 0.76rem;
      font-weight: 600;
      color: #b45309;
    }

    .resolve-inline-box {
      margin-top: 0.65rem;
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
      align-items: center;
    }

    .resolve-inline-box .form-control {
      flex: 1;
      min-width: 220px;
    }

    .btn-confirm-resolve {
      padding: 0.48rem 0.8rem;
      border-radius: 7px;
      border: none;
      background: #16a34a;
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
    }

    .btn-cancel-resolve {
      padding: 0.48rem 0.75rem;
      border-radius: 7px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #475569;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }

    .incident-aside {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 0.55rem;
      flex-shrink: 0;
    }

    .photo-frame {
      width: 108px;
      height: 78px;
      padding: 0;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #cbd5e1;
      cursor: zoom-in;
    }

    .photo-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .incident-actions {
      display: flex;
      align-items: center;
      gap: 0.45rem;
    }

    .btn-event-pdf {
      padding: 0.42rem 0.72rem;
      border-radius: 7px;
      border: 1px solid #031795;
      background: #eff6ff;
      color: #031795;
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
    }

    .btn-resolve {
      padding: 0.42rem 0.75rem;
      border-radius: 7px;
      border: none;
      background: #16a34a;
      color: #ffffff;
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
    }

    .btn-delete {
      border: 1px solid #fecaca;
      background: #fef2f2;
      color: #dc2626;
      border-radius: 7px;
      width: 30px;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .empty-state {
      text-align: center;
      padding: 2rem 1rem;
      border: 1px dashed var(--border-color, #cbd5e1);
      border-radius: 12px;
      background: var(--bg-card-subtle, #f8fafc);
      color: var(--text-muted, #64748b);
    }

    .empty-state strong {
      display: block;
      color: var(--text-primary, #334155);
      margin-bottom: 0.25rem;
    }

    .empty-state p {
      margin: 0;
      font-size: 0.82rem;
    }

    .lightbox-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.82);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
      padding: 1.5rem;
    }

    .lightbox-content {
      position: relative;
      max-width: 90vw;
      max-height: 85vh;
    }

    .lightbox-content img {
      max-width: 100%;
      max-height: 82vh;
      border-radius: 10px;
    }

    .lightbox-close {
      position: absolute;
      top: -12px;
      right: -12px;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: none;
      background: #ffffff;
      color: #0f172a;
      font-size: 20px;
      font-weight: 700;
      cursor: pointer;
    }
  `]
})
export class IncidentsComponent implements OnInit {
  private findingsService = inject(FindingsService);
  public permissions = inject(PermissionsService);
  private toast = inject(ToastService);

  showComposer = signal(false);
  isPdfModalOpen = signal(false);
  selectedIds = signal<Set<string>>(new Set());
  focusedPdfIncident = signal<OperationalFinding | null>(null);
  statusFilter = signal<'ALL' | 'PENDIENTE' | 'RESUELTO'>('ALL');
  moduleFilter = signal<string>('ALL');
  severityFilter = signal<string>('ALL');
  shiftFilter = signal<string>('ALL');
  dateFrom = signal<string>('');
  dateTo = signal<string>('');
  searchText = signal<string>('');
  errorMessage = signal<string | null>(null);
  lightboxImage = signal<string | null>(null);

  resolvingId = signal<number | string | null>(null);
  resolutionNoteInput = '';
  resolutionPhotoPreview = signal<string | null>(null);
  isCompressingClosure = signal(false);

  newModule: FindingModule = 'INCIDENTS';
  newSeverity: FindingSeverity = 'MEDIA';
  newCategory: FindingCategory = 'OPERACION';
  newEquipmentTag = '';
  newDescription = '';
  newActionTaken = '';
  photoPreview = signal<string | null>(null);
  isCompressing = signal(false);
  isSubmitting = signal(false);

  incidents = this.findingsService.allIncidents;

  totalCount = computed(() => this.incidents().length);
  pendingCount = computed(() => this.incidents().filter((i) => (i.status || 'PENDIENTE') === 'PENDIENTE').length);
  resolvedCount = computed(() => this.incidents().filter((i) => i.status === 'RESUELTO').length);
  criticalPendingCount = computed(() =>
    this.incidents().filter(
      (i) => (i.status || 'PENDIENTE') === 'PENDIENTE' && (i.severity === 'CRITICA' || i.severity === 'ALTA')
    ).length
  );

  hasActiveFilters = computed(() =>
    this.statusFilter() !== 'ALL' ||
    this.moduleFilter() !== 'ALL' ||
    this.severityFilter() !== 'ALL' ||
    this.shiftFilter() !== 'ALL' ||
    Boolean(this.dateFrom()) ||
    Boolean(this.dateTo()) ||
    Boolean(this.searchText().trim())
  );

  filteredIncidents = computed(() => {
    const status = this.statusFilter();
    const mod = this.moduleFilter();
    const sev = this.severityFilter();
    const shift = this.shiftFilter();
    const from = this.dateFrom();
    const to = this.dateTo();
    const q = this.searchText().trim().toLowerCase();

    return this.incidents().filter((item) => {
      const itemStatus = item.status || 'PENDIENTE';
      if (status !== 'ALL' && itemStatus !== status) return false;
      if (mod !== 'ALL' && item.module !== mod) return false;
      if (sev !== 'ALL' && (item.severity || 'MEDIA') !== sev) return false;
      if (shift !== 'ALL' && item.shift_code !== shift) return false;
      if (from && item.report_date < from) return false;
      if (to && item.report_date > to) return false;
      if (q) {
        const hay = `${item.description} ${item.equipment_tag || ''} ${item.created_by || ''} ${item.action_taken || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  clearFilters(): void {
    this.statusFilter.set('ALL');
    this.moduleFilter.set('ALL');
    this.severityFilter.set('ALL');
    this.shiftFilter.set('ALL');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.searchText.set('');
  }

  activeFilterSummary(): string {
    const parts: string[] = [];
    if (this.statusFilter() !== 'ALL') parts.push(`Estado: ${this.statusFilter()}`);
    if (this.moduleFilter() !== 'ALL') parts.push(`Área: ${this.formatModule(this.moduleFilter() as FindingModule)}`);
    if (this.severityFilter() !== 'ALL') parts.push(`Severidad: ${this.severityFilter()}`);
    if (this.shiftFilter() !== 'ALL') parts.push(`Guardia: ${this.shiftFilter()}`);
    if (this.dateFrom() || this.dateTo()) parts.push(`Fechas: ${this.dateFrom() || '...'} a ${this.dateTo() || '...'}`);
    return parts.length > 0 ? parts.join(' | ') : 'Todos los incidentes';
  }

  selectedCount = computed(() => this.selectedIds().size);

  allVisibleSelected = computed(() => {
    const visible = this.filteredIncidents();
    if (visible.length === 0) return false;
    const selected = this.selectedIds();
    return visible.every((item) => selected.has(String(item.id)));
  });

  pdfIncidents = computed<OperationalFinding[]>(() => {
    const single = this.focusedPdfIncident();
    if (single) return [single];
    const selected = this.selectedIds();
    if (selected.size > 0) {
      return this.incidents().filter((item) => selected.has(String(item.id)));
    }
    return this.filteredIncidents();
  });

  pdfScopeSummary = computed(() => {
    const single = this.focusedPdfIncident();
    if (single) {
      return `${this.formatModule(single.module)} • ${single.report_date}`;
    }
    if (this.selectedCount() > 0) {
      return `${this.selectedCount()} eventos seleccionados`;
    }
    return this.activeFilterSummary();
  });

  isSelected(item: OperationalFinding): boolean {
    return this.selectedIds().has(String(item.id));
  }

  toggleSelection(item: OperationalFinding): void {
    const id = String(item.id);
    const next = new Set(this.selectedIds());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.selectedIds.set(next);
  }

  toggleSelectAllVisible(): void {
    const visible = this.filteredIncidents();
    const next = new Set(this.selectedIds());
    if (this.allVisibleSelected()) {
      visible.forEach((item) => next.delete(String(item.id)));
    } else {
      visible.forEach((item) => next.add(String(item.id)));
    }
    this.selectedIds.set(next);
  }

  clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  openSinglePdf(item: OperationalFinding): void {
    this.focusedPdfIncident.set(item);
    this.isPdfModalOpen.set(true);
  }

  openSelectedPdf(): void {
    this.focusedPdfIncident.set(null);
    this.isPdfModalOpen.set(true);
  }

  closePdfModal(): void {
    this.isPdfModalOpen.set(false);
    this.focusedPdfIncident.set(null);
  }

  exportCsv(): void {
    const rows = this.filteredIncidents();
    if (rows.length === 0 || typeof window === 'undefined') return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Código', 'Estado', 'Severidad', 'Área', 'Categoría', 'Equipo/Tag', 'Guardia',
      'Fecha', 'Descripción', 'Acción Inmediata', 'Reportado Por', 'DNI Reportante',
      'Resuelto Por', 'DNI Resolutor', 'Fecha Cierre', 'Nota de Cierre'
    ];
    const lines = [
      headers.map(esc).join(','),
      ...rows.map((item, idx) =>
        [
          `INC-${String(idx + 1).padStart(2, '0')}`,
          item.status || 'PENDIENTE',
          item.severity || 'MEDIA',
          this.formatModule(item.module),
          this.formatCategory(item.category),
          item.equipment_tag || '',
          item.shift_code || '',
          item.report_date,
          item.description,
          item.action_taken || '',
          item.created_by,
          item.created_by_dni || '',
          item.resolved_by || '',
          item.resolved_by_dni || '',
          item.resolved_at || '',
          item.resolution_note || ''
        ].map(esc).join(',')
      )
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Reporte_Incidentes_${siteToday()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.show('Archivo CSV exportado correctamente.', 'info');
  }

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.findingsService.loadAllIncidents();
  }

  async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.errorMessage.set(null);
    this.isCompressing.set(true);
    try {
      this.photoPreview.set(await compressImageToJpeg(file));
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'No se pudo procesar la fotografía.');
    } finally {
      this.isCompressing.set(false);
      input.value = '';
    }
  }

  async createIncident(): Promise<void> {
    const clean = this.newDescription.trim();
    if (!clean || this.isSubmitting()) return;
    this.errorMessage.set(null);
    this.isSubmitting.set(true);
    try {
      await this.findingsService.addFinding({
        module: this.newModule,
        report_date: siteToday(),
        severity: this.newSeverity,
        category: this.newCategory,
        equipment_tag: this.newEquipmentTag.trim() || null,
        description: clean,
        action_taken: this.newActionTaken.trim() || null,
        photo_url: this.photoPreview()
      });
      this.newDescription = '';
      this.newActionTaken = '';
      this.newEquipmentTag = '';
      this.photoPreview.set(null);
      this.showComposer.set(false);
      this.toast.show('Incidente registrado correctamente.');
    } catch (err) {
      this.errorMessage.set(serverErrorMessage(err, 'No se pudo registrar el incidente.'));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  startResolve(item: OperationalFinding): void {
    this.resolvingId.set(item.id);
    this.resolutionNoteInput = '';
    this.resolutionPhotoPreview.set(null);
  }

  cancelResolve(): void {
    this.resolvingId.set(null);
    this.resolutionNoteInput = '';
    this.resolutionPhotoPreview.set(null);
  }

  async onResolutionPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.errorMessage.set(null);
    this.isCompressingClosure.set(true);
    try {
      this.resolutionPhotoPreview.set(await compressImageToJpeg(file));
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'No se pudo procesar la fotografía de cierre.');
    } finally {
      this.isCompressingClosure.set(false);
      input.value = '';
    }
  }

  async confirmResolve(item: OperationalFinding): Promise<void> {
    this.errorMessage.set(null);
    try {
      await this.findingsService.updateFindingStatus(
        item.id,
        'RESUELTO',
        this.resolutionNoteInput,
        this.resolutionPhotoPreview()
      );
      this.cancelResolve();
      this.toast.show('Incidente marcado como RESUELTO con tu firma.');
    } catch (err) {
      this.errorMessage.set(serverErrorMessage(err, 'No se pudo marcar como resuelto.'));
    }
  }

  isOverdue(item: OperationalFinding): boolean {
    if ((item.status || 'PENDIENTE') === 'RESUELTO') return false;
    const start = new Date(item.created_at).getTime();
    if (Number.isNaN(start)) return false;
    return Date.now() - start > 24 * 60 * 60 * 1000;
  }

  formatElapsed(item: OperationalFinding): string {
    const start = new Date(item.created_at).getTime();
    if (Number.isNaN(start)) return '';
    const end =
      (item.status || 'PENDIENTE') === 'RESUELTO' && item.resolved_at
        ? new Date(item.resolved_at).getTime()
        : Date.now();
    const diffMin = Math.max(1, Math.round((end - start) / 60000));
    const prefix = (item.status || 'PENDIENTE') === 'RESUELTO' ? 'Resuelto en' : 'Abierto hace';
    if (diffMin < 60) return `${prefix} ${diffMin} min`;
    const hours = Math.round(diffMin / 60);
    if (hours < 24) return `${prefix} ${hours} h`;
    const days = Math.round(hours / 24);
    return `${prefix} ${days} d`;
  }

  async deleteIncident(item: OperationalFinding): Promise<void> {
    this.errorMessage.set(null);
    try {
      await this.findingsService.deleteFinding(item.id, item.module, item.report_date);
    } catch (err) {
      this.errorMessage.set(serverErrorMessage(err, 'No se pudo eliminar el incidente.'));
    }
  }

  formatModule(mod: FindingModule): string {
    const map: Record<FindingModule, string> = {
      PUMPS: 'Reporte de Bombas',
      CYCLONES: 'Reporte de Ciclones',
      CYCLONES_1: 'Ciclones 1ra Estación',
      CYCLONES_2: 'Ciclones 2da Estación',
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
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
