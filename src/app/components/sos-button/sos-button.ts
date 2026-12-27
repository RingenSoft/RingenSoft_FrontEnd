import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-sos-button',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- Solo visible en páginas protegidas -->
    @if (visible()) {
      <!-- FAB SOS -->
      <button (click)="abrirModal()" class="boton-sos" title="Enviar alerta SOS">SOS</button>

      <!-- Modal SOS -->
      @if (modalAbierto()) {
        <div class="modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center p-4"
             style="background:rgba(0,0,0,0.6);"
             (click)="cerrarModal()">
          <div class="modal-content w-full max-w-sm rounded-lg p-6"
               style="background:var(--bg-card);border:1px solid var(--border-mid);"
               (click)="$event.stopPropagation()">

            <!-- Header -->
            <div class="flex items-center gap-3 mb-4">
              <div class="w-9 h-9 rounded flex items-center justify-center flex-shrink-0"
                   style="background:color-mix(in srgb, var(--accent-red) 15%, transparent);">
                <svg class="w-5 h-5" fill="none" stroke="var(--accent-red)" stroke-width="2" viewBox="0 0 24 24">
                  <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
              </div>
              <div>
                <h2 class="text-sm font-bold" style="color:var(--text-primary);">Alerta SOS</h2>
                <p class="text-xs" style="color:var(--text-secondary);">Se enviará tu ubicación por WhatsApp a tu contacto de emergencia. No avisa a la Capitanía.</p>
              </div>
            </div>

            <!-- Estado GPS -->
            @if (gpsEstado() === 'buscando') {
              <div class="flex items-center gap-2 mb-4 px-3 py-2 rounded" style="background:rgba(138,96,32,0.12);border:1px solid rgba(138,96,32,0.3);">
                <div class="w-3 h-3 border-2 rounded-full animate-spin" style="border-color:var(--accent-amber);border-top-color:transparent;"></div>
                <span class="text-xs" style="color:var(--accent-amber);">Obteniendo ubicación GPS...</span>
              </div>
            }
            @if (gpsEstado() === 'ok') {
              <div class="flex items-center gap-2 mb-4 px-3 py-2 rounded" style="background:color-mix(in srgb, var(--accent-green) 12%, transparent);border:1px solid color-mix(in srgb, var(--accent-green) 30%, transparent);">
                <div class="w-2 h-2 rounded-full" style="background:var(--accent-green);"></div>
                <span class="text-xs font-mono" style="color:var(--accent-green);">{{ lat().toFixed(4) }}, {{ lon().toFixed(4) }}</span>
              </div>
            }
            @if (gpsEstado() === 'error') {
              <div class="flex items-center gap-2 mb-4 px-3 py-2 rounded" style="background:color-mix(in srgb, var(--accent-red) 12%, transparent);border:1px solid color-mix(in srgb, var(--accent-red) 30%, transparent);">
                <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="var(--accent-red)" stroke-width="2" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span class="text-xs" style="color:var(--accent-red);">No se pudo obtener la ubicación. Pide auxilio por radio VHF canal 16.</span>
              </div>
            }

            <!-- Mensaje adicional -->
            <div class="mb-4">
              <label class="text-xs font-medium block mb-1" style="color:var(--text-label);">Mensaje adicional (opcional)</label>
              <textarea [(ngModel)]="mensajeSOS" rows="2" maxlength="280"
                        class="w-full text-xs rounded px-3 py-2 resize-none"
                        style="background:var(--bg-elevated);color:var(--text-primary);border:1px solid var(--border-mid);"
                        placeholder="Ej: Motor averiado, 3 tripulantes..."></textarea>
            </div>

            <!-- Acciones -->
            <div class="flex gap-2">
              <button (click)="cerrarModal()"
                      class="flex-1 text-xs font-medium py-2 rounded"
                      style="background:var(--bg-elevated);color:var(--text-secondary);border:1px solid var(--border-mid);">
                Cancelar
              </button>
              <button (click)="enviarSOS()"
                      [disabled]="enviando() || gpsEstado() !== 'ok'"
                      class="flex-1 text-xs font-bold py-2 rounded btn-primary"
                      style="background:var(--accent-red);color:var(--sobre-acento);border:none;cursor:pointer;"
                      [style.opacity]="(enviando() || gpsEstado() !== 'ok') ? '0.6' : '1'">
                @if (enviando()) {
                  Enviando...
                } @else {
                  Enviar SOS
                }
              </button>
            </div>

          </div>
        </div>
      }

      <!-- Resultado real del envío -->
      @if (resultado(); as r) {
        <div class="fixed z-[1001] inset-0 flex items-center justify-center p-4" style="background:rgba(0,0,0,0.6);">
          <div class="modal-content text-center rounded-lg p-8 w-full max-w-xs" role="alertdialog"
               style="background:var(--bg-card);border:1px solid var(--border-mid);">
            @if (r === 'ENVIADO') {
              <h3 class="text-sm font-bold mb-1" style="color:var(--accent-green);">WhatsApp enviado</h3>
              <p class="text-xs mb-3" style="color:var(--text-secondary);">
                Se envió tu ubicación a tu contacto de emergencia. Confirma que lo haya recibido.
              </p>
            } @else {
              <h3 class="text-sm font-bold mb-1" style="color:var(--accent-red);">Nadie fue notificado</h3>
              <p class="text-xs mb-3" style="color:var(--text-secondary);">
                @switch (r) {
                  @case ('SIN_CONTACTO') { No tienes un contacto de emergencia. Agrégalo en tu Perfil. }
                  @case ('ENVIO_FALLIDO') { No se pudo enviar el WhatsApp a tu contacto. }
                  @default { No hubo respuesta del servidor. Revisa tu conexión. }
                }
              </p>
            }
            <p class="text-xs mb-3 font-bold" style="color:var(--text-primary);">
              Si estás en peligro, pide auxilio por radio VHF canal 16. Esta app no avisa a la Capitanía.
            </p>
            <p class="text-xs font-mono mb-5" style="color:var(--text-data);">{{ lat().toFixed(4) }}, {{ lon().toFixed(4) }}</p>
            <button (click)="resultado.set(null)" class="text-xs font-medium px-6 py-2 rounded"
                    style="background:var(--bg-elevated);color:var(--text-primary);border:1px solid var(--border-mid);cursor:pointer;">
              Cerrar
            </button>
          </div>
        </div>
      }
    }
  `,
  styles: `
    .boton-sos {
      position: fixed; z-index: 60; left: 16px; bottom: 16px;
      width: 52px; height: 52px; border-radius: 50%;
      background: var(--accent-red); color: var(--sobre-acento);
      font-weight: 800; letter-spacing: 0.02em;
    }
    @media (max-width: 767px) {
      .boton-sos { left: auto; right: 8px; bottom: calc(4px + env(safe-area-inset-bottom)); width: 48px; height: 48px; }
    }
  `,
})
export class SosButtonComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  visible    = signal(false);
  modalAbierto = signal(false);
  gpsEstado  = signal<'idle' | 'buscando' | 'ok' | 'error'>('idle');
  lat        = signal(0);
  lon        = signal(0);
  enviando   = signal(false);
  resultado  = signal<'ENVIADO' | 'SIN_CONTACTO' | 'ENVIO_FALLIDO' | 'SIN_CONEXION' | null>(null);
  mensajeSOS = '';

  private readonly RUTAS_PUBLICAS = ['/', '/contacto', '/login', '/registro'];

  constructor() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: NavigationEnd) => {
      this.visible.set(!this.RUTAS_PUBLICAS.includes(e.urlAfterRedirects.split(/[?#]/)[0]));
    });
  }

  abrirModal(): void {
    this.modalAbierto.set(true);
    this.gpsEstado.set('buscando');
    this.mensajeSOS = '';
    navigator.geolocation.getCurrentPosition(
      pos => {
        this.lat.set(pos.coords.latitude);
        this.lon.set(pos.coords.longitude);
        this.gpsEstado.set('ok');
      },
      () => this.gpsEstado.set('error'),
      { timeout: 10000, maximumAge: 30000 }
    );
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
    this.gpsEstado.set('idle');
  }

  enviarSOS(): void {
    if (this.gpsEstado() !== 'ok' || this.enviando()) return;
    this.enviando.set(true);
    this.api.enviarSOS({
      lat: this.lat(),
      lon: this.lon(),
      mensaje: this.mensajeSOS || undefined
    }).subscribe({
      next: res => {
        this.enviando.set(false);
        this.modalAbierto.set(false);
        this.resultado.set(res.whatsapp_enviado ? 'ENVIADO' : (res.motivo ?? 'ENVIO_FALLIDO'));
      },
      error: () => {
        this.enviando.set(false);
        this.modalAbierto.set(false);
        this.resultado.set('SIN_CONEXION');
      }
    });
  }
}
