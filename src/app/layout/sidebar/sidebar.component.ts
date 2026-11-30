import { Component, inject, ChangeDetectionStrategy, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PermissionsService } from '../../core/auth/permissions.service';
import { OfflineSyncService } from '../../core/offline/offline-sync.service';
import { LayoutService } from '../../core/layout/layout.service';
import { PwaService } from '../../core/pwa/pwa.service';
import { ThemeService } from '../../core/theme/theme.service';
import { FindingsService } from '../../core/services/findings.service';
import { EppWarehouseService } from '../../core/services/epp-warehouse.service';

@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <!-- Mobile Backdrop -->
    <div
      *ngIf="layoutService.isSidebarOpen()"
      class="sidebar-backdrop"
      (click)="layoutService.closeSidebar()"
    ></div>

    <aside class="app-sidebar no-print" [class.mobile-open]="layoutService.isSidebarOpen()">
      <!-- Logo brand & Mobile close button -->
      <div class="sidebar-brand">
        <div class="brand-icon">
          <img src="/images/basetrack-icon-transparent.png" alt="BASETRACK Logo" class="brand-icon-img" />
        </div>
        <span class="brand-title">BASETRACK</span>
        <button
          type="button"
          class="sidebar-close-btn"
          (click)="layoutService.closeSidebar()"
          title="Cerrar Menú"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <!-- Navigation list -->
      <nav class="sidebar-nav">
        <div class="nav-section-title">{{ authService.isMaintenance() ? 'MANTENIMIENTO' : 'OPERACIONES' }}</div>
        <ul class="nav-list">
          <li class="nav-item" *ngIf="permissionsService.canViewDashboard()">
            <a routerLink="/dashboard" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="7" height="7"></rect>
                  <rect x="14" y="3" width="7" height="7"></rect>
                  <rect x="14" y="14" width="7" height="7"></rect>
                  <rect x="3" y="14" width="7" height="7"></rect>
                </svg>
              </span>
              <span class="nav-label">Dashboard</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewShiftHandover()">
            <a routerLink="/shift-handover" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                </svg>
              </span>
              <span class="nav-label">Cambio Guardia</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewCrew()">
            <a routerLink="/crew" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
              </span>
              <span class="nav-label">Gestión de Cuadrilla</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewRoster()">
            <a routerLink="/roster" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
              </span>
              <span class="nav-label">Rol de Guardias (8x8)</span>
            </a>
          </li>

          <div class="nav-section-title">REPORTES &amp; CONTROL</div>

          <li class="nav-item" *ngIf="permissionsService.canViewPumps()">
            <a routerLink="/pumps" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="m4.93 4.93 4.24 4.24"></path>
                  <path d="m14.83 9.17 4.24-4.24"></path>
                  <path d="m14.83 14.83 4.24 4.24"></path>
                  <path d="m9.17 14.83-4.24 4.24"></path>
                  <circle cx="12" cy="12" r="4"></circle>
                </svg>
              </span>
              <span class="nav-label">Reporte de Bombas</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewCyclones()">
            <a routerLink="/cyclones" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path>
                </svg>
              </span>
              <span class="nav-label">Reporte de Ciclones</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewTailings()">
            <a routerLink="/tailings" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M2 20h20"></path>
                  <path d="m5 20 5-13 4 8 5-11 3 16"></path>
                </svg>
              </span>
              <span class="nav-label">Reporte de Descarga</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewOperations()">
            <a routerLink="/incidents" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              </span>
              <span class="nav-label">Reporte de Incidentes</span>
              <span class="nav-badge-count" *ngIf="pendingIncidentsCount() > 0">{{ pendingIncidentsCount() }}</span>
            </a>
          </li>

          <li class="nav-item">
            <a routerLink="/epp-warehouse" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                  <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                  <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
              </span>
              <span class="nav-label">Almacén EPP</span>
              <span class="nav-badge-count" *ngIf="eppCriticalCount() > 0">{{ eppCriticalCount() }}</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewFlowsheet()">
            <a routerLink="/flowsheet" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="6" cy="6" r="2.5"></circle>
                  <circle cx="18" cy="18" r="2.5"></circle>
                  <circle cx="18" cy="6" r="2.5"></circle>
                  <path d="M6 8.5v7a2.5 2.5 0 0 0 2.5 2.5H15.5"></path>
                  <path d="M8.5 6H15.5"></path>
                </svg>
              </span>
              <span class="nav-label">Diagrama P&ID</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewMaintenance()">
            <a routerLink="/maintenance" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
                </svg>
              </span>
              <span class="nav-label">Mantenimiento</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewCalculators()">
            <a routerLink="/calculators" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="4" y="2" width="16" height="20" rx="2"></rect>
                  <line x1="8" y1="6" x2="16" y2="6"></line>
                  <line x1="16" y1="14" x2="16" y2="18"></line>
                  <path d="M16 10h.01"></path>
                  <path d="M12 10h.01"></path>
                  <path d="M8 10h.01"></path>
                  <path d="M12 14h.01"></path>
                  <path d="M8 14h.01"></path>
                  <path d="M12 18h.01"></path>
                  <path d="M8 18h.01"></path>
                </svg>
              </span>
              <span class="nav-label">Calculadora Planta</span>
            </a>
          </li>

          <li class="nav-item" *ngIf="permissionsService.canViewVehicleChecklist()">
            <a routerLink="/vehicle-checklist" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M5 18H3c-.6 0-1-.4-1-1V9c0-.6.4-1 1-1h10c.6 0 1 .4 1 1v1"></path>
                  <path d="M14 9h4l4 4v4c0 .6-.4 1-1 1h-2"></path>
                  <circle cx="7" cy="18" r="2"></circle>
                  <path d="M9 18h6"></path>
                  <circle cx="17" cy="18" r="2"></circle>
                </svg>
              </span>
              <span class="nav-label">Checklist Camionetas</span>
            </a>
          </li>

          <div class="nav-section-title" *ngIf="permissionsService.canViewAdminWindow()">GESTIÓN</div>

          <li class="nav-item" *ngIf="permissionsService.canViewAdminWindow()">
            <a routerLink="/admin" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
              </span>
              <span class="nav-label">Administración</span>
            </a>
          </li>
          <li class="nav-item">
            <a routerLink="/profile" routerLinkActive="active" class="nav-link" (click)="onNavClick()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                  <circle cx="12" cy="7" r="4"></circle>
                </svg>
              </span>
              <span class="nav-label">Mi Perfil / Cuenta</span>
            </a>
          </li>

          <li class="nav-item">
            <button type="button" class="nav-link logout-btn" (click)="onNavClick(); authService.logout()">
              <span class="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                  <polyline points="16 17 21 12 16 7"></polyline>
                  <line x1="21" y1="12" x2="9" y2="12"></line>
                </svg>
              </span>
              <span class="nav-label">Cerrar Sesión</span>
            </button>
          </li>
        </ul>
      </nav>

      <!-- Offline / Online Connection Indicator & PWA Install Box -->
      <div class="sidebar-footer">
        <!-- PWA Action Box (Micro-Tarjeta PWA Elegante) -->
        <div class="pwa-action-box" *ngIf="!pwa.isInstalled() && !pwa.isDismissed()">
          <div class="pwa-install-card">
            <!-- Botón de descarte sutil -->
            <button 
              type="button" 
              class="pwa-card-dismiss-btn" 
              (click)="pwa.dismissInstallCard()" 
              title="Ocultar recomendación de instalación"
              aria-label="Cerrar recomendación de instalación"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
            
            <div class="pwa-card-header" (click)="pwa.promptInstall()">
              <img src="/images/basetrack-icon-transparent.png" alt="BASETRACK" class="pwa-card-icon" />
              <div class="pwa-card-titles">
                <span class="pwa-card-badge">APP DE PLANTA</span>
                <strong class="pwa-card-title">Instalar BASETRACK</strong>
                <span class="pwa-card-desc">Acceso sin navegador & offline</span>
              </div>
            </div>

            <button
              type="button"
              class="pwa-card-action-btn"
              (click)="pwa.promptInstall()"
              title="Instalar BASETRACK en este dispositivo"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
                <line x1="12" y1="18" x2="12.01" y2="18"></line>
                <path d="M12 6v6m-3-3 3 3 3-3"></path>
              </svg>
              <span>Instalar en este equipo</span>
            </button>
          </div>
        </div>

        <div *ngIf="pwa.isInstalled()" class="pwa-active-badge">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
            <polyline points="22 4 12 14.01 9 11.01"></polyline>
          </svg>
          <span>Modo App Nativa PWA</span>
        </div>

        <!-- Theme Mode Switch in Sidebar -->
        <div class="sidebar-theme-row" (click)="themeService.toggleTheme($event)" [title]="themeService.isDarkMode() ? 'Modo Oscuro Activo - Clic para cambiar a Modo Claro' : 'Modo Claro Activo - Clic para cambiar a Modo Oscuro'">
          <div class="theme-row-label">
            <span class="theme-row-icon">
              <svg *ngIf="themeService.isDarkMode()" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
              </svg>
              <svg *ngIf="!themeService.isDarkMode()" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
            </span>
            <span class="theme-row-text">{{ themeService.isDarkMode() ? 'Modo Oscuro' : 'Modo Claro' }}</span>
          </div>
          <div class="theme-switch-pill" [class.dark-active]="themeService.isDarkMode()">
            <span class="switch-thumb"></span>
          </div>
        </div>

        <div class="connection-status" [class.online]="offlineSync.isOnline()" [class.offline]="!offlineSync.isOnline()">
          <span class="status-pulse"></span>
          <span class="status-text">
            {{ offlineSync.isOnline() ? 'Sistema Conectado' : 'Modo Offline PWA' }}
          </span>
        </div>
        <span *ngIf="offlineSync.pendingCount() > 0" class="pending-sync-badge">
          {{ offlineSync.pendingCount() }} sincronizaciones
        </span>
      </div>
    </aside>
  `,
  styles: [`
    .sidebar-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(8, 6, 16, 0.75);
      backdrop-filter: blur(4px);
      z-index: 1050;
      animation: fadeIn 0.2s ease-out;

      @media (max-width: 900px) {
        display: block;
      }
    }

    .app-sidebar {
      width: 250px;
      background: var(--bg-sidebar);
      border-right: 1px solid var(--border-subtle);
      height: 100vh;
      position: sticky;
      top: 0;
      display: flex;
      flex-direction: column;
      padding: 24px 16px;
      z-index: 100;
      flex-shrink: 0;
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);

      @media (max-width: 900px) {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 0;
        width: min(290px, 84vw);
        padding-top: max(16px, calc(env(safe-area-inset-top, 0px) + 12px));
        padding-bottom: max(16px, calc(env(safe-area-inset-bottom, 0px) + 12px));
        transform: translateX(-100%);
        z-index: 1100;
        box-shadow: none;

        &.mobile-open {
          transform: translateX(0);
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.25);
        }
      }
    }

    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 0 10px 24px;
      border-bottom: 1px solid var(--border-subtle);
      margin-bottom: 20px;
      position: relative;
    }

    .sidebar-close-btn {
      display: none;
      margin-left: auto;
      background: none;
      border: none;
      color: var(--text-muted);
      cursor: pointer;
      padding: 6px;
      border-radius: var(--radius-sm);
      transition: var(--transition-smooth);

      @media (max-width: 900px) {
        display: flex;
        align-items: center;
        justify-content: center;
      }

      &:hover {
        color: var(--text-primary);
        background: var(--bg-card-hover);
      }
    }

    .brand-icon {
      width: 38px;
      height: 38px;
      border-radius: var(--radius-md);
      background: var(--bg-card);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(3, 23, 149, 0.18), 0 0 0 1px rgba(3, 23, 149, 0.12);
      padding: 3px;
      overflow: hidden;
      flex-shrink: 0;
    }

    .brand-icon-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .brand-title {
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: var(--text-primary);
    }

    .sidebar-nav {
      flex: 1;
      overflow-y: auto;
      padding-right: 4px;
    }

    .nav-section-title {
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--text-muted);
      letter-spacing: 0.08em;
      padding: 0 12px;
      margin-bottom: 8px;
    }

    .nav-list {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .nav-link {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 11px 16px;
      border-radius: var(--radius-md);
      color: var(--text-secondary);
      text-decoration: none;
      font-size: 0.88rem;
      font-weight: 500;
      transition: var(--transition-smooth);
      background: transparent;
      border: none;
      width: 100%;
      text-align: left;
      cursor: pointer;

      &:hover {
        background: var(--bg-card-hover);
        color: var(--text-primary);
      }

      &.active {
        background: linear-gradient(135deg, var(--primary-purple) 0%, var(--primary-violet) 100%);
        color: #ffffff;
        font-weight: 600;
        box-shadow: 0 3px 12px rgba(3, 23, 149, 0.3);
      }
    }

    .nav-icon {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .nav-badge {
      margin-left: auto;
      background: var(--tint-pink-bg, #fce7f3);
      color: var(--tint-pink-text, #be185d);
      font-size: 0.7rem;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: var(--radius-full);
    }

    .nav-badge-crew {
      margin-left: auto;
      background: var(--primary-bg-subtle);
      color: var(--brand-text);
      font-size: 0.7rem;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: var(--radius-full);
      border: 1px solid var(--tint-info-border, #c7d2fe);
    }

    .logout-btn:hover {
      background: var(--tint-danger-bg, #fee2e2);
      color: var(--danger);
    }

    .sidebar-footer {
      padding-top: 16px;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .pwa-action-box {
      margin-bottom: 6px;
    }

    .pwa-install-card {
      position: relative;
      background: var(--bg-card);
      border: 1px solid var(--border-subtle);
      border-left: 3.5px solid var(--primary-purple);
      border-radius: var(--radius-md);
      padding: 10px 12px;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: all 0.2s ease;

      &:hover {
        border-color: var(--primary-purple);
        box-shadow: 0 4px 12px rgba(3, 23, 149, 0.12);
      }
    }

    .pwa-card-dismiss-btn {
      position: absolute;
      top: 6px;
      right: 6px;
      width: 18px;
      height: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 0.7rem;
      border-radius: 50%;
      cursor: pointer;
      transition: all 0.15s ease;

      &:hover {
        background: var(--bg-card-hover, #f1f5f9);
        color: var(--text-primary);
      }
    }

    .pwa-card-header {
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
    }

    .pwa-card-icon {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      object-fit: contain;
      background: var(--tint-info-bg, #eff6ff);
      padding: 3px;
      border: 1px solid var(--tint-info-border, #bfdbfe);
    }

    .pwa-card-titles {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
      flex: 1;
    }

    .pwa-card-badge {
      font-size: 0.58rem;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: var(--brand-text);
      text-transform: uppercase;
    }

    .pwa-card-title {
      font-size: 0.78rem;
      font-weight: 800;
      color: var(--text-primary);
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .pwa-card-desc {
      font-size: 0.66rem;
      color: var(--text-muted);
      line-height: 1.2;
    }

    .pwa-card-action-btn {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 7px;
      background: var(--primary-purple);
      color: #ffffff;
      border: none;
      font-size: 0.74rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s ease;
      box-shadow: 0 2px 6px rgba(3, 23, 149, 0.22);

      &:hover {
        background: var(--primary-violet);
        transform: translateY(-1px);
        box-shadow: 0 4px 10px rgba(3, 23, 149, 0.35);
      }
    }

    .pwa-active-badge {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: var(--radius-sm);
      background: var(--success-bg, #ecfdf5);
      border: 1px solid rgba(5, 150, 105, 0.3);
      color: var(--tint-success-text, #065f46);
      font-size: 0.72rem;
      font-weight: 700;
    }

    .connection-status {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.75rem;
      font-weight: 500;
      padding: 6px 10px;
      border-radius: var(--radius-sm);
      background: var(--bg-card-subtle);
      border: 1px solid var(--border-subtle);

      &.online {
        color: var(--success);
        .status-pulse { background: var(--success); box-shadow: 0 0 6px var(--success); }
      }

      &.offline {
        color: var(--warning);
        .status-pulse { background: var(--warning); box-shadow: 0 0 6px var(--warning); }
      }
    }

    .status-pulse {
      width: 8px;
      height: 8px;
      border-radius: var(--radius-full);
    }

    .pending-sync-badge {
      font-size: 0.7rem;
      color: var(--accent-pink);
      padding: 2px 10px;
    }

    .sidebar-theme-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      margin-bottom: 8px;
      background: var(--bg-card-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      cursor: pointer;
      user-select: none;
      transition: var(--transition-smooth);

      &:hover {
        background: var(--bg-card-hover);
        border-color: var(--primary-border);
      }
    }

    .theme-row-label {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--text-primary);
    }

    .theme-row-icon {
      font-size: 0.95rem;
    }

    .theme-switch-pill {
      width: 36px;
      height: 20px;
      background: var(--tint-neutral-strong, #cbd5e1);
      border-radius: var(--radius-full);
      padding: 2px;
      display: flex;
      align-items: center;
      transition: all 0.25s ease;

      .switch-thumb {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #ffffff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
      }

      &.dark-active {
        background: #3b82f6;

        .switch-thumb {
          transform: translateX(16px);
          background: #ffffff;
        }
      }
    }

    :host-context([data-theme="dark"]),
    :host-context(.dark-theme) {
      .brand-icon {
        background: #0d1527;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(59, 130, 246, 0.25);
      }
      .nav-badge-crew {
        background: rgba(59, 130, 246, 0.15);
        color: #93c5fd;
        border-color: rgba(59, 130, 246, 0.3);
      }
      .pwa-card-icon {
        background: #0d1527;
        border-color: #1e293b;
      }
      .pwa-active-badge {
        background: rgba(16, 185, 129, 0.15);
        color: #34d399;
        border-color: rgba(16, 185, 129, 0.3);
      }
    }

    .nav-badge-count {
      margin-left: auto;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      background: #dc2626;
      color: #ffffff;
      font-size: 0.68rem;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }
  `]
})
export class SidebarComponent implements OnInit {
  authService = inject(AuthService);
  permissionsService = inject(PermissionsService);
  offlineSync = inject(OfflineSyncService);
  layoutService = inject(LayoutService);
  pwa = inject(PwaService);
  themeService = inject(ThemeService);
  private findingsService = inject(FindingsService);
  private eppService = inject(EppWarehouseService);

  pendingIncidentsCount = computed(() =>
    this.findingsService
      .allIncidents()
      .filter((i) => (i.status || 'PENDIENTE') === 'PENDIENTE').length
  );

  eppCriticalCount = this.eppService.criticalAlertCount;

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.findingsService.loadAllIncidents();
      this.eppService.loadItems().catch(() => {});
    }
  }

  onNavClick(): void {
    if (window.innerWidth <= 900) {
      this.layoutService.closeSidebar();
    }
  }
}
