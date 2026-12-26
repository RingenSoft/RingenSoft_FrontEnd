import { Component, OnInit, OnDestroy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService, Temporada } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { TemporadaComponent } from '../../components/temporada/temporada';
import { ESPECIES } from '../../constants/app.constants';
import { AlertaBadgeService } from '../../services/alerta-badge.service';

interface CondicionPuerto {
  id:       string;
  nombre:   string;
  lat:      number;
  lon:      number;
  cargando: boolean;
  error:    boolean;
  datos:    any;
}

@Component({
  selector: 'app-condiciones',
  standalone: true,
  imports: [CommonModule, SidebarComponent, FormsModule, RouterLink, TemporadaComponent],
  templateUrl: 'condiciones.html',
})
export class CondicionesComponent implements OnInit, OnDestroy {

  puertos:              CondicionPuerto[] = [];
  especieSeleccionada = 'ANCHOVETA';
  readonly especies   = ESPECIES;
  cargandoTotal       = true;
  completados         = 0;
  ordenarPor: 'nivel' | 'fishscore' = 'nivel';
  ultimaActualizacion = '';
  temporada: Temporada | null = null;
  private timerActualizacion: ReturnType<typeof setInterval> | undefined;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private api: ApiService,
    private cdr: ChangeDetectorRef,
    private alertaBadge: AlertaBadgeService,
  ) {}

  ngOnInit() {
    this.cargarPuertosYCondiciones();
    this.cargarTemporada();
    this.timerActualizacion = setInterval(() => this.cargarCondiciones(), 5 * 60 * 1000);
  }

  ngOnDestroy() {
    if (this.timerActualizacion) clearInterval(this.timerActualizacion);
  }

  cargarPuertosYCondiciones() {
    this.api.getPuertos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.puertos = (data.puertos || []).map(p => ({
          id:       p.id,
          nombre:   p.nombre,
          lat:      p.lat,
          lon:      p.lon,
          cargando: true,
          error:    false,
          datos:    null,
        }));
        this.cdr.detectChanges();
        this.cargarCondiciones();
      }
    });
  }

  cambiarEspecie(especie: string) {
    this.especieSeleccionada = especie;
    this.puertos.forEach(p => { p.datos = null; });
    this.cargarCondiciones();
    this.cargarTemporada();
  }

  private cargarTemporada() {
    this.temporada = null;
    this.api.getTemporadas({ especie: this.especieSeleccionada })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(r => { this.temporada = r.temporadas[0]; this.cdr.detectChanges(); });
  }

  private alTerminarPuerto(puerto: CondicionPuerto) {
    puerto.cargando = false;
    this.completados++;
    if (this.completados === this.puertos.length) {
      this.cargandoTotal = false;
      this.alertaBadge.alertasRojas.set(this.resumen.rojos);
      this.ultimaActualizacion = new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    }
    this.cdr.detectChanges();
  }

  /** Al refrescar se dejan a la vista los datos anteriores hasta que llegan los nuevos. */
  cargarCondiciones() {
    this.completados   = 0;
    this.cargandoTotal = true;
    this.puertos.forEach(p => { p.cargando = !p.datos; p.error = false; });
    this.cdr.detectChanges();

    this.puertos.forEach(puerto => {
      this.api.getCondiciones(puerto.lat, puerto.lon, this.especieSeleccionada)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (d: any) => { puerto.datos = d; this.alTerminarPuerto(puerto); },
          error: () => { puerto.error = !puerto.datos; this.alTerminarPuerto(puerto); }
        });
    });
  }

  get puertosOrdenados(): CondicionPuerto[] {
    const orden: Record<string, number> = { ROJO: 0, SIN_DATOS: 1, AMARILLO: 2, VERDE: 3 };
    return [...this.puertos].sort((a, b) => {
      if (this.ordenarPor === 'nivel') {
        const dif = (orden[a.datos?.clima?.alerta?.nivel] ?? 4) - (orden[b.datos?.clima?.alerta?.nivel] ?? 4);
        if (dif) return dif;
      }
      const sa = a.datos?.fish_score_preliminar ?? -1;
      const sb = b.datos?.fish_score_preliminar ?? -1;
      return sb - sa;
    });
  }

  get resumen() {
    const conDatos   = this.puertos.filter(p => p.datos);
    const verdes     = conDatos.filter(p => p.datos.clima?.alerta?.nivel === 'VERDE').length;
    const amarillos  = conDatos.filter(p => p.datos.clima?.alerta?.nivel === 'AMARILLO').length;
    const rojos      = conDatos.filter(p => p.datos.clima?.alerta?.nivel === 'ROJO').length;
    const scores     = conDatos.map(p => p.datos.fish_score_preliminar ?? 0);
    const mejorFishScore = scores.length ? Math.max(...scores) : 0;
    return { verdes, amarillos, rojos, mejorFishScore };
  }

  colorScore(score: number): string {
    return score >= 70 ? 'var(--accent-green)' : score >= 45 ? 'var(--accent-amber)' : 'var(--accent-red)';
  }
}
