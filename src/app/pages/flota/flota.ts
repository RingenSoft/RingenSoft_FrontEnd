import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ApiService, Mantenimiento } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { RepartoFlotaComponent } from './reparto-flota';
import { fechaLocal } from '../../utils/fechas';

@Component({
  selector: 'app-flota',
  standalone: true,
  imports: [CommonModule, SidebarComponent, FormsModule, RepartoFlotaComponent],
  templateUrl: 'flota.html',
  styleUrl: 'flota.css'
})
export class FlotaComponent implements OnInit {

  readonly ANIO_MIN = 1950;
  readonly ANIO_MAX = new Date().getFullYear();

  tabActiva: 'embarcaciones' | 'reparto' | 'mantenimiento' = 'embarcaciones';

  embarcaciones: any[] = [];
  cargando      = true;
  mensaje       = '';
  errorMsg      = '';
  mostrarFormulario = false;

  nuevoBarco = {
    nombre:             '',
    capacidad_bodega:   15,
    velocidad_promedio: 10,
    consumo_hora:       20,
    autonomia_horas:    24,
    material_casco:     'FIBRA',
    tipo_motor:         'DIESEL',
    tripulacion_max:    6,
    anio_fabricacion:   2018
  };

  editandoBarco: any = null;
  barcoEditado: any  = {};

  historialModalBarco: any = null;
  historialBarco: any[]    = [];
  cargandoHistorial        = false;

  mantenimientos: Mantenimiento[] = [];
  mostrarFormMant = false;
  readonly guardando = signal(false);   // evita duplicados si se pulsa dos veces

  nuevoMant = {
    id_embarcacion:   '',
    fecha:            fechaLocal(),
    tipo:             'PREVENTIVO',
    descripcion:      '',
    costo:            0,
    proxima_revision: ''
  };

  tiposMantenimiento = ['PREVENTIVO', 'CORRECTIVO', 'MOTOR', 'CASCO', 'ELECTRONICA', 'COMBUSTIBLE', 'PINTURA'];

  private readonly destroyRef = inject(DestroyRef);

  constructor(private api: ApiService, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.cargarFlota();
    this.cargarMantenimientos();
  }

  // DestroyRef maneja limpieza de observables vía takeUntilDestroyed

  private mostrarMensaje(texto: string, esError = false) {
    if (esError) {
      this.errorMsg = texto;
      setTimeout(() => { this.errorMsg = ''; this.cdr.detectChanges(); }, 4000);
    } else {
      this.mensaje = texto;
      setTimeout(() => { this.mensaje = ''; this.cdr.detectChanges(); }, 3000);
    }
    this.cdr.detectChanges();
  }

  // ========================
  // Embarcaciones
  // ========================

