import { Component, OnInit, ChangeDetectorRef, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ApiService, Mantenimiento } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { RepartoFlotaComponent } from './reparto-flota';
import { diasHasta, fechaLocal } from '../../utils/fechas';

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
    // Los mismos límites que exige el servidor para calcular la ruta del barco
    if (barco.capacidad_bodega < 0.5 || barco.capacidad_bodega > 500)  return 'La bodega debe estar entre 0.5 y 500 TM';
    if (barco.velocidad_promedio < 1 || barco.velocidad_promedio > 40) return 'La velocidad debe estar entre 1 y 40 nudos';
    if (barco.consumo_hora     < 1   || barco.consumo_hora > 500)      return 'El consumo debe estar entre 1 y 500 L/h';
    if (barco.autonomia_horas    < 2 || barco.autonomia_horas > 240)   return 'La autonomía debe estar entre 2 y 240 horas';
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
    if (!confirm(`¿Eliminar "${barco.nombre}" y sus mantenimientos? No se puede deshacer. Sus rutas y capturas se conservan.`)) return;
    this.api.eliminarEmbarcacion(barco.id_embarcacion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.cargarFlota();
          this.cargarMantenimientos();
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

    this.guardando.set(true);
    this.api.crearMantenimiento(this.nuevoMant)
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
      .filter(m => m.proxima_revision)   // sin fecha llega vacío
      .sort((a, b) => a.proxima_revision!.localeCompare(b.proxima_revision!))
      .slice(0, 5);
  }

  readonly diasHasta = diasHasta;

  textoRevision(fecha: string): string {
    const dias = diasHasta(fecha);
    if (dias < 0) return 'Vencido';
    if (dias === 0) return 'Hoy';
    return dias === 1 ? 'Mañana' : `En ${dias} días`;
  }
}
