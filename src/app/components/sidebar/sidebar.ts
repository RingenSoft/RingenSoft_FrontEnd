import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth';
import { AlertaBadgeService } from '../../services/alerta-badge.service';
import { ThemeService } from '../../services/theme.service';
import { COSTA_BORDE } from '../../constants/costa';

interface Seccion {
  texto: string;
  ruta: string;
  /** Otras rutas que pertenecen a la misma sección (se ven como pestañas dentro de ella). */
  incluye?: string[];
  trazos: string[];
  /** En el celular va dentro de "Más". */
  secundaria?: boolean;
}

const SECCIONES: Seccion[] = [
  { texto: 'Carta', ruta: '/mapa', trazos: ['M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z', 'M9 3v15M15 6v15'] },
  {
    texto: 'Puertos', ruta: '/condiciones',
    trazos: ['M12 3a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z', 'M12 8v13M4 13a8 8 0 0 0 16 0M8 11h8'],
  },
  { texto: 'Salidas', ruta: '/planificador', trazos: ['M4 5h16v16H4z', 'M4 10h16M8 3v4M16 3v4'] },
  {
    texto: 'Bitácora', ruta: '/bitacora', incluye: ['/reportes'],
    trazos: ['M5 4h14v17H7a2 2 0 0 1-2-2z', 'M9 9h6M9 13h6'],
  },
  { texto: 'Flota', ruta: '/flota', secundaria: true, trazos: ['M3 15h18l-3 6H6z', 'M12 3v12M12 4l6 8h-6'] },
  {
    texto: 'Comunidad', ruta: '/zona-pescadores', incluye: ['/rankings'], secundaria: true,
    trazos: ['M9 4a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z', 'M2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a7 7 0 0 1 4 6'],
  },
];

/** Navegación: barra angosta en escritorio, pestañas abajo en el celular. */
@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: 'sidebar.html',
  styleUrl: 'sidebar.css',
})
export class SidebarComponent {
  readonly theme = inject(ThemeService);
  readonly avisos = inject(AlertaBadgeService);
  private readonly auth = inject(AuthService);
  readonly esAdmin = this.auth.esAdmin();

  readonly costa = COSTA_BORDE;
  readonly secciones = SECCIONES;
  readonly menuAbierto = signal(false);
  readonly nombre = localStorage.getItem('usuario') || 'Usuario';
  readonly iniciales = this.nombre
    .split(' ')
    .map((n) => n[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2);

  constructor() {
    if (!this.esAdmin || this.avisos.solicitudesNuevas() !== null) return;
    this.avisos.solicitudesNuevas.set(0);   // la barra se crea en cada página: se consulta una sola vez
    inject(ApiService).getSolicitudes().pipe(takeUntilDestroyed()).subscribe({
      next: (s) => this.avisos.solicitudesNuevas.set(s.filter((x) => x.estado === 'NUEVA').length),
      error: () => {},
    });
  }

  pendientes(s: Seccion): number {
    if (s.ruta === '/bitacora') return this.avisos.regresosPendientes();
    return s.ruta === '/condiciones' ? this.avisos.alertasRojas() : 0;
  }

  enSeccion(s: Seccion): boolean {
    return !!s.incluye?.some((r) => location.pathname.startsWith(r));
  }

  logout(): void {
    this.auth.logout();
  }
}