  cargarFlota() {
    this.cargando = true;
    this.cdr.detectChanges();
    this.api.getEmbarcaciones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.embarcaciones = data;
          this.cargando = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.cargando = false;
          this.cdr.detectChanges();
        }
      });
  }

  private validarBarco(barco: typeof this.nuevoBarco): string | null {
    if (!barco.nombre.trim())                                          return 'El nombre es obligatorio';
    if (barco.capacidad_bodega   < 1)                                  return 'La capacidad debe ser al menos 1 TM';
    if (barco.velocidad_promedio < 1 || barco.velocidad_promedio > 50) return 'La velocidad debe estar entre 1 y 50 nudos';
    if (barco.consumo_hora       < 1)                                  return 'El consumo debe ser al menos 1 L/h';
    if (barco.autonomia_horas    < 1 || barco.autonomia_horas > 240)   return 'La autonomía debe estar entre 1 y 240 horas';
    if (barco.tripulacion_max    < 1 || barco.tripulacion_max > 100)   return 'La tripulación debe estar entre 1 y 100';
    if (barco.anio_fabricacion < this.ANIO_MIN || barco.anio_fabricacion > this.ANIO_MAX)
      return `El año debe estar entre ${this.ANIO_MIN} y ${this.ANIO_MAX}`;
    return null;
  }

  registrarBarco() {
    if (this.guardando()) return;
    const error = this.validarBarco(this.nuevoBarco);
    if (error) { this.mostrarMensaje(error, true); return; }

    this.guardando.set(true);
    this.api.crearEmbarcacion(this.nuevoBarco)
      .pipe(finalize(() => this.guardando.set(false)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.mostrarFormulario = false;
          this.nuevoBarco = { nombre: '', capacidad_bodega: 15, velocidad_promedio: 10, consumo_hora: 20, autonomia_horas: 24, material_casco: 'FIBRA', tipo_motor: 'DIESEL', tripulacion_max: 6, anio_fabricacion: 2018 };
          this.cargarFlota();
          this.mostrarMensaje(`¡${res.nombre} registrado correctamente!`);
        },
        error: () => this.mostrarMensaje('Error al registrar embarcación.', true)
      });
  }

  abrirPestana(pestana: typeof this.tabActiva) {
    this.cerrarCajones();
    this.tabActiva = pestana;
  }

  cerrarCajones() {
    this.mostrarFormulario   = false;
    this.mostrarFormMant     = false;
    this.editandoBarco       = null;
    this.historialModalBarco = null;
  }

  abrirEdicion(barco: any) {
    this.cerrarCajones();
    this.editandoBarco = barco;
    this.barcoEditado  = { ...barco };
  }

  guardarEdicion() {
    if (this.guardando()) return;
    const error = this.validarBarco(this.barcoEditado);
    if (error) { this.mostrarMensaje(error, true); return; }

    this.guardando.set(true);
    this.api.actualizarEmbarcacion(this.editandoBarco.id_embarcacion, this.barcoEditado)
      .pipe(finalize(() => this.guardando.set(false)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.editandoBarco = null;
          this.cargarFlota();
          this.mostrarMensaje(`${this.barcoEditado.nombre} actualizado correctamente`);
        },
        error: () => this.mostrarMensaje('Error al actualizar embarcación.', true)
      });
  }

  eliminarBarco(barco: any) {
    if (!confirm(`¿Eliminar "${barco.nombre}"? Esta acción no se puede deshacer.`)) return;
    this.api.eliminarEmbarcacion(barco.id_embarcacion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.cargarFlota();
          this.mostrarMensaje(`${barco.nombre} eliminado`);
        },
        error: () => this.mostrarMensaje('Error al eliminar embarcación.', true)
      });
  }

  verHistorial(barco: any) {
    this.cerrarCajones();
    this.historialModalBarco = barco;
    this.historialBarco      = [];
    this.cargandoHistorial   = true;
    this.cdr.detectChanges();

    this.api.getHistorialEmbarcacion(barco.id_embarcacion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.historialBarco    = data.rutas || [];
          this.cargandoHistorial = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.cargandoHistorial = false;
          this.cdr.detectChanges();
        }
      });
  }

  cambiarEstado(barco: any, event: Event) {
    const nuevoEstado    = (event.target as HTMLSelectElement).value;
    const estadoAnterior = barco.estado;
    barco.estado = nuevoEstado;
    this.api.cambiarEstadoEmbarcacion(barco.id_embarcacion, nuevoEstado)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.cdr.detectChanges(),
        error: () => {
          barco.estado = estadoAnterior;
          this.mostrarMensaje('Error al cambiar estado.', true);
          this.cdr.detectChanges();
        }
      });
  }

  // ========================
  // Mantenimiento
  // ========================

  cargarMantenimientos() {
    this.api.getMantenimientos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.mantenimientos = data;
          this.cdr.detectChanges();
        },
        error: () => this.cdr.detectChanges()
      });
  }

  agregarMantenimiento() {
    if (this.guardando()) return;
    if (!this.nuevoMant.id_embarcacion) { this.mostrarMensaje('Selecciona una embarcación', true); return; }
    if (!this.nuevoMant.descripcion.trim()) { this.mostrarMensaje('La descripción es obligatoria', true); return; }

    const barco = this.embarcaciones.find(b => b.id_embarcacion === this.nuevoMant.id_embarcacion);
    const payload = {
      ...this.nuevoMant,
      nombre_embarcacion: barco?.nombre ?? this.nuevoMant.id_embarcacion,
    };

    this.guardando.set(true);
    this.api.crearMantenimiento(payload)
      .pipe(finalize(() => this.guardando.set(false)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.nuevoMant = { id_embarcacion: '', fecha: fechaLocal(), tipo: 'PREVENTIVO', descripcion: '', costo: 0, proxima_revision: '' };
          this.mostrarFormMant = false;
          this.cargarMantenimientos();
        },
        error: () => this.mostrarMensaje('Error al registrar mantenimiento.', true)
      });
  }

  eliminarMantenimiento(id: any) {
    if (!confirm('¿Eliminar este registro de mantenimiento?')) return;
    this.api.eliminarMantenimiento(Number(id))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.cargarMantenimientos(),
        error: () => this.mostrarMensaje('Error al eliminar.', true)
      });
  }

  proximasRevisiones(): Mantenimiento[] {
    return this.mantenimientos
      .filter(m => m.proxima_revision != null)
      .sort((a, b) => new Date(a.proxima_revision!).getTime() - new Date(b.proxima_revision!).getTime())
      .slice(0, 5);
  }

  diasParaRevision(fecha: string | null): number {
    if (!fecha) return 999;
    const diff = new Date(fecha).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
}
