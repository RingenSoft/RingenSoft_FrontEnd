import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { nombrePuerto } from '../../constants/app.constants';
import { enlaceWhatsapp } from '../../constants/contacto';
import { AlertaBadgeService } from '../../services/alerta-badge.service';
import { ApiService, SolicitudContacto } from '../../services/api.service';

/** Personas que pidieron una demostración desde la página pública. Solo administradores. */
@Component({
  selector: 'app-solicitudes',
  standalone: true,
  imports: [DatePipe, SidebarComponent],
  templateUrl: 'solicitudes.html',
})
export class SolicitudesComponent {
  private readonly api = inject(ApiService);
  private readonly avisos = inject(AlertaBadgeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly solicitudes = signal<SolicitudContacto[]>([]);
  readonly cargando = signal(true);
  readonly nombrePuerto = nombrePuerto;

  constructor() {
    this.api
      .getSolicitudes()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (s) => {
          this.actualizar(s);
          this.cargando.set(false);
        },
        error: () => this.cargando.set(false),
      });
  }

  whatsapp(s: SolicitudContacto): string {
    return enlaceWhatsapp(s.telefono, `Hola ${s.nombre}, te escribo de FishRoute por la demostración que pediste.`);
  }

  /** Mensaje con el enlace de registro, que no se anuncia: lo recibe quien contrata. */
  enviarAcceso(s: SolicitudContacto): string {
    return enlaceWhatsapp(
      s.telefono,
      `Hola ${s.nombre}, ya puedes crear tu cuenta de FishRoute aquí: ${location.origin}/registro`,
    );
  }

  cambiarEstado(s: SolicitudContacto, evento: Event): void {
    const select = evento.target as HTMLSelectElement;
    const estado = select.value as SolicitudContacto['estado'];
    this.api
      .actualizarSolicitud(s.id, estado)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.actualizar(this.solicitudes().map((x) => (x.id === s.id ? { ...x, estado } : x))),
        error: () => (select.value = s.estado),
      });
  }

  eliminar(s: SolicitudContacto): void {
    if (!confirm(`¿Eliminar los datos de ${s.nombre}? No se puede deshacer.`)) return;
    this.api
      .eliminarSolicitud(s.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.actualizar(this.solicitudes().filter((x) => x.id !== s.id)),
        error: () => {}, // el aviso global ya lo muestra
      });
  }

  private actualizar(lista: SolicitudContacto[]): void {
    this.solicitudes.set(lista);
    this.avisos.solicitudesNuevas.set(lista.filter((s) => s.estado === 'NUEVA').length);
  }
}
