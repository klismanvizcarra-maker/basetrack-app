import {
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  inject,
  signal
} from '@angular/core';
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
import { compressImageToJpeg } from '../utils/image-compress.util';
import { siteToday } from '../utils/site-date.util';
import { serverErrorMessage } from '../utils/http-error.util';

@Component({
  selector: 'app-operational-findings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="findings-shell" aria-label="Reporte de Hallazgos Operacionales">
      <!-- Industrial Top Header -->
      <header class="findings-banner">
        <div class="banner-left">
          <div class="banner-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div>
            <div class="banner-eyebrow">INSPECCIÓN DE CAMPO &amp; NOVEDADES</div>
            <h3>Reporte de Hallazgos — {{ moduleTitle }}</h3>
          </div>
        </div>

        <div class="severity-summary-strip">
          <span class="sum-pill sum-total">{{ findings().length }} Total</span>
          @if (countBySeverity('CRITICA') > 0) {
            <span class="sum-pill sum-critica">{{ countBySeverity('CRITICA') }} Crítica</span>
          }
          @if (countBySeverity('ALTA') > 0) {
            <span class="sum-pill sum-alta">{{ countBySeverity('ALTA') }} Alta</span>
          }
          @if (countBySeverity('MEDIA') > 0) {
            <span class="sum-pill sum-media">{{ countBySeverity('MEDIA') }} Media</span>
          }
          @if (countBySeverity('BAJA') > 0) {
            <span class="sum-pill sum-baja">{{ countBySeverity('BAJA') }} Baja</span>
          }
        </div>
      </header>

      <div class="findings-body">
        @if (permissions.canRecordData()) {
          <div class="composer-card">
            <!-- Technical Metadata Row -->
            <div class="composer-meta-grid">
              <div class="meta-field">
                <label class="field-label">Severidad</label>
                <div class="severity-segmented" role="group" aria-label="Severidad del hallazgo">
                  @for (sev of severities; track sev.value) {
                    <button
                      type="button"
                      class="sev-btn"
                      [class.active]="severity === sev.value"
                      [attr.data-sev]="sev.value"
                      (click)="severity = sev.value"
                      [disabled]="isSubmitting()"
                    >
                      {{ sev.label }}
                    </button>
                  }
                </div>
              </div>

              <div class="meta-field">
                <label class="field-label" [for]="'finding-cat-' + module">Categoría</label>
                <select
                  [id]="'finding-cat-' + module"
                  class="meta-input"
                  [(ngModel)]="category"
                  [disabled]="isSubmitting()"
                >
                  @for (cat of categories; track cat.value) {
                    <option [value]="cat.value">{{ cat.label }}</option>
                  }
                </select>
              </div>

              <div class="meta-field">
                <label class="field-label" [for]="'finding-tag-' + module">Equipo / Tag (Opcional)</label>
                <input
                  [id]="'finding-tag-' + module"
                  type="text"
                  class="meta-input"
                  [(ngModel)]="equipmentTag"
                  maxlength="80"
                  placeholder="Ej: B-102, CY-03, Torre 5..."
                  [disabled]="isSubmitting()"
                />
              </div>
            </div>

            <!-- Description & Immediate Action -->
            <div class="composer-text-grid">
              <div class="text-field">
                <label class="field-label" [for]="'finding-desc-' + module">Descripción del Hallazgo *</label>
                <textarea
                  [id]="'finding-desc-' + module"
                  class="finding-textarea"
                  rows="2"
                  [(ngModel)]="description"
                  placeholder="Describe la anomalía, fuga, vibración, desgaste o condición subestándar observada..."
                  [disabled]="isSubmitting()"
                ></textarea>
              </div>

              <div class="text-field">
                <label class="field-label" [for]="'finding-action-' + module">Acción Inmediata / Recomendación (Opcional)</label>
                <textarea
                  [id]="'finding-action-' + module"
                  class="finding-textarea"
                  rows="2"
                  [(ngModel)]="actionTaken"
                  placeholder="Ej: Se ajustó prensaestopas, se coordinó con mantenimiento, requiere inspección en parada..."
                  [disabled]="isSubmitting()"
                ></textarea>
              </div>
            </div>

            <!-- Photo Dropzone & Submit -->
            <div class="composer-footer">
              <div class="photo-zone">
                <label class="photo-drop-btn" [class.disabled]="isCompressing() || isSubmitting()">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    (change)="onPhotoSelected($event)"
                    [disabled]="isCompressing() || isSubmitting()"
                    hidden
                  />
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="17" height="17">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                    <circle cx="12" cy="13" r="4"/>
                  </svg>
                  <span>{{ isCompressing() ? 'Comprimiendo imagen...' : (photoPreview() ? 'Reemplazar Fotografía' : 'Tomar / Adjuntar Fotografía (Opcional)') }}</span>
                </label>

                @if (photoPreview()) {
                  <div class="photo-preview-card">
                    <img [src]="photoPreview()" alt="Vista previa del hallazgo" (click)="lightboxImage.set(photoPreview())" />
                    <button type="button" class="btn-remove-photo" (click)="clearPhoto()" title="Quitar fotografía">&times;</button>
                  </div>
                }
              </div>

              <button
                type="button"
                class="btn-add-finding"
                (click)="submitFinding()"
                [disabled]="isSubmitting() || isCompressing() || !description.trim()"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16">
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                <span>{{ isSubmitting() ? 'Registrando...' : 'Agregar Hallazgo al Reporte' }}</span>
              </button>
            </div>

            @if (errorMessage()) {
              <div class="finding-error">{{ errorMessage() }}</div>
            }
          </div>
        }

        @if (findings().length > 0) {
          <div class="findings-list">
            @for (item of findings(); track item.id; let i = $index) {
              <article class="finding-card" [attr.data-sev]="item.severity || 'MEDIA'">
                <div class="finding-card-main">
                  <div class="finding-card-top">
                    <span class="finding-code">H-{{ padIndex(findings().length - i) }}</span>
                    <span class="status-badge" [attr.data-status]="item.status || 'PENDIENTE'">
                      {{ (item.status || 'PENDIENTE') === 'RESUELTO' ? 'RESUELTO' : 'PENDIENTE' }}
                    </span>
                    <span class="sev-badge" [attr.data-sev]="item.severity || 'MEDIA'">{{ item.severity || 'MEDIA' }}</span>
                    <span class="cat-badge">{{ formatCategory(item.category) }}</span>
                    @if (item.equipment_tag) {
                      <span class="tag-badge">Equipo: {{ item.equipment_tag }}</span>
                    }
                    @if (item.shift_code) {
                      <span class="shift-badge">{{ item.shift_code }}</span>
                    }
                    <span class="meta-author">{{ item.created_by }}</span>
                    <span class="meta-time">{{ formatTimestamp(item.created_at) }}</span>
                  </div>

                  <p class="finding-desc">{{ item.description }}</p>

                  @if (item.action_taken) {
                    <div class="finding-action-box">
                      <strong>Acción / Recomendación:</strong> {{ item.action_taken }}
                    </div>
                  }
                </div>

                <div class="finding-card-aside">
                  @if (item.photo_url) {
                    <button
                      type="button"
                      class="finding-photo-frame"
                      (click)="lightboxImage.set(item.photo_url || null)"
                      title="Ampliar evidencia fotográfica"
                    >
                      <img [src]="item.photo_url" alt="Evidencia fotográfica de hallazgo" />
                      <span class="photo-zoom-pill">Ver foto</span>
                    </button>
                  }

                  @if (permissions.canDeleteRecords()) {
                    <button
                      type="button"
                      class="btn-delete-finding"
                      (click)="removeFinding(item)"
                      title="Eliminar hallazgo"
                      aria-label="Eliminar hallazgo"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                      </svg>
                    </button>
                  }
                </div>
              </article>
            }
          </div>
        } @else {
          <div class="findings-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="24" height="24">
              <path d="M9 11l3 3L22 4"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
            </svg>
            <div>
              <strong>Sin hallazgos registrados para esta fecha</strong>
              <p>Si detectas novedades en campo, regístralas arriba para adjuntarlas automáticamente al reporte PDF final.</p>
            </div>
          </div>
        }
      </div>

      @if (lightboxImage()) {
        <div class="lightbox-backdrop" (click)="lightboxImage.set(null)">
          <div class="lightbox-content" (click)="$event.stopPropagation()">
            <button type="button" class="lightbox-close" (click)="lightboxImage.set(null)">&times;</button>
            <img [src]="lightboxImage()" alt="Fotografía de hallazgo ampliada" />
          </div>
        </div>
      }
    </section>
  `,
  styles: [`
    .findings-shell {
      margin-top: 1.5rem;
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #cbd5e1);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
    }

    .findings-banner {
      background: var(--primary-purple, #031795);
      color: #ffffff;
      padding: 0.95rem 1.25rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .banner-left {
      display: flex;
      align-items: center;
      gap: 0.8rem;
    }

    .banner-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .banner-eyebrow {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: rgba(255, 255, 255, 0.8);
    }

    .banner-left h3 {
      margin: 0.1rem 0 0;
      font-size: 1rem;
      font-weight: 700;
      color: #ffffff;
    }

    .severity-summary-strip {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }

    .sum-pill {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
    }

    .sum-total { background: rgba(255, 255, 255, 0.14); color: #ffffff; }
    .sum-critica { background: #dc2626; color: #ffffff; border-color: #f87171; }
    .sum-alta { background: #ea580c; color: #ffffff; border-color: #fb923c; }
    .sum-media { background: #2563eb; color: #ffffff; border-color: #60a5fa; }
    .sum-baja { background: #16a34a; color: #ffffff; border-color: #4ade80; }

    .findings-body {
      padding: 1.15rem 1.25rem;
    }

    .composer-card {
      background: var(--bg-subtle, #f8fafc);
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 12px;
      padding: 1rem;
      margin-bottom: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }

    .composer-meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 0.8rem;
      align-items: end;
    }

    .composer-text-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 0.8rem;
    }

    .field-label {
      display: block;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-secondary, #475569);
      margin-bottom: 0.35rem;
    }

    .severity-segmented {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px;
      background: #e2e8f0;
      padding: 3px;
      border-radius: 8px;
    }

    .sev-btn {
      border: none;
      background: transparent;
      border-radius: 6px;
      padding: 0.42rem 0.35rem;
      font-size: 0.74rem;
      font-weight: 700;
      color: #475569;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .sev-btn.active[data-sev="BAJA"] { background: #16a34a; color: #ffffff; }
    .sev-btn.active[data-sev="MEDIA"] { background: #2563eb; color: #ffffff; }
    .sev-btn.active[data-sev="ALTA"] { background: #ea580c; color: #ffffff; }
    .sev-btn.active[data-sev="CRITICA"] { background: #dc2626; color: #ffffff; }

    .meta-input,
    .finding-textarea {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 0.52rem 0.7rem;
      font-family: inherit;
      font-size: 0.85rem;
      color: var(--text-primary, #0f172a);
      background: var(--bg-card, #ffffff);
    }

    .finding-textarea {
      resize: vertical;
      min-height: 62px;
    }

    .meta-input:focus,
    .finding-textarea:focus {
      outline: none;
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
    }

    .composer-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.85rem;
      flex-wrap: wrap;
      padding-top: 0.25rem;
      border-top: 1px dashed #cbd5e1;
    }

    .photo-zone {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .photo-drop-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.55rem 0.95rem;
      border-radius: 9px;
      border: 1.5px dashed #94a3b8;
      background: var(--bg-card, #ffffff);
      color: #1e293b;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .photo-drop-btn:hover:not(.disabled) {
      border-color: #2563eb;
      color: #1d4ed8;
      background: #eff6ff;
    }

    .photo-drop-btn.disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .photo-preview-card {
      position: relative;
      width: 68px;
      height: 50px;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #94a3b8;
    }

    .photo-preview-card img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      cursor: zoom-in;
    }

    .btn-remove-photo {
      position: absolute;
      top: 2px;
      right: 2px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: none;
      background: rgba(15, 23, 42, 0.82);
      color: #fff;
      font-size: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .btn-add-finding {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.62rem 1.15rem;
      border-radius: 9px;
      border: none;
      background: var(--primary-purple, #031795);
      color: #ffffff;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 2px 6px rgba(3, 23, 149, 0.22);
    }

    .btn-add-finding:hover:not(:disabled) {
      filter: brightness(1.08);
    }

    .btn-add-finding:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .finding-error {
      padding: 0.5rem 0.75rem;
      border-radius: 7px;
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      font-size: 0.8rem;
    }

    .findings-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .finding-card {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      padding: 0.9rem 1rem;
      border-radius: 10px;
      border: 1px solid var(--border-color, #e2e8f0);
      border-left: 5px solid #2563eb;
      background: var(--bg-card, #ffffff);
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.03);
    }

    .finding-card[data-sev="BAJA"] { border-left-color: #16a34a; }
    .finding-card[data-sev="MEDIA"] { border-left-color: #2563eb; }
    .finding-card[data-sev="ALTA"] { border-left-color: #ea580c; }
    .finding-card[data-sev="CRITICA"] { border-left-color: #dc2626; }

    .finding-card-main {
      flex: 1;
      min-width: 0;
    }

    .finding-card-top {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: wrap;
      margin-bottom: 0.45rem;
      font-size: 0.73rem;
    }

    .finding-code {
      font-weight: 800;
      color: #0f172a;
      background: #f1f5f9;
      padding: 0.12rem 0.45rem;
      border-radius: 5px;
    }

    .sev-badge {
      padding: 0.14rem 0.5rem;
      border-radius: 999px;
      font-weight: 800;
      font-size: 0.68rem;
      letter-spacing: 0.03em;
      color: #ffffff;
      background: #2563eb;
    }

    .sev-badge[data-sev="BAJA"] { background: #16a34a; }
    .sev-badge[data-sev="MEDIA"] { background: #2563eb; }
    .sev-badge[data-sev="ALTA"] { background: #ea580c; }
    .sev-badge[data-sev="CRITICA"] { background: #dc2626; }

    .status-badge {
      padding: 0.14rem 0.5rem;
      border-radius: 999px;
      font-weight: 800;
      font-size: 0.66rem;
      letter-spacing: 0.03em;
    }

    .status-badge[data-status="PENDIENTE"] {
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fcd34d;
    }

    .status-badge[data-status="RESUELTO"] {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #86efac;
    }

    .cat-badge {
      padding: 0.14rem 0.48rem;
      border-radius: 5px;
      background: #eef2ff;
      color: #3730a3;
      font-weight: 700;
      font-size: 0.7rem;
    }

    .tag-badge {
      padding: 0.14rem 0.48rem;
      border-radius: 5px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      font-weight: 700;
      font-size: 0.7rem;
    }

    .shift-badge {
      padding: 0.12rem 0.42rem;
      border-radius: 4px;
      background: #e0f2fe;
      color: #0369a1;
      font-weight: 700;
    }

    .meta-author {
      font-weight: 600;
      color: #334155;
    }

    .meta-time {
      color: #64748b;
    }

    .finding-desc {
      margin: 0;
      font-size: 0.88rem;
      line-height: 1.48;
      color: var(--text-primary, #0f172a);
      white-space: pre-wrap;
      word-break: break-word;
    }

    .finding-action-box {
      margin-top: 0.5rem;
      padding: 0.45rem 0.65rem;
      border-radius: 7px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #14532d;
      font-size: 0.8rem;
      line-height: 1.4;
    }

    .finding-card-aside {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      flex-shrink: 0;
    }

    .finding-photo-frame {
      position: relative;
      width: 96px;
      height: 74px;
      padding: 0;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
      cursor: zoom-in;
      background: #f8fafc;
    }

    .finding-photo-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .photo-zoom-pill {
      position: absolute;
      bottom: 3px;
      right: 3px;
      background: rgba(15, 23, 42, 0.78);
      color: #ffffff;
      font-size: 0.62rem;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 4px;
    }

    .btn-delete-finding {
      border: 1px solid #fecaca;
      background: #fef2f2;
      color: #dc2626;
      border-radius: 7px;
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .btn-delete-finding:hover {
      background: #fee2e2;
    }

    .findings-empty {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      padding: 1rem 1.1rem;
      border: 1px dashed var(--border-color, #cbd5e1);
      border-radius: 10px;
      color: var(--text-muted, #64748b);
      background: var(--bg-card-subtle, #f8fafc);
    }

    .findings-empty strong {
      display: block;
      font-size: 0.86rem;
      color: var(--text-primary, #334155);
    }

    .findings-empty p {
      margin: 0.15rem 0 0;
      font-size: 0.78rem;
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
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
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
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    }
  `]
})
export class OperationalFindingsComponent implements OnInit, OnChanges {
  @Input({ required: true }) module!: FindingModule;
  @Input() reportDate?: string;
  @Input() shiftCode?: string;
  @Input() moduleTitle = 'Operación';

  private findingsService = inject(FindingsService);
  public permissions = inject(PermissionsService);

  readonly severities: Array<{ value: FindingSeverity; label: string }> = [
    { value: 'BAJA', label: 'Baja' },
    { value: 'MEDIA', label: 'Media' },
    { value: 'ALTA', label: 'Alta' },
    { value: 'CRITICA', label: 'Crítica' }
  ];

  readonly categories: Array<{ value: FindingCategory; label: string }> = [
    { value: 'OPERACION', label: 'Operación' },
    { value: 'MECANICA', label: 'Mecánica' },
    { value: 'ELECTRICA', label: 'Eléctrica' },
    { value: 'INSTRUMENTACION', label: 'Instrumentación' },
    { value: 'SEGURIDAD', label: 'Seguridad / Ambiental' }
  ];

  severity: FindingSeverity = 'MEDIA';
  category: FindingCategory = 'OPERACION';
  equipmentTag = '';
  description = '';
  actionTaken = '';
  photoPreview = signal<string | null>(null);
  isCompressing = signal(false);
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);
  lightboxImage = signal<string | null>(null);

  findings = (): OperationalFinding[] => this.findingsService.getFindings(this.module);

  ngOnInit(): void {
    this.findingsService.loadFindings(this.module, this.reportDate || siteToday());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['module'] || changes['reportDate']) && this.module) {
      this.findingsService.loadFindings(this.module, this.reportDate || siteToday());
    }
  }

  countBySeverity(sev: FindingSeverity): number {
    return this.findings().filter((f) => (f.severity || 'MEDIA') === sev).length;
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

  async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.errorMessage.set(null);
    this.isCompressing.set(true);
    try {
      const compressed = await compressImageToJpeg(file);
      this.photoPreview.set(compressed);
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'No se pudo procesar la fotografía.');
    } finally {
      this.isCompressing.set(false);
      input.value = '';
    }
  }

  clearPhoto(): void {
    this.photoPreview.set(null);
  }

  async submitFinding(): Promise<void> {
    const clean = this.description.trim();
    if (!clean || this.isSubmitting()) return;

    this.errorMessage.set(null);
    this.isSubmitting.set(true);
    try {
      await this.findingsService.addFinding({
        module: this.module,
        report_date: this.reportDate || siteToday(),
        shift_code: this.shiftCode,
        severity: this.severity,
        category: this.category,
        equipment_tag: this.equipmentTag.trim() || null,
        description: clean,
        action_taken: this.actionTaken.trim() || null,
        photo_url: this.photoPreview()
      });
      this.description = '';
      this.actionTaken = '';
      this.equipmentTag = '';
      this.severity = 'MEDIA';
      this.photoPreview.set(null);
    } catch (err) {
      this.errorMessage.set(serverErrorMessage(err, 'No se pudo guardar el hallazgo.'));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async removeFinding(item: OperationalFinding): Promise<void> {
    this.errorMessage.set(null);
    try {
      await this.findingsService.deleteFinding(item.id, this.module, this.reportDate || siteToday());
    } catch (err) {
      this.errorMessage.set(serverErrorMessage(err, 'No se pudo eliminar el hallazgo.'));
    }
  }

  formatTimestamp(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  }
}
