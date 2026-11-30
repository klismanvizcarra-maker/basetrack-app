import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';
import {
  EppWarehouseService,
  EppItem,
  EppCategory,
  EppMovementType
} from '../../core/services/epp-warehouse.service';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { PdfExportService } from '../../core/services/pdf-export.service';
import { BarcodeScannerComponent } from '../../shared/components/barcode-scanner/barcode-scanner.component';
import { siteToday } from '../../shared/utils/site-date.util';
import { getCurrentActiveShift } from '../../shared/utils/roster.util';

type ActiveTab = 'withdraw' | 'catalog' | 'kardex';

@Component({
  selector: 'app-epp-warehouse',
  standalone: true,
  imports: [CommonModule, FormsModule, BarcodeScannerComponent],
  template: `
    <div class="epp-page">
      <!-- Cabecera -->
      <header class="epp-header">
        <div>
          <h1>Almacén de EPP</h1>
          <p class="epp-subtitle">
            Escanea el código de barras con tu cámara para retirar EPPs automáticamente a tu nombre.
          </p>
        </div>
        <div class="epp-user-pill">
          <span class="pill-label">Sesión activa:</span>
          <strong>{{ currentUser()?.fullName || currentUser()?.username }}</strong>
          <span class="pill-role">{{ currentUser()?.role }}</span>
        </div>
      </header>

      <!-- KPIs rápidos -->
      <section class="epp-kpis">
        <div class="kpi-card">
          <span class="kpi-label">EPPs Activos</span>
          <strong class="kpi-value">{{ activeItemsCount() }}</strong>
        </div>
        <div class="kpi-card kpi-warn">
          <span class="kpi-label">Stock Bajo</span>
          <strong class="kpi-value">{{ eppService.lowStockCount() }}</strong>
        </div>
        <div class="kpi-card kpi-danger">
          <span class="kpi-label">Agotados</span>
          <strong class="kpi-value">{{ eppService.outOfStockCount() }}</strong>
        </div>
        <div class="kpi-card kpi-info">
          <span class="kpi-label">Movimientos Hoy</span>
          <strong class="kpi-value">{{ todayMovementsCount() }}</strong>
        </div>
      </section>

      <!-- Navegación por pestañas -->
      <nav class="epp-tabs">
        <button
          type="button"
          class="tab-btn"
          [class.active]="activeTab() === 'withdraw'"
          (click)="activeTab.set('withdraw')"
        >
          <svg class="btn-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 7V5a2 2 0 0 1 2-2h2"></path>
            <path d="M17 3h2a2 2 0 0 1 2 2v2"></path>
            <path d="M21 17v2a2 2 0 0 1-2 2h-2"></path>
            <path d="M7 21H5a2 2 0 0 1-2-2v-2"></path>
            <line x1="7" y1="12" x2="17" y2="12"></line>
          </svg>
          <span>Retirar EPP</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          [class.active]="activeTab() === 'catalog'"
          (click)="activeTab.set('catalog')"
        >
          <svg class="btn-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
            <line x1="12" y1="22.08" x2="12" y2="12"></line>
          </svg>
          <span>Stock e Ingresos</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          [class.active]="activeTab() === 'kardex'"
          (click)="loadKardexTab()"
        >
          <svg class="btn-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
          </svg>
          <span>Kardex / Historial</span>
        </button>
      </nav>

      <!-- TAB 1: RETIRO AUTOSERVICIO -->
      @if (activeTab() === 'withdraw') {
        <section class="withdraw-section">
          <div class="scan-launcher-card">
            @if (!showWithdrawScanner()) {
              <div class="launcher-idle">
                <button type="button" class="btn-scan-primary" (click)="openWithdrawScanner()">
                  <svg class="btn-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                    <circle cx="12" cy="13" r="4"></circle>
                  </svg>
                  <span>Escanear Código de Barras con Cámara</span>
                </button>
                <span class="or-divider">o busca manualmente por código / nombre</span>
                <div class="quick-lookup-row">
                  <input
                    type="text"
                    class="form-input"
                    [(ngModel)]="quickBarcodeInput"
                    (keydown.enter)="lookupByBarcode(quickBarcodeInput)"
                    placeholder="Código de barras o interno (ej. EPP-0001)..."
                  />
                  <button
                    type="button"
                    class="btn-secondary"
                    (click)="lookupByBarcode(quickBarcodeInput)"
                    [disabled]="!quickBarcodeInput.trim()"
                  >
                    Buscar
                  </button>
                </div>
              </div>
            } @else {
              <app-barcode-scanner
                title="Escanear EPP para Retiro"
                (scanned)="onWithdrawBarcodeScanned($event)"
                (closed)="showWithdrawScanner.set(false)"
              />
            }
          </div>

          @if (scanError()) {
            <div class="alert-banner alert-error">
              <span>{{ scanError() }}</span>
              <button type="button" class="btn-link" (click)="scanError.set(null)">Cerrar</button>
            </div>
          }

          @if (selectedItem(); as item) {
            <div class="selected-epp-card">
              <div class="selected-epp-top">
                <div>
                  <span class="epp-badge">{{ item.category }}</span>
                  @if (item.size) {
                    <span class="epp-badge badge-size">Talla {{ item.size }}</span>
                  }
                  <h2>{{ item.name }}</h2>
                  <p class="epp-meta">
                    Código: <strong>{{ item.barcode }}</strong>
                    @if (item.location) {
                      · Ubicación: <strong>{{ item.location }}</strong>
                    }
                  </p>
                </div>
                <div class="stock-pill" [class.empty]="item.stock_current === 0" [class.low]="item.stock_current > 0 && item.stock_current <= item.stock_min">
                  <span>Disponible</span>
                  <strong>{{ item.stock_current }} {{ item.unit }}</strong>
                </div>
              </div>

              @if (item.stock_current === 0) {
                <div class="alert-banner alert-error">
                  <span><strong>Stock agotado:</strong> No quedan unidades disponibles para retirar. Avisa al supervisor para reposición.</span>
                </div>
              } @else {
                <div class="withdraw-controls">
                  <div class="qty-group">
                    <label>Cantidad a retirar (máx. {{ maxSelectableQty() }}):</label>
                    <div class="qty-stepper">
                      <button type="button" class="btn-step" (click)="stepQty(-1)" [disabled]="withdrawQty() <= 1">−</button>
                      <input
                        type="number"
                        class="qty-input"
                        [ngModel]="withdrawQty()"
                        (ngModelChange)="setWithdrawQty($event)"
                        [min]="1"
                        [max]="maxSelectableQty()"
                      />
                      <button
                        type="button"
                        class="btn-step"
                        (click)="stepQty(1)"
                        [disabled]="withdrawQty() >= maxSelectableQty()"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div class="reason-group">
                    <label>Motivo (opcional):</label>
                    <input
                      type="text"
                      class="form-input"
                      [(ngModel)]="withdrawReason"
                      placeholder="Ej. Cambio por desgaste, inicio de guardia..."
                    />
                  </div>
                </div>

                <div class="withdraw-footer">
                  <div class="auto-assignee">
                    Se registrará salida automática a nombre de:
                    <strong>{{ currentUser()?.fullName || currentUser()?.username }}</strong>
                  </div>
                  <div class="footer-actions">
                    <button type="button" class="btn-secondary" (click)="clearSelectedItem()">Cancelar</button>
                    <button
                      type="button"
                      class="btn-confirm-withdraw"
                      (click)="confirmWithdraw()"
                      [disabled]="submitting()"
                    >
                      <svg class="btn-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                      <span>{{ submitting() ? 'Registrando...' : 'Confirmar Retiro' }}</span>
                    </button>
                  </div>
                </div>
              }
            </div>
          }
        </section>
      }

      <!-- TAB 2: STOCK E INGRESOS -->
      @if (activeTab() === 'catalog') {
        <section class="catalog-section">
          <div class="toolbar-row">
            <input
              type="text"
              class="form-input search-box"
              [(ngModel)]="catalogSearch"
              placeholder="Buscar por nombre, código o ubicación..."
            />
            <select class="form-select" [(ngModel)]="catalogCategory">
              <option value="">Todas las categorías</option>
              @for (cat of categories; track cat) {
                <option [value]="cat">{{ cat }}</option>
              }
            </select>
            <label class="checkbox-filter">
              <input type="checkbox" [(ngModel)]="onlyLowStock" />
              <span>Solo stock bajo / agotado</span>
            </label>
            @if (isSupervisorOrAdmin()) {
              <button type="button" class="btn-secondary" (click)="showRestockScanner.set(!showRestockScanner())">
                <svg class="btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                  <circle cx="12" cy="13" r="4"></circle>
                </svg>
                <span>Escanear Ingreso</span>
              </button>
              <button type="button" class="btn-primary" (click)="openNewItemModal()">
                + Nuevo EPP
              </button>
            }
          </div>

          @if (showRestockScanner() && isSupervisorOrAdmin()) {
            <div style="margin-bottom: 14px;">
              <app-barcode-scanner
                title="Escanear EPP para Ingreso / Reposición"
                (scanned)="onRestockBarcodeScanned($event)"
                (closed)="showRestockScanner.set(false)"
              />
            </div>
          }

          <div class="table-wrap">
            <table class="epp-table">
              <thead>
                <tr>
                  <th>Código / Barras</th>
                  <th>EPP</th>
                  <th>Categoría</th>
                  <th>Ubicación</th>
                  <th class="num">Stock</th>
                  <th class="num">Mín.</th>
                  <th>Estado</th>
                  @if (isSupervisorOrAdmin()) {
                    <th>Acciones</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (item of filteredItems(); track item.id) {
                  <tr>
                    <td class="mono">{{ item.barcode }}</td>
                    <td>
                      <strong>{{ item.name }}</strong>
                      @if (item.size) {
                        <small class="sub-tag">Talla {{ item.size }}</small>
                      }
                    </td>
                    <td>{{ item.category }}</td>
                    <td>{{ item.location || '—' }}</td>
                    <td class="num"><strong>{{ item.stock_current }}</strong> {{ item.unit }}</td>
                    <td class="num">{{ item.stock_min }}</td>
                    <td>
                      @if (item.stock_current === 0) {
                        <span class="status-pill status-out">AGOTADO</span>
                      } @else if (item.stock_current <= item.stock_min) {
                        <span class="status-pill status-low">STOCK BAJO</span>
                      } @else {
                        <span class="status-pill status-ok">OK</span>
                      }
                    </td>
                    @if (isSupervisorOrAdmin()) {
                      <td class="actions-cell">
                        <button type="button" class="btn-xs btn-in" (click)="openRestockModal(item)" title="Registrar ingreso">
                          + Ingreso
                        </button>
                        <button type="button" class="btn-xs" (click)="openAdjustModal(item)" title="Ajustar inventario físico">
                          Ajustar
                        </button>
                        <button type="button" class="btn-xs" (click)="printLabel(item)" title="Imprimir etiqueta">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                            <line x1="7" y1="7" x2="7.01" y2="7"></line>
                          </svg>
                        </button>
                      </td>
                    }
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="isSupervisorOrAdmin() ? 8 : 7" class="empty-cell">
                      No hay EPPs registrados con los filtros actuales.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <!-- TAB 3: KARDEX / HISTORIAL -->
      @if (activeTab() === 'kardex') {
        <section class="kardex-section">
          <div class="toolbar-row">
            <select class="form-select" [(ngModel)]="kardexType" (ngModelChange)="loadKardexTab()">
              <option value="">Todos los movimientos</option>
              <option value="OUT">Salidas (Retiros)</option>
              <option value="IN">Ingresos (Reposición)</option>
              <option value="ADJUST">Ajustes</option>
            </select>
            <input
              type="date"
              class="form-input"
              [(ngModel)]="kardexDate"
              (ngModelChange)="loadKardexTab()"
            />
            <button type="button" class="btn-secondary" (click)="kardexDate = ''; kardexType = ''; loadKardexTab()">
              Limpiar
            </button>
            <button type="button" class="btn-secondary" (click)="exportKardexPdf()" [disabled]="exportingPdf()">
              <svg class="btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
              </svg>
              <span>{{ exportingPdf() ? 'Generando PDF...' : 'PDF Oficial (D.S. 024)' }}</span>
            </button>
            <button type="button" class="btn-primary" (click)="exportKardexExcel()" [disabled]="eppService.movements().length === 0">
              <svg class="btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>Exportar Excel</span>
            </button>
          </div>

          <div class="table-wrap">
            <table class="epp-table">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Tipo</th>
                  <th>EPP</th>
                  <th class="num">Cant.</th>
                  <th class="num">Stock</th>
                  <th>Trabajador / Responsable</th>
                  <th>Guardia</th>
                  <th>Guía / Motivo</th>
                </tr>
              </thead>
              <tbody>
                @for (mov of eppService.movements(); track mov.id) {
                  <tr>
                    <td class="mono">{{ mov.created_at | slice:0:16 }}</td>
                    <td>
                      @if (mov.type === 'OUT') {
                        <span class="status-pill status-out">SALIDA</span>
                      } @else if (mov.type === 'IN') {
                        <span class="status-pill status-ok">INGRESO</span>
                      } @else {
                        <span class="status-pill status-low">AJUSTE</span>
                      }
                    </td>
                    <td>
                      <strong>{{ mov.item_name }}</strong>
                      <small class="sub-tag mono">{{ mov.item_barcode }}</small>
                    </td>
                    <td class="num">
                      <strong>{{ mov.type === 'OUT' ? '-' : (mov.quantity > 0 ? '+' : '') }}{{ mov.quantity }}</strong>
                    </td>
                    <td class="num mono">{{ mov.stock_before }} → {{ mov.stock_after }}</td>
                    <td>
                      {{ mov.user_name }}
                      @if (mov.user_dni) {
                        <small class="sub-tag">DNI {{ mov.user_dni }}</small>
                      }
                    </td>
                    <td>{{ mov.user_guardia || '—' }}</td>
                    <td>{{ mov.document_ref ? ('Guía: ' + mov.document_ref + ' · ') : '' }}{{ mov.reason || '—' }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="empty-cell">No hay movimientos registrados.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }

      <!-- MODAL: NUEVO EPP -->
      @if (showNewItemModal()) {
        <div class="modal-backdrop" (click)="showNewItemModal.set(false)">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <h3>Registrar Nuevo EPP en Catálogo</h3>
            <div class="modal-grid">
              <label>
                Nombre del EPP *
                <input type="text" class="form-input" [(ngModel)]="newItem.name" placeholder="Ej. Respirador 3M 7502" />
              </label>
              <label>
                Código de Barras (vacío = autogenerar)
                <div class="input-with-scan">
                  <input type="text" class="form-input" [(ngModel)]="newItem.barcode" placeholder="Escanea o deja vacío" />
                  <button type="button" class="btn-secondary" (click)="showNewItemScanner.set(!showNewItemScanner())" title="Escanear con cámara">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                      <circle cx="12" cy="13" r="4"></circle>
                    </svg>
                  </button>
                </div>
              </label>
              @if (showNewItemScanner()) {
                <div style="grid-column: 1 / -1;">
                  <app-barcode-scanner
                    title="Escanear Código de Fábrica del EPP"
                    (scanned)="newItem.barcode = $event; showNewItemScanner.set(false)"
                    (closed)="showNewItemScanner.set(false)"
                  />
                </div>
              }
              <label>
                Categoría
                <select class="form-select" [(ngModel)]="newItem.category">
                  @for (cat of categories; track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </label>
              <label>
                Talla / Medida
                <input type="text" class="form-input" [(ngModel)]="newItem.size" placeholder="M, L, 42, Estándar" />
              </label>
              <label>
                Unidad
                <input type="text" class="form-input" [(ngModel)]="newItem.unit" placeholder="UNIDAD, PAR, CAJA" />
              </label>
              <label>
                Ubicación / Anaquel
                <input type="text" class="form-input" [(ngModel)]="newItem.location" placeholder="Estante A-2" />
              </label>
              <label>
                Stock Inicial
                <input type="number" class="form-input" [(ngModel)]="newItem.stock_current" min="0" />
              </label>
              <label>
                Stock Mínimo (Alerta)
                <input type="number" class="form-input" [(ngModel)]="newItem.stock_min" min="0" />
              </label>
              <label>
                Máx. por Retiro
                <input type="number" class="form-input" [(ngModel)]="newItem.max_per_withdrawal" min="1" />
              </label>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" (click)="showNewItemModal.set(false)">Cancelar</button>
              <button type="button" class="btn-primary" (click)="submitNewItem()" [disabled]="submitting()">
                Guardar EPP
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL: INGRESO / RESTOCK -->
      @if (restockTarget(); as target) {
        <div class="modal-backdrop" (click)="restockTarget.set(null)">
          <div class="modal-card modal-sm" (click)="$event.stopPropagation()">
            <h3>Registrar Ingreso — {{ target.name }}</h3>
            <p class="modal-sub">Stock actual: <strong>{{ target.stock_current }} {{ target.unit }}</strong></p>
            <div class="modal-stack">
              <label>
                Cantidad que ingresa *
                <input type="number" class="form-input" [(ngModel)]="restockQty" min="1" />
              </label>
              <label>
                N° Guía / Orden de Compra (opcional)
                <input type="text" class="form-input" [(ngModel)]="restockDocRef" placeholder="Ej. GR-00124" />
              </label>
              <label>
                Observación
                <input type="text" class="form-input" [(ngModel)]="restockReason" placeholder="Reposición mensual" />
              </label>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" (click)="restockTarget.set(null)">Cancelar</button>
              <button type="button" class="btn-primary" (click)="submitRestock()" [disabled]="submitting() || restockQty < 1">
                Confirmar Ingreso
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL: AJUSTE INVENTARIO -->
      @if (adjustTarget(); as target) {
        <div class="modal-backdrop" (click)="adjustTarget.set(null)">
          <div class="modal-card modal-sm" (click)="$event.stopPropagation()">
            <h3>Ajuste de Inventario — {{ target.name }}</h3>
            <p class="modal-sub">Stock en sistema: <strong>{{ target.stock_current }} {{ target.unit }}</strong></p>
            <div class="modal-stack">
              <label>
                Nuevo stock físico contado *
                <input type="number" class="form-input" [(ngModel)]="adjustNewStock" min="0" />
              </label>
              <label>
                Motivo del ajuste *
                <input type="text" class="form-input" [(ngModel)]="adjustReason" placeholder="Ej. Conteo físico mensual / merma" />
              </label>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" (click)="adjustTarget.set(null)">Cancelar</button>
              <button
                type="button"
                class="btn-primary"
                (click)="submitAdjust()"
                [disabled]="submitting() || adjustReason.trim().length < 3"
              >
                Aplicar Ajuste
              </button>
            </div>
          </div>
        </div>
      }

      <!-- PLANTILLA OCULTA A4 PARA REPORTE PDF OFICIAL D.S. 024-2016-EM -->
      <div class="pdf-offscreen" aria-hidden="true">
        <div id="eppOfficialPdfSheet" class="pdf-sheet">
          <div class="pdf-doc-header">
            <div>
              <div class="pdf-org">BASETRACK APP · PRESA DE RELAVES</div>
              <h2 class="pdf-title">CONTROL DE ALMACÉN DE EPP Y KARDEX DE ENTREGAS</h2>
              <div class="pdf-norm">Conforme al D.S. 024-2016-EM (Art. 81–84 — Equipos de Protección Personal)</div>
            </div>
            <div class="pdf-meta-box">
              <div><strong>Fecha Emisión:</strong> {{ pdfReportDate() }}</div>
              <div><strong>Guardia Activa:</strong> {{ pdfActiveGuard() }}</div>
              <div><strong>Emitido por:</strong> {{ currentUser()?.fullName || currentUser()?.username }}</div>
            </div>
          </div>

          <div class="pdf-kpi-strip">
            <div class="pdf-kpi"><span>EPPs Activos</span><strong>{{ activeItemsCount() }}</strong></div>
            <div class="pdf-kpi"><span>Stock Bajo</span><strong>{{ eppService.lowStockCount() }}</strong></div>
            <div class="pdf-kpi"><span>Agotados</span><strong>{{ eppService.outOfStockCount() }}</strong></div>
            <div class="pdf-kpi"><span>Movimientos Reportados</span><strong>{{ eppService.movements().length }}</strong></div>
          </div>

          <h3 class="pdf-section-title">1. INVENTARIO CON STOCK CRÍTICO / REPOSICIÓN REQUERIDA</h3>
          <table class="pdf-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Equipo de Protección Personal</th>
                <th>Categoría</th>
                <th>Ubicación</th>
                <th>Stock Actual</th>
                <th>Mínimo</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              @for (item of criticalStockItems(); track item.id) {
                <tr>
                  <td>{{ item.barcode }}</td>
                  <td>{{ item.name }}{{ item.size ? ' (Talla ' + item.size + ')' : '' }}</td>
                  <td>{{ item.category }}</td>
                  <td>{{ item.location || '—' }}</td>
                  <td>{{ item.stock_current }} {{ item.unit }}</td>
                  <td>{{ item.stock_min }}</td>
                  <td>{{ item.stock_current === 0 ? 'AGOTADO' : 'STOCK BAJO' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="7">Sin ítems en stock crítico o agotado.</td></tr>
              }
            </tbody>
          </table>

          <h3 class="pdf-section-title">2. KARDEX DE INGRESOS, SALIDAS Y AJUSTES DE EPP</h3>
          <table class="pdf-table">
            <thead>
              <tr>
                <th>Fecha / Hora</th>
                <th>Tipo</th>
                <th>EPP (Código)</th>
                <th>Cant.</th>
                <th>Stock</th>
                <th>Trabajador / DNI</th>
                <th>Guardia</th>
                <th>Guía / Motivo</th>
              </tr>
            </thead>
            <tbody>
              @for (mov of eppService.movements(); track mov.id) {
                <tr>
                  <td>{{ mov.created_at | slice:0:16 }}</td>
                  <td>{{ mov.type === 'OUT' ? 'SALIDA' : mov.type === 'IN' ? 'INGRESO' : 'AJUSTE' }}</td>
                  <td>{{ mov.item_name }} ({{ mov.item_barcode }})</td>
                  <td>{{ mov.type === 'OUT' ? '-' : '+' }}{{ mov.quantity }}</td>
                  <td>{{ mov.stock_before }} → {{ mov.stock_after }}</td>
                  <td>{{ mov.user_name }}{{ mov.user_dni ? ' · DNI ' + mov.user_dni : '' }}</td>
                  <td>{{ mov.user_guardia || '—' }}</td>
                  <td>{{ mov.document_ref ? ('Guía: ' + mov.document_ref + ' · ') : '' }}{{ mov.reason || '—' }}</td>
                </tr>
              } @empty {
                <tr><td colspan="8">Sin movimientos en el periodo seleccionado.</td></tr>
              }
            </tbody>
          </table>

          <div class="pdf-signatures">
            <div class="pdf-sig-box">
              <div class="pdf-sig-line"></div>
              <strong>{{ currentUser()?.fullName || currentUser()?.username }}</strong>
              <span>Responsable de Emisión / Supervisor de Guardia</span>
            </div>
            <div class="pdf-sig-box">
              <div class="pdf-sig-line"></div>
              <strong>V°B° Seguridad y Salud Ocupacional (SSO)</strong>
              <span>Auditoría D.S. 024-2016-EM</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .epp-page {
      padding: 20px 20px 88px;
      max-width: 1280px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 18px;
      color: var(--text-primary, #0f172a);
    }
    .epp-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 12px;
    }
    .epp-header h1 {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 800;
    }
    .epp-subtitle {
      margin: 4px 0 0;
      color: var(--text-secondary, #94a3b8);
      font-size: 0.9rem;
    }
    .epp-user-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: 999px;
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25));
      font-size: 0.85rem;
    }
    .pill-role {
      background: var(--primary-bg-subtle, #eef2ff);
      color: var(--primary-purple, #031795);
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 700;
      font-size: 0.75rem;
    }
    .epp-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
    }
    .kpi-card {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.2));
      border-radius: 12px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .kpi-label {
      font-size: 0.78rem;
      color: var(--text-secondary, #94a3b8);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .kpi-value {
      font-size: 1.5rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    .kpi-warn .kpi-value { color: #f59e0b; }
    .kpi-danger .kpi-value { color: #ef4444; }
    .kpi-info .kpi-value { color: var(--primary-purple, #031795); }

    .epp-tabs {
      display: flex;
      gap: 8px;
      border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, 0.2));
      padding-bottom: 10px;
      flex-wrap: wrap;
    }
    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 16px;
      border-radius: 10px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25));
      background: var(--bg-card, #ffffff);
      color: var(--text-secondary, #94a3b8);
      font-weight: 700;
      cursor: pointer;
    }
    .btn-icon {
      flex-shrink: 0;
    }
    .tab-btn.active {
      background: var(--primary-purple, #031795);
      border-color: var(--primary-purple, #031795);
      color: #fff;
    }

    .withdraw-section {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .scan-launcher-card {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25));
      border-radius: 14px;
      padding: 20px;
    }
    .launcher-idle {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .btn-scan-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      width: 100%;
      max-width: 460px;
      padding: 16px 24px;
      border-radius: 12px;
      border: none;
      background: linear-gradient(135deg, var(--primary-purple, #031795), var(--primary-violet, #02106b));
      color: #fff;
      font-size: 1.04rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 8px 20px var(--primary-glow, rgba(3, 23, 149, 0.25));
    }
    .or-divider {
      font-size: 0.82rem;
      color: var(--text-secondary, #94a3b8);
    }
    .quick-lookup-row {
      display: flex;
      gap: 8px;
      width: 100%;
      max-width: 460px;
      margin: 0 auto;
      justify-content: center;
    }
    .quick-lookup-row .form-input {
      flex: 1;
      min-width: 0;
    }
    .selected-epp-card {
      background: var(--bg-card, #ffffff);
      border: 2px solid var(--primary-purple, #031795);
      border-radius: 14px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .selected-epp-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
    }
    .selected-epp-top h2 {
      margin: 6px 0 4px;
      font-size: 1.25rem;
    }
    .epp-meta {
      margin: 0;
      color: var(--text-secondary, #94a3b8);
      font-size: 0.9rem;
    }
    .epp-badge {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 6px;
      background: var(--primary-bg-subtle, #eef2ff);
      color: var(--primary-purple, #031795);
      font-size: 0.75rem;
      font-weight: 700;
      margin-right: 6px;
    }
    .badge-size {
      background: rgba(168, 85, 247, 0.18);
      color: #c084fc;
    }
    .stock-pill {
      padding: 10px 16px;
      border-radius: 12px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.4);
      color: #34d399;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .stock-pill.low {
      background: rgba(245, 158, 11, 0.15);
      border-color: rgba(245, 158, 11, 0.4);
      color: #fbbf24;
    }
    .stock-pill.empty {
      background: rgba(239, 68, 68, 0.15);
      border-color: rgba(239, 68, 68, 0.4);
      color: #f87171;
    }
    .withdraw-controls {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
      align-items: end;
    }
    .qty-group, .reason-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 0.88rem;
      font-weight: 600;
    }
    .qty-stepper {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .btn-step {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
      background: var(--bg-card-subtle, #f8fafc);
      color: var(--text-primary, #0f172a);
      font-size: 1.3rem;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-step:disabled { opacity: 0.4; cursor: not-allowed; }
    .qty-input {
      width: 76px;
      height: 44px;
      text-align: center;
      font-size: 1.2rem;
      font-weight: 800;
      border-radius: 10px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
      background: var(--bg-input, #ffffff);
      color: var(--text-primary, #0f172a);
    }
    .withdraw-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--border-color, rgba(148, 163, 184, 0.2));
    }
    .auto-assignee {
      font-size: 0.88rem;
      color: var(--text-secondary, #94a3b8);
    }
    .footer-actions {
      display: flex;
      gap: 10px;
    }
    .btn-confirm-withdraw {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 12px 22px;
      border-radius: 10px;
      border: none;
      background: #10b981;
      color: #fff;
      font-weight: 800;
      font-size: 1rem;
      cursor: pointer;
    }
    .btn-confirm-withdraw:disabled { opacity: 0.6; cursor: not-allowed; }

    .toolbar-row {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
    }
    .search-box { flex: 1; min-width: 220px; }
    .checkbox-filter {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.88rem;
      cursor: pointer;
    }
    .form-input, .form-select {
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
      background: var(--bg-input, #ffffff);
      color: var(--text-primary, #0f172a);
      font-size: 0.9rem;
    }
    .btn-primary {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 16px;
      border-radius: 8px;
      border: none;
      background: var(--primary-purple, #031795);
      color: #fff;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-secondary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 9px 14px;
      border-radius: 8px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
      background: transparent;
      color: var(--text-primary, #0f172a);
      font-weight: 600;
      cursor: pointer;
    }
    .table-wrap {
      overflow-x: auto;
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.2));
      border-radius: 12px;
    }
    .epp-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.88rem;
      font-variant-numeric: tabular-nums;
    }
    .epp-table th, .epp-table td {
      padding: 11px 12px;
      text-align: left;
      border-bottom: 1px solid var(--border-color, rgba(148, 163, 184, 0.14));
    }
    .epp-table th {
      font-size: 0.78rem;
      text-transform: uppercase;
      color: var(--text-secondary, #94a3b8);
    }
    .epp-table .num { text-align: right; }
    .mono { font-family: ui-monospace, SFMono-Regular, monospace; }
    .sub-tag {
      display: block;
      font-size: 0.76rem;
      color: var(--text-secondary, #94a3b8);
    }
    .status-pill {
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 700;
    }
    .status-ok { background: rgba(16, 185, 129, 0.18); color: #34d399; }
    .status-low { background: rgba(245, 158, 11, 0.18); color: #fbbf24; }
    .status-out { background: rgba(239, 68, 68, 0.18); color: #f87171; }

    .actions-cell {
      display: flex;
      gap: 6px;
    }
    .btn-xs {
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
      background: transparent;
      color: var(--text-primary, #0f172a);
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-xs.btn-in {
      background: rgba(16, 185, 129, 0.18);
      border-color: rgba(16, 185, 129, 0.4);
      color: #34d399;
    }
    .empty-cell {
      text-align: center !important;
      color: var(--text-secondary, #94a3b8);
      padding: 28px !important;
    }
    .alert-banner {
      padding: 12px 14px;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .alert-error {
      background: rgba(239, 68, 68, 0.15);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #fca5a5;
    }
    .btn-link {
      background: none;
      border: none;
      color: inherit;
      text-decoration: underline;
      cursor: pointer;
    }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(2, 6, 23, 0.75);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 1000;
    }
    .modal-card {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.3));
      border-radius: 14px;
      padding: 20px;
      width: 100%;
      max-width: 640px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .modal-card.modal-sm { max-width: 440px; }
    .modal-card h3 { margin: 0; }
    .modal-sub { margin: 0; color: var(--text-secondary, #94a3b8); font-size: 0.9rem; }
    .modal-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px;
    }
    .modal-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .modal-grid label, .modal-stack label {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 0.84rem;
      font-weight: 600;
    }
    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 8px;
    }
    .input-with-scan {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .input-with-scan .form-input {
      flex: 1;
      min-width: 0;
    }
    .pdf-offscreen {
      position: fixed;
      left: -99999px;
      top: 0;
      width: 1024px;
      pointer-events: none;
    }
    .pdf-sheet {
      background: #ffffff;
      color: #0f172a;
      padding: 28px 32px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.4;
    }
    .pdf-doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #031795;
      padding-bottom: 12px;
      margin-bottom: 16px;
      gap: 16px;
    }
    .pdf-org {
      font-size: 11px;
      font-weight: 700;
      color: #031795;
      letter-spacing: 0.06em;
    }
    .pdf-title {
      margin: 4px 0;
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
    }
    .pdf-norm {
      font-size: 11px;
      color: #475569;
    }
    .pdf-meta-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 11px;
      min-width: 220px;
    }
    .pdf-kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }
    .pdf-kpi {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 10px;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .pdf-kpi span { font-size: 10px; color: #475569; text-transform: uppercase; }
    .pdf-kpi strong { font-size: 16px; color: #0f172a; }
    .pdf-section-title {
      margin: 16px 0 8px;
      font-size: 12px;
      font-weight: 800;
      color: #031795;
      border-left: 4px solid #031795;
      padding-left: 8px;
    }
    .pdf-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      font-size: 10.5px;
    }
    .pdf-table th, .pdf-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
    }
    .pdf-table th {
      background: #f1f5f9;
      font-weight: 700;
      color: #0f172a;
    }
    .pdf-signatures {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 40px;
      margin-top: 36px;
      padding-top: 12px;
    }
    .pdf-sig-box {
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 11px;
    }
    .pdf-sig-line {
      border-top: 1px solid #334155;
      margin-bottom: 6px;
    }
  `]
})
export class EppWarehouseComponent implements OnInit {
  readonly eppService = inject(EppWarehouseService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly pdfService = inject(PdfExportService);

  readonly categories: EppCategory[] = [
    'CABEZA',
    'RESPIRATORIA',
    'MANOS',
    'PIES',
    'OJOS',
    'AUDITIVA',
    'ALTURA',
    'CUERPO',
    'GENERAL'
  ];

  readonly currentUser = this.authService.currentUser;
  readonly activeTab = signal<ActiveTab>('withdraw');
  readonly showWithdrawScanner = signal<boolean>(false);
  readonly selectedItem = signal<EppItem | null>(null);
  readonly scanError = signal<string | null>(null);
  readonly withdrawQty = signal<number>(1);
  readonly submitting = signal<boolean>(false);

  readonly showNewItemModal = signal<boolean>(false);
  readonly showNewItemScanner = signal<boolean>(false);
  readonly showRestockScanner = signal<boolean>(false);
  readonly exportingPdf = signal<boolean>(false);
  readonly restockTarget = signal<EppItem | null>(null);
  readonly adjustTarget = signal<EppItem | null>(null);

  quickBarcodeInput = '';
  withdrawReason = '';

  catalogSearch = '';
  catalogCategory = '';
  onlyLowStock = false;

  kardexType: EppMovementType | '' = '';
  kardexDate = '';

  newItem = {
    name: '',
    barcode: '',
    category: 'RESPIRATORIA' as EppCategory,
    size: '',
    unit: 'UNIDAD',
    location: '',
    stock_current: 10,
    stock_min: 3,
    max_per_withdrawal: 2
  };

  restockQty = 10;
  restockDocRef = '';
  restockReason = '';

  adjustNewStock = 0;
  adjustReason = '';

  readonly isSupervisorOrAdmin = computed(() => {
    const role = this.currentUser()?.role;
    return role === 'ADMIN' || role === 'SUPERVISOR';
  });

  readonly activeItemsCount = computed(
    () => this.eppService.items().filter((i) => i.is_active === 1).length
  );

  readonly todayMovementsCount = computed(() => this.eppService.movements().length);

  readonly pdfReportDate = computed(() => siteToday());
  readonly pdfActiveGuard = computed(() => getCurrentActiveShift().activeGuard.code);
  readonly criticalStockItems = computed(() =>
    this.eppService.items().filter((i) => i.is_active === 1 && i.stock_current <= i.stock_min)
  );

  readonly maxSelectableQty = computed(() => {
    const item = this.selectedItem();
    if (!item) return 1;
    return Math.max(1, Math.min(item.stock_current, item.max_per_withdrawal));
  });

  readonly filteredItems = computed(() => {
    const q = this.catalogSearch.trim().toLowerCase();
    const cat = this.catalogCategory;
    const lowOnly = this.onlyLowStock;

    return this.eppService.items().filter((item) => {
      if (cat && item.category !== cat) return false;
      if (lowOnly && item.stock_current > item.stock_min) return false;
      if (q) {
        const hay = `${item.name} ${item.barcode} ${item.code} ${item.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  async ngOnInit(): Promise<void> {
    await Promise.all([
      this.eppService.loadItems().catch(() => {}),
      this.eppService.loadMovements({ limit: 100 }).catch(() => {})
    ]);
  }

  openWithdrawScanner(): void {
    this.scanError.set(null);
    this.showWithdrawScanner.set(true);
  }

  async onWithdrawBarcodeScanned(code: string): Promise<void> {
    this.showWithdrawScanner.set(false);
    await this.lookupByBarcode(code);
  }

  async lookupByBarcode(code: string): Promise<void> {
    const clean = code.trim();
    if (!clean) return;
    this.scanError.set(null);
    try {
      const item = await this.eppService.findByBarcode(clean);
      this.selectedItem.set(item);
      this.withdrawQty.set(1);
      this.withdrawReason = '';
      this.quickBarcodeInput = '';
    } catch (err: any) {
      this.selectedItem.set(null);
      this.scanError.set(err?.error?.message || `No se encontró el código "${clean}"`);
    }
  }

  stepQty(delta: number): void {
    this.setWithdrawQty(this.withdrawQty() + delta);
  }

  setWithdrawQty(val: number): void {
    const max = this.maxSelectableQty();
    const next = Math.max(1, Math.min(max, Math.floor(Number(val) || 1)));
    this.withdrawQty.set(next);
  }

  clearSelectedItem(): void {
    this.selectedItem.set(null);
    this.withdrawQty.set(1);
    this.withdrawReason = '';
  }

  async confirmWithdraw(): Promise<void> {
    const item = this.selectedItem();
    if (!item || this.submitting()) return;

    this.submitting.set(true);
    try {
      const qty = this.withdrawQty();
      const res = await this.eppService.withdraw({
        item_id: item.id,
        quantity: qty,
        reason: this.withdrawReason.trim() || undefined
      });
      this.toast.show(
        `Retiro registrado: ${qty} ${item.unit} de ${item.name} (Stock restante: ${res.item.stock_current})`,
        'success'
      );
      this.clearSelectedItem();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Error al registrar retiro de EPP', 'error');
    } finally {
      this.submitting.set(false);
    }
  }

  openNewItemModal(prefillBarcode = ''): void {
    this.showNewItemScanner.set(false);
    this.newItem = {
      name: '',
      barcode: prefillBarcode,
      category: 'RESPIRATORIA',
      size: '',
      unit: 'UNIDAD',
      location: '',
      stock_current: 10,
      stock_min: 3,
      max_per_withdrawal: 2
    };
    this.showNewItemModal.set(true);
  }

  async onRestockBarcodeScanned(code: string): Promise<void> {
    const clean = code.trim();
    if (!clean) return;
    this.showRestockScanner.set(false);
    try {
      const item = await this.eppService.findByBarcode(clean);
      this.openRestockModal(item);
    } catch {
      this.toast.show(`Código "${clean}" no registrado. Puedes crearlo ahora.`, 'info');
      this.openNewItemModal(clean);
    }
  }

  async submitNewItem(): Promise<void> {
    if (!this.newItem.name.trim() || this.submitting()) return;
    this.submitting.set(true);
    try {
      await this.eppService.createItem({
        ...this.newItem,
        barcode: this.newItem.barcode.trim() || undefined,
        size: this.newItem.size.trim() || null,
        location: this.newItem.location.trim() || null
      });
      this.toast.show(`EPP "${this.newItem.name}" agregado al catálogo`, 'success');
      this.showNewItemModal.set(false);
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'No se pudo crear el EPP', 'error');
    } finally {
      this.submitting.set(false);
    }
  }

  openRestockModal(item: EppItem): void {
    this.restockTarget.set(item);
    this.restockQty = 10;
    this.restockDocRef = '';
    this.restockReason = '';
  }

  async submitRestock(): Promise<void> {
    const target = this.restockTarget();
    if (!target || this.submitting()) return;
    this.submitting.set(true);
    try {
      const res = await this.eppService.restock({
        item_id: target.id,
        quantity: this.restockQty,
        document_ref: this.restockDocRef.trim() || undefined,
        reason: this.restockReason.trim() || undefined
      });
      this.toast.show(`Ingreso registrado. Nuevo stock: ${res.item.stock_current} ${target.unit}`, 'success');
      this.restockTarget.set(null);
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Error al registrar ingreso', 'error');
    } finally {
      this.submitting.set(false);
    }
  }

  openAdjustModal(item: EppItem): void {
    this.adjustTarget.set(item);
    this.adjustNewStock = item.stock_current;
    this.adjustReason = '';
  }

  async submitAdjust(): Promise<void> {
    const target = this.adjustTarget();
    if (!target || this.submitting()) return;
    this.submitting.set(true);
    try {
      const res = await this.eppService.adjustStock({
        item_id: target.id,
        new_stock: this.adjustNewStock,
        reason: this.adjustReason.trim()
      });
      this.toast.show(`Stock ajustado a ${res.item.stock_current} ${target.unit}`, 'success');
      this.adjustTarget.set(null);
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Error al ajustar inventario', 'error');
    } finally {
      this.submitting.set(false);
    }
  }

  printLabel(item: EppItem): void {
    const win = window.open('', '_blank', 'width=420,height=320');
    if (!win) return;
    win.document.write(`
      <html><head><title>Etiqueta ${item.barcode}</title>
      <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 20px; }
        .box { border: 2px dashed #000; padding: 16px; border-radius: 8px; }
        .code { font-family: monospace; font-size: 26px; font-weight: 800; letter-spacing: 2px; margin: 12px 0; }
        .meta { font-size: 13px; color: #333; }
      </style></head>
      <body>
        <div class="box">
          <div><strong>ALMACÉN EPP — BASETRACK</strong></div>
          <h3>${item.name}</h3>
          <div class="code">*${item.barcode}*</div>
          <div class="meta">Código: ${item.barcode} · Cat: ${item.category} ${item.size ? '· Talla: ' + item.size : ''}</div>
          <div class="meta">Ubicación: ${item.location || 'General'}</div>
        </div>
        <script>window.onload = () => { window.print(); }</script>
      </body></html>
    `);
    win.document.close();
  }

  async loadKardexTab(): Promise<void> {
    this.activeTab.set('kardex');
    await this.eppService.loadMovements({
      type: this.kardexType,
      date: this.kardexDate || undefined,
      limit: 250
    });
  }

  async exportKardexPdf(): Promise<void> {
    if (this.exportingPdf()) return;
    this.exportingPdf.set(true);
    try {
      const filename = `kardex-epp-ds024-${siteToday()}.pdf`;
      const ok = await this.pdfService.exportToPdf('eppOfficialPdfSheet', filename);
      if (ok) {
        this.toast.show('Reporte PDF oficial generado', 'success');
      } else {
        this.toast.show('No se pudo generar el PDF', 'error');
      }
    } finally {
      this.exportingPdf.set(false);
    }
  }

  exportKardexExcel(): void {
    const rows = this.eppService.movements().map((m) => ({
      Fecha_Hora: m.created_at,
      Fecha_Operativa: m.site_date,
      Tipo: m.type === 'OUT' ? 'SALIDA' : m.type === 'IN' ? 'INGRESO' : 'AJUSTE',
      Codigo_Barras: m.item_barcode,
      EPP: m.item_name,
      Cantidad: m.quantity,
      Stock_Antes: m.stock_before,
      Stock_Despues: m.stock_after,
      Trabajador: m.user_name,
      DNI: m.user_dni || '',
      Guardia: m.user_guardia || '',
      Guia_Documento: m.document_ref || '',
      Motivo: m.reason || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Kardex_EPP');
    XLSX.writeFile(wb, `kardex-epp-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
}
