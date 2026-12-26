import { DecimalPipe } from '@angular/common';
import {
  AfterViewInit, Component, DestroyRef, ElementRef, OnDestroy, computed, inject, input, signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';
import { TemporadaComponent } from '../../components/temporada/temporada';
import {
  CHART_COLORS, DEFAULT_ESPECIE, DEFAULT_PUERTO, ESPECIES, PUERTOS_COORDS, nombrePuerto,
} from '../../constants/app.constants';
import { ApiService, AsignacionFlota, Embarcacion, RepartoFlota } from '../../services/api.service';
import { AuthService } from '../../services/auth';
import { agregarCapasBase, iconoNumero, iconoPuerto } from '../../utils/mapa-base';
import { textoError } from '../../utils/texto-error';

/** Reparte las mejores zonas entre varios barcos y dibuja la ruta de cada uno. */
@Component({
  selector: 'app-reparto-flota',
  standalone: true,
  imports: [DecimalPipe, FormsModule, TemporadaComponent],
  templateUrl: './reparto-flota.html',
})
export class RepartoFlotaComponent implements AfterViewInit, OnDestroy {
  readonly embarcaciones = input.required<Embarcacion[]>();

  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lienzo = viewChild.required<ElementRef<HTMLElement>>('lienzo');

  readonly especies = ESPECIES;
  readonly puertos = Object.keys(PUERTOS_COORDS).map((id) => ({ id, nombre: nombrePuerto(id) }));

  form = {
    id_puerto: PUERTOS_COORDS[this.auth.getZonaHabitual()] ? this.auth.getZonaHabitual() : DEFAULT_PUERTO,
    especie: DEFAULT_ESPECIE as string,
    combustible_pct: 0.8,
  };
  private readonly excluidos = signal<ReadonlySet<string>>(new Set());
  readonly disponibles = computed(() =>
    this.embarcaciones().filter((b) => b.estado !== 'MANTENIMIENTO'),
  );
  readonly elegidos = computed(() =>
    this.disponibles().filter((b) => !this.excluidos().has(b.id_embarcacion)),
  );

  readonly calculando = signal(false);
  readonly error = signal('');
  readonly resultado = signal<RepartoFlota | null>(null);

  private mapa?: L.Map;
  private capa?: L.LayerGroup;
  // La altura del contenedor llega después que el componente (Tailwind por CDN)
  private readonly alCambiarTamano = new ResizeObserver(() => this.mapa?.invalidateSize());

  ngAfterViewInit() {
    this.mapa = L.map(this.lienzo().nativeElement).setView(PUERTOS_COORDS[this.form.id_puerto], 7);
    agregarCapasBase(this.mapa);
    this.capa = L.layerGroup().addTo(this.mapa);
    this.alCambiarTamano.observe(this.lienzo().nativeElement);
  }

  ngOnDestroy() {
    this.alCambiarTamano.disconnect();
    this.mapa?.remove();
  }

  colorBarco(indice: number): string {
    return CHART_COLORS[indice % CHART_COLORS.length];
  }

  alternar(id: string) {
    this.excluidos.update((antes) => {
      const despues = new Set(antes);
      if (!despues.delete(id)) despues.add(id);
      return despues;
    });
  }

  estaElegido(id: string): boolean {
    return !this.excluidos().has(id);
  }

  repartir() {
    this.calculando.set(true);
    this.error.set('');
    this.resultado.set(null);
    this.capa?.clearLayers();
    this.api
      .optimizarFlota({ ...this.form, id_embarcaciones: this.elegidos().map((b) => b.id_embarcacion) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.calculando.set(false);
          if (res.status !== 'OK') {
            this.error.set(res.mensaje || res.alerta?.mensaje || 'No se puede salir con estas condiciones.');
            return;
          }
          this.resultado.set(res);
          this.dibujar(res.asignaciones);
        },
        error: (err) => {
          this.calculando.set(false);
          this.error.set(textoError(err, 'No se pudieron repartir las zonas. Inténtalo de nuevo.'));
        },
      });
  }

  private dibujar(asignaciones: AsignacionFlota[]) {
    const puerto = PUERTOS_COORDS[this.form.id_puerto];
    const limites = L.latLngBounds([puerto]);
    L.marker(puerto, { icon: iconoPuerto(nombrePuerto(this.form.id_puerto)) }).addTo(this.capa!);
    asignaciones.forEach((a, i) => {
      if (!a.resultado) return;
      const puntos = a.resultado.ruta.map((n) => [n.lat, n.lon] as [number, number]);
      L.polyline(puntos, { color: this.colorBarco(i), weight: 3 }).addTo(this.capa!);
      a.resultado.ruta.forEach((n, orden) => {
        limites.extend([n.lat, n.lon]);
        if (n.tipo !== 'ZONA_PESCA') return;
        const popup = document.createElement('span');
        popup.textContent = `${a.nombre} · zona ${orden} · FishScore ${n.fish_score}`;
        L.marker([n.lat, n.lon], { icon: iconoNumero(orden, this.colorBarco(i)) })
          .bindPopup(popup)
          .addTo(this.capa!);
      });
    });
    this.mapa?.fitBounds(limites, { padding: [40, 40] });
  }
}
