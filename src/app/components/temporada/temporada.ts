import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { EstadoTemporada, Temporada } from '../../services/api.service';

const ESTADOS: Record<EstadoTemporada, { titulo: string; color: string }> = {
  CERRADA: { titulo: 'Pesca cerrada', color: 'var(--accent-red)' },
  CUOTA: { titulo: 'Permitida con cuota', color: 'var(--accent-green)' },
  EXPLORATORIA: { titulo: 'Solo pesca exploratoria', color: 'var(--accent-amber)' },
  SIN_CONFIRMAR: { titulo: 'Temporada sin confirmar', color: 'var(--accent-amber)' },
};

/** Situación legal de una especie, siempre con enlace a su norma. */
@Component({
  selector: 'app-temporada',
  standalone: true,
  imports: [DatePipe],
  template: `
    @if (temporada(); as t) {
      <div
        class="rounded px-3 py-2 text-xs leading-snug"
        [style.border]="'1px solid color-mix(in srgb, ' + estados[t.estado].color + ' 35%, transparent)'"
        [style.background]="'color-mix(in srgb, ' + estados[t.estado].color + ' 8%, var(--bg-surface))'"
      >
        <p class="font-bold" [style.color]="estados[t.estado].color">
          {{ t.especie }}: {{ estados[t.estado].titulo }}
        </p>
        <p class="mt-0.5" style="color:var(--text-secondary);">{{ t.detalle || t.mensaje }}</p>
        <p class="mt-1 text-[11px]" style="color:var(--text-label);">
          @if (t.hasta) {
            Hasta el {{ t.hasta | date: 'dd/MM/yyyy' }} ·
          }
          <a [href]="t.url" target="_blank" rel="noopener" class="underline" style="color:var(--accent-cyan);">{{
            t.norma || 'Ver vedas en PRODUCE'
          }}</a>
          · revisado el {{ t.revisado | date: 'dd/MM/yyyy' }}
        </p>
        @if (t.calendario_vencido) {
          <p class="mt-1 text-[11px] font-bold" style="color:var(--accent-amber);">
            Este calendario lleva más de un mes sin revisarse: confirma en PRODUCE.
          </p>
        }
      </div>
    }
  `,
})
export class TemporadaComponent {
  readonly temporada = input<Temporada | null>(null);
  protected readonly estados = ESTADOS;
}
