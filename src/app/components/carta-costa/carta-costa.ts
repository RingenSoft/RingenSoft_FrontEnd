import { Component } from '@angular/core';
import { COSTA_PERU, proyectar } from '../../constants/costa';
import { PUERTOS_COORDS } from '../../constants/app.constants';

/** Puertos con nombre visible; el resto se dibuja solo como punto. */
const ROTULADOS: Record<string, string> = {
  PAITA: 'Paita',
  SALAVERRY: 'Salaverry',
  CHIMBOTE: 'Chimbote',
  HUACHO: 'Huacho',
  CALLAO: 'Callao',
  PISCO: 'Pisco',
  ATICO: 'Atico',
  ILO: 'Ilo',
};

/**
 * Carta náutica nocturna del litoral peruano para Login y Registro.
 * Los colores van fijos a propósito: el panel se ve igual en ambos temas.
 */
@Component({
  selector: 'app-carta-costa',
  standalone: true,
  template: `
    <svg viewBox="25 40 580 745" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-400" y="-100" width="1500" height="1100" fill="#060E1C" />
      <g fill="none" stroke-linejoin="round">
        <path [attr.d]="costa" stroke="#0A1729" stroke-width="250" />
        <path [attr.d]="costa" stroke="#0E2038" stroke-width="150" />
        <path [attr.d]="costa" stroke="#142C4A" stroke-width="70" />
        <path [attr.d]="costa" stroke="#1C3C60" stroke-width="24" />
      </g>
      <g stroke="#E0EEF8" stroke-opacity=".13" stroke-width=".6">
        @for (g of paralelos; track g) {
          <line x1="-400" x2="1100" [attr.y1]="g * 40" [attr.y2]="g * 40" />
        }
        @for (x of meridianos; track x) {
          <line y1="-100" y2="1000" [attr.x1]="x" [attr.x2]="x" />
        }
      </g>
      <path [attr.d]="costa + 'L1100 920L1100 -45Z'" fill="#29271C" />
      <path class="trazo" [attr.d]="costa" pathLength="1" />
      <path class="ruta" [attr.d]="ruta" pathLength="1" />
      @for (p of puertos; track p.id) {
        <circle [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="p.nombre ? 2.6 : 1.5" fill="#E0EEF8" />
        @if (p.nombre) {
          <text [attr.x]="p.x + 8" [attr.y]="p.y + 3.5">{{ p.nombre }}</text>
        }
      }
    </svg>
  `,
  styles: `
    :host { position: absolute; inset: 0; pointer-events: none; }
    svg { width: 100%; height: 100%; display: block; }
    text { font: 500 11px 'Atkinson Hyperlegible Next', sans-serif; fill: #d8cfa8; }
    .trazo {
      fill: none; stroke: #d8cfa8; stroke-width: 1.3; stroke-dasharray: 1;
      animation: trazar 1.8s cubic-bezier(.4, 0, .2, 1) both;
    }
    .ruta {
      fill: none; stroke: #ff6fae; stroke-width: 1.8; stroke-linejoin: round; stroke-dasharray: 1;
      animation: trazar 1.2s 1.3s ease-out both;
    }
    @keyframes trazar { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
    @media (prefers-reduced-motion: reduce) { .trazo, .ruta { animation: none; } }
  `,
})
export class CartaCostaComponent {
  readonly costa = COSTA_PERU;
  readonly paralelos = [5, 10, 15];
  readonly meridianos = [-85, -80, -75].map((lon) => proyectar(0, lon)[0]);

  readonly puertos = Object.entries(PUERTOS_COORDS).map(([id, [lat, lon]]) => {
    const [x, y] = proyectar(lat, lon);
    return { id, x, y, nombre: ROTULADOS[id] };
  });

  /** Ruta de ejemplo: sale de Chimbote, recorre cuatro zonas y vuelve. */
  readonly ruta =
    'M' +
    [[-9.07, -78.59], [-9.5, -79.5], [-10.3, -80.1], [-11.0, -79.6], [-10.5, -78.8], [-9.07, -78.59]]
      .map(([lat, lon]) => proyectar(lat, lon).join(' '))
      .join('L');
}
