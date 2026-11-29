import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-stack no-print" aria-live="polite" aria-atomic="true">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast-pill" [attr.data-type]="toast.type" (click)="toastService.dismiss(toast.id)">
          <span class="toast-dot"></span>
          <span class="toast-text">{{ toast.text }}</span>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 9998;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: min(360px, calc(100vw - 32px));
      pointer-events: none;
    }

    @media (max-width: 900px) {
      .toast-stack {
        bottom: calc(var(--mobile-bottom-bar-height, 62px) + 14px);
        right: 14px;
      }
    }

    .toast-pill {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border-radius: 10px;
      background: #0f172a;
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 10px 26px rgba(15, 23, 42, 0.28);
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      animation: toastSlideIn 0.2s ease-out;
    }

    .toast-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex-shrink: 0;
      background: #10b981;
    }

    .toast-pill[data-type="info"] .toast-dot { background: #3b82f6; }
    .toast-pill[data-type="warning"] .toast-dot { background: #f59e0b; }
    .toast-pill[data-type="error"] .toast-dot { background: #ef4444; }

    @keyframes toastSlideIn {
      from { opacity: 0; transform: translateY(10px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
  `]
})
export class ToastContainerComponent {
  public toastService = inject(ToastService);
}
