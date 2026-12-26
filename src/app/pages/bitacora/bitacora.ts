import { ChangeDetectorRef, Component, OnInit, signal, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AlertaBadgeService } from '../../services/alerta-badge.service';
import { ApiService, RutaHistorial } from '../../services/api.service';
import { ESPECIES } from '../../constants/app.constants';
import { textoError } from '../../utils/texto-error';

const FORM_VACIO = {
  id_ruta:        null as number | null,
  especie:        ESPECIES[0] as string,
  kilos:          0,
  zona_nombre:    '',
  precio_kg:      0,
  condicion_mar:  '',
  notas:          '',
  id_embarcacion: '',
};

@Component({
  selector: 'app-bitacora',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SidebarComponent],
  templateUrl: 'bitacora.html'
})
export class BitacoraComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly especies = ESPECIES;

  // Estado
  cargando    = signal(true);
  enviando    = signal(false);
  mostrarForm = signal(false);

  // Datos
  entradas: any[] = [];
  resumen: any = null;
  total = 0;
  pagina = 1;
  readonly limite = 15;

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly avisos = inject(AlertaBadgeService);
  private readonly ruta = inject(ActivatedRoute);

  // Filtros
  especieFiltro = '';

  // Formulario nueva entrada
  form = { ...FORM_VACIO };
  embarcaciones: any[] = [];
  rutasPendientes: RutaHistorial[] = [];
  rutaDelEnlace: number | null = null;
  mensajeOk = '';
  mensajeError = '';

  ngOnInit(): void {
    this.cargarDatos();
    this.cargarEmbarcaciones();
    this.cargarRutasPendientes();

    // Inicio y Reportes abren aquí el registro: ?regreso=1 o ?ruta=ID&especie=X&kilos=N
    const p = this.ruta.snapshot.queryParamMap;
    const idRuta = Number(p.get('ruta')) || null;
    if (idRuta || p.has('regreso')) {
      this.form = {
        ...FORM_VACIO, id_ruta: idRuta,
        especie: p.get('especie') || FORM_VACIO.especie, kilos: Number(p.get('kilos')) || 0,
      };
      this.rutaDelEnlace = idRuta;
      this.mostrarForm.set(true);
    }
  }

  cargarRutasPendientes(): void {
    this.api.getHistorialPendientes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => { this.rutasPendientes = r.rutas; this.avisos.regresosPendientes.set(r.rutas.length); this.cdr.markForCheck(); },
        error: () => {},
      });
  }

  abrirForm(): void {
    this.form = { ...FORM_VACIO };
    this.mensajeError = '';
    this.mostrarForm.set(true);
  }

  registrarRegreso(r: RutaHistorial): void {
    this.abrirForm();
    this.form.id_ruta = r.id;
    this.alElegirRuta();
  }

  /** La especie y el barco salen de la ruta elegida. */
  alElegirRuta(): void {
    const r = this.rutasPendientes.find(x => x.id === this.form.id_ruta);
    if (!r) return;
    this.form.especie = r.especie || this.form.especie;
    this.form.id_embarcacion = r.id_embarcacion || '';
  }

  get rutaDelEnlaceFalta(): boolean {
    return !!this.rutaDelEnlace && !this.rutasPendientes.some(r => r.id === this.rutaDelEnlace);
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.api.getBitacora(this.pagina, this.limite, this.especieFiltro || undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.entradas = res.capturas ?? [];
          this.total    = res.total ?? 0;
          this.cargando.set(false);
        },
        error: () => this.cargando.set(false)
      });

    this.api.getBitacoraResumen()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: r => { this.resumen = r; this.cdr.markForCheck(); }, error: () => {} });
  }

  cargarEmbarcaciones(): void {
    this.api.getEmbarcaciones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: e => { this.embarcaciones = e; this.cdr.markForCheck(); }, error: () => {} });
  }

  aplicarFiltro(): void {
    this.pagina = 1;
    this.cargarDatos();
  }

  cambiarPagina(delta: number): void {
    const maxPag = Math.ceil(this.total / this.limite);
    const nueva = this.pagina + delta;
    if (nueva < 1 || nueva > maxPag) return;
    this.pagina = nueva;
    this.cargarDatos();
  }

  guardarEntrada(): void {
    const minimo = this.form.id_ruta ? 0 : 0.1;   // se puede volver de una ruta sin captura
    if (!this.form.especie || this.form.kilos === null || this.form.kilos < minimo) {
      this.mensajeError = 'Completa especie y kilos';
      return;
    }
    this.enviando.set(true);
    this.mensajeError = '';
    const datos: any = {
      id_ruta:       this.form.id_ruta ?? undefined,
      especie:       this.form.especie,
      kilos:         this.form.kilos,
      zona_nombre:   this.form.zona_nombre  || undefined,
      precio_kg:     this.form.precio_kg    || undefined,
      condicion_mar: this.form.condicion_mar || undefined,
      notas:         this.form.notas        || undefined,
      id_embarcacion:this.form.id_embarcacion || undefined
    };
    this.api.crearEntradaBitacora(datos)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.enviando.set(false);
          this.mensajeOk = 'Captura registrada';
          this.mostrarForm.set(false);
          this.form = { ...FORM_VACIO };
          this.cargarRutasPendientes();
          this.pagina = 1;
          this.cargarDatos();
          setTimeout(() => { this.mensajeOk = ''; this.cdr.markForCheck(); }, 3500);
        },
        error: err => {
          this.enviando.set(false);
          this.mensajeError = textoError(err, 'Error al guardar. Intenta de nuevo.');
        }
      });
  }

  eliminarEntrada(e: any): void {
    if (!confirm(`¿Eliminar la captura de ${e.kilos} kg de ${e.especie}?`)) return;
    this.api.eliminarEntradaBitacora(e.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.entradas.length === 1 && this.pagina > 1) this.pagina--;
        this.cargarDatos();
        this.cargarRutasPendientes();
      });
  }

  get totalPaginas(): number { return Math.max(1, Math.ceil(this.total / this.limite)); }

  condicionColor(cond: string): string {
    if (!cond) return 'var(--text-label)';
    const c = cond.toUpperCase();
    if (c === 'BUENA' || c === 'CALMA') return 'var(--accent-green)';
    if (c === 'MODERADA') return 'var(--accent-amber)';
    return 'var(--accent-red)';
  }
}
