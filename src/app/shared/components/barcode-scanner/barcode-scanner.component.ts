import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  input,
  output,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';

@Component({
  selector: 'app-barcode-scanner',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="scanner-shell">
      <div class="scanner-header">
        <div class="scanner-title">
          <span class="scanner-dot" [class.active]="cameraActive()"></span>
          <span>{{ title() }}</span>
        </div>
        <div class="scanner-actions">
          @if (torchSupported()) {
            <button
              type="button"
              class="btn-cam-ctrl"
              [class.torch-on]="torchEnabled()"
              (click)="toggleTorch()"
              title="Encender / apagar linterna"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
              </svg>
              <span>{{ torchEnabled() ? 'Linterna ON' : 'Linterna' }}</span>
            </button>
          }
          @if (cameras().length > 1) {
            <button type="button" class="btn-cam-ctrl" (click)="switchCamera()" title="Cambiar cámara">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="23 4 23 10 17 10"></polyline>
                <polyline points="1 20 1 14 7 14"></polyline>
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
              </svg>
              <span>Cámara</span>
            </button>
          }
          <button type="button" class="btn-cam-close" (click)="closeScanner()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            <span>Cerrar</span>
          </button>
        </div>
      </div>

      <div class="video-frame" [class.hidden-frame]="!!cameraError()">
        <video #videoEl playsinline muted autoplay class="scanner-video"></video>
        <div class="reticle-overlay">
          <div class="reticle-box">
            <div class="scan-line"></div>
          </div>
          <p class="reticle-hint">Apunta al código de barras o QR del EPP</p>
        </div>
      </div>

      @if (cameraError()) {
        <div class="camera-fallback-alert">
          <strong>Cámara no disponible:</strong> {{ cameraError() }}
          <small>Puedes usar un lector USB/Bluetooth o ingresar el código manualmente abajo.</small>
        </div>
      }

      <div class="manual-entry-row">
        <input
          type="text"
          class="manual-input"
          [(ngModel)]="manualCode"
          (keydown.enter)="submitManual()"
          placeholder="O escribe / escanea con lector USB el código (ej. EPP-0001)..."
          autocomplete="off"
        />
        <button type="button" class="btn-manual-search" (click)="submitManual()" [disabled]="!manualCode.trim()">
          Buscar
        </button>
      </div>
    </div>
  `,
  styles: [`
    .scanner-shell {
      background: var(--bg-card, #ffffff);
      border: 1px solid var(--border-color, #e2e8f0);
      border-radius: 14px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .scanner-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .scanner-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 0.95rem;
      color: var(--text-primary, #f8fafc);
    }
    .scanner-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #64748b;
    }
    .scanner-dot.active {
      background: #10b981;
      box-shadow: 0 0 8px #10b981;
    }
    .scanner-actions {
      display: flex;
      gap: 8px;
    }
    .btn-cam-ctrl,
    .btn-cam-ctrl.torch-on {
      background: rgba(245, 158, 11, 0.2);
      border-color: rgba(245, 158, 11, 0.5);
      color: #d97706;
    }
    .btn-cam-close {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      border: 1px solid var(--border-color, #e2e8f0);
      background: var(--bg-card-subtle, #f8fafc);
      color: var(--text-primary, #0f172a);
      padding: 6px 10px;
      border-radius: 8px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-cam-ctrl.torch-on {
      background: rgba(245, 158, 11, 0.2);
      border-color: rgba(245, 158, 11, 0.5);
      color: #d97706;
    }
    .btn-cam-close {
      background: rgba(239, 68, 68, 0.14);
      border-color: rgba(239, 68, 68, 0.35);
      color: #ef4444;
    }
    .video-frame {
      position: relative;
      width: 100%;
      max-height: 300px;
      aspect-ratio: 16 / 10;
      background: #020617;
      border-radius: 10px;
      overflow: hidden;
    }
    .video-frame.hidden-frame {
      display: none;
    }
    .scanner-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .reticle-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: rgba(2, 6, 23, 0.25);
      pointer-events: none;
    }
    .reticle-box {
      width: min(76%, 300px);
      height: 120px;
      border: 2px solid #10b981;
      border-radius: 10px;
      box-shadow: 0 0 0 9999px rgba(2, 6, 23, 0.38);
      position: relative;
      overflow: hidden;
    }
    .scan-line {
      position: absolute;
      left: 0;
      right: 0;
      height: 2px;
      background: #34d399;
      box-shadow: 0 0 8px #34d399;
      animation: scanSweep 2s ease-in-out infinite;
    }
    @keyframes scanSweep {
      0%, 100% { top: 8%; }
      50% { top: 88%; }
    }
    .reticle-hint {
      margin: 12px 0 0;
      color: #f8fafc;
      font-size: 0.8rem;
      font-weight: 600;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
    }
    .camera-fallback-alert {
      padding: 10px 12px;
      border-radius: 8px;
      background: rgba(245, 158, 11, 0.14);
      border: 1px solid rgba(245, 158, 11, 0.35);
      color: var(--text-primary, #fef3c7);
      font-size: 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .manual-entry-row {
      display: flex;
      gap: 8px;
    }
    .manual-input {
      flex: 1;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--border-color, #e2e8f0);
      background: var(--bg-input, #ffffff);
      color: var(--text-primary, #0f172a);
      font-size: 0.92rem;
    }
    .btn-manual-search {
      padding: 10px 16px;
      border-radius: 8px;
      border: none;
      background: var(--primary-purple, #031795);
      color: #fff;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-manual-search:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `]
})
export class BarcodeScannerComponent implements OnInit, OnDestroy {
  readonly title = input<string>('Escáner de Código de Barras');
  readonly scanned = output<string>();
  readonly closed = output<void>();

  @ViewChild('videoEl', { static: true }) videoEl!: ElementRef<HTMLVideoElement>;

  readonly cameraActive = signal<boolean>(false);
  readonly cameraError = signal<string | null>(null);
  readonly cameras = signal<MediaDeviceInfo[]>([]);
  readonly torchSupported = signal<boolean>(false);
  readonly torchEnabled = signal<boolean>(false);

  manualCode = '';
  private currentCameraIndex = 0;
  private controls: IScannerControls | null = null;
  private reader: BrowserMultiFormatReader | null = null;
  private lastScannedCode = '';
  private lastScannedAt = 0;

  async ngOnInit(): Promise<void> {
    await this.startScanner();
  }

  ngOnDestroy(): void {
    this.stopScanner();
  }

  async startScanner(): Promise<void> {
    this.stopScanner();
    this.cameraError.set(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.cameraError.set(
        'El navegador requiere HTTPS (o localhost) para acceder a la cámara.'
      );
      return;
    }

    try {
      this.reader = new BrowserMultiFormatReader();
      const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      this.cameras.set(devices);

      if (!devices.length) {
        this.cameraError.set('No se detectó ninguna cámara en este dispositivo.');
        return;
      }

      // Prefer rear camera on mobile devices
      const rearIdx = devices.findIndex((d) =>
        /back|rear|environment|trasera/i.test(d.label || '')
      );
      if (this.currentCameraIndex === 0 && rearIdx >= 0) {
        this.currentCameraIndex = rearIdx;
      }

      const selectedDevice = devices[this.currentCameraIndex % devices.length];
      this.cameraActive.set(true);

      this.controls = await this.reader.decodeFromVideoDevice(
        selectedDevice.deviceId,
        this.videoEl.nativeElement,
        (result) => {
          if (result) {
            const text = result.getText().trim();
            const now = Date.now();
            if (text && (text !== this.lastScannedCode || now - this.lastScannedAt > 1800)) {
              this.lastScannedCode = text;
              this.lastScannedAt = now;
              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                navigator.vibrate(100);
              }
              this.scanned.emit(text);
            }
          }
        }
      );

      // Detect torch capability on the active video track
      try {
        const stream = this.videoEl.nativeElement.srcObject as MediaStream | null;
        const track = stream?.getVideoTracks()?.[0];
        const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
        this.torchSupported.set(!!caps?.torch);
      } catch {
        this.torchSupported.set(false);
      }
    } catch (err: any) {
      this.cameraActive.set(false);
      const msg = err?.message || 'Permiso de cámara denegado o bloqueado.';
      this.cameraError.set(msg);
    }
  }

  async toggleTorch(): Promise<void> {
    try {
      const stream = this.videoEl?.nativeElement?.srcObject as MediaStream | null;
      const track = stream?.getVideoTracks()?.[0];
      if (!track) return;
      const next = !this.torchEnabled();
      await track.applyConstraints({ advanced: [{ torch: next }] as any });
      this.torchEnabled.set(next);
    } catch {
      this.torchSupported.set(false);
    }
  }

  async switchCamera(): Promise<void> {
    const list = this.cameras();
    if (list.length < 2) return;
    this.currentCameraIndex = (this.currentCameraIndex + 1) % list.length;
    await this.startScanner();
  }

  submitManual(): void {
    const code = this.manualCode.trim();
    if (!code) return;
    this.scanned.emit(code);
    this.manualCode = '';
  }

  closeScanner(): void {
    this.stopScanner();
    this.closed.emit();
  }

  private stopScanner(): void {
    try {
      this.controls?.stop();
    } catch {
      // ignore
    }
    this.controls = null;
    try {
      const video = this.videoEl?.nativeElement;
      const stream = video?.srcObject as MediaStream | null;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        video.srcObject = null;
      }
    } catch {
      // ignore
    }
    this.cameraActive.set(false);
    this.torchSupported.set(false);
    this.torchEnabled.set(false);
  }
}
