import { Injectable, signal } from '@angular/core';

/** Contadores que se ven sobre la barra de navegación. */
@Injectable({ providedIn: 'root' })
export class AlertaBadgeService {
  readonly alertasRojas = signal(0);
  readonly regresosPendientes = signal(0);
  /** null hasta que se consulta; solo para administradores. */
  readonly solicitudesNuevas = signal<number | null>(null);
}
