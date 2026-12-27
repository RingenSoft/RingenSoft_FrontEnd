import {
  Component, OnInit, OnDestroy, ChangeDetectorRef,
  AfterViewInit, ElementRef, ViewChild, DestroyRef, effect, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { ESPECIES } from '../../constants/app.constants';
import type { Chart } from 'chart.js';
import { graficoEspecies, graficoRutas } from '../../utils/graficos';
import { ThemeService } from '../../services/theme.service';
import { fechaLocal } from '../../utils/fechas';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, SidebarComponent, FormsModule, RouterLink],
  templateUrl: 'reportes.html',
})
export class ReportesComponent implements OnInit, OnDestroy, AfterViewInit {

  @ViewChild('chartEspecies')   chartEspeciesRef!: ElementRef;
  @ViewChild('chartDistancias') chartDistanciasRef!: ElementRef;

  estadisticas: any  = null;
  historial:    any[] = [];
  cargando           = true;
  hoy                = new Date();
  errorExport        = '';
  estadoML: any      = null;
  mlEntrenando       = false;
  mlMensaje          = '';
  private charts: Chart[] = [];

  filtroEspecie    = '';
  filtroFechaDesde = '';
  filtroFechaHasta = '';

  readonly especies = ESPECIES;

  private readonly destroyRef = inject(DestroyRef);
  private readonly theme      = inject(ThemeService);

  constructor(private api: ApiService, private cdr: ChangeDetectorRef) {
    effect(() => { this.theme.tema(); this.charts.forEach(c => c.update()); });
  }

  ngOnInit()        { this.cargarDatos(); this.cargarEstadoML(); }
  ngAfterViewInit() {}
  ngOnDestroy()     { this.charts.forEach(c => c.destroy()); }

  cargarDatos() {
    this.cargando = true;
    this.api.getEstadisticas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: any) => {
          this.estadisticas = data;
          this.historial    = data.ultimas_rutas || [];
          this.cargando     = false;
          this.cdr.detectChanges();
          setTimeout(() => this.iniciarGraficos(), 300);
        },
        error: () => { this.cargando = false; this.cdr.detectChanges(); }
      });
  }

  // ---- Modelo de captura ----
  private cargarEstadoML() {
    this.api.mlEstado().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (m: any) => { this.estadoML = m; this.cdr.detectChanges(); },
      error: () => {},
    });
  }

  entrenarML() {
    this.mlEntrenando = true;
    this.api.mlEntrenar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r: any) => {
        this.mlEntrenando = false;
        this.mlMensaje    = r.mensaje;
        this.cdr.detectChanges();
        this.cargarEstadoML();
      },
      error: () => { this.mlEntrenando = false; this.cdr.detectChanges(); },
    });
  }

  get historialFiltrado(): any[] {
    return this.historial.filter(r => {
      if (this.filtroEspecie && r.especie !== this.filtroEspecie) return false;
      if (this.filtroFechaDesde && new Date(r.fecha) < new Date(this.filtroFechaDesde)) return false;
      if (this.filtroFechaHasta && new Date(r.fecha) > new Date(this.filtroFechaHasta + 'T23:59:59')) return false;
      return true;
    });
  }

  get filtrosActivos(): boolean {
    return !!(this.filtroEspecie || this.filtroFechaDesde || this.filtroFechaHasta);
  }

  limpiarFiltros() {
    this.filtroEspecie    = '';
    this.filtroFechaDesde = '';
    this.filtroFechaHasta = '';
  }

  iniciarGraficos() {
    this.charts.forEach(c => c.destroy());
    this.charts = [];
    if (!this.estadisticas) return;
    this.crearGraficoEspecies();
    this.crearGraficoDistancias();
  }

  crearGraficoEspecies() {
    if (!this.chartEspeciesRef || !this.estadisticas?.por_especie?.length) return;
    const datos = this.estadisticas.por_especie;
    this.charts.push(graficoEspecies(this.chartEspeciesRef.nativeElement, datos));
  }

  crearGraficoDistancias() {
    if (!this.chartDistanciasRef || !this.historial.length) return;
    const ultimas = this.historial.slice(0, 10).reverse();
    this.charts.push(graficoRutas(this.chartDistanciasRef.nativeElement, ultimas));
  }

  exportarPDF() {
    window.print();
  }

  exportarCSV() {
    const filas = this.historialFiltrado;
    if (!filas.length) {
      this.errorExport = 'No hay datos para exportar.';
      setTimeout(() => { this.errorExport = ''; this.cdr.detectChanges(); }, 3000);
      this.cdr.detectChanges();
      return;
    }

    const encabezado = [
      'ID', 'Fecha', 'Especie', 'Distancia (km)', 'Tiempo (h)',
      'Carga Est. (TM)', 'Captura Real (TM)', 'FishScore', 'Olas (m)', 'Temp. Mar (°C)'
    ];
    const rows = filas.map((r: any) => [
      r.id,
      r.fecha ? new Date(r.fecha).toLocaleDateString('es-PE') : '',
      r.especie  || '',
      r.distancia ?? '',
      r.tiempo_horas ?? '',
      r.carga        ?? '',
      r.captura_real ?? '',
      r.fish_score   ?? '',
      r.olas         ?? '',
      r.temp_mar     ?? '',
    ]);

    const csv = [encabezado, ...rows]
      .map(row => row.map((v: any) => `"${v}"`).join(','))
      .join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href     = url;
    link.download = `fishroute_historial_${fechaLocal()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  formatFecha(iso: string): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });
  }

}
