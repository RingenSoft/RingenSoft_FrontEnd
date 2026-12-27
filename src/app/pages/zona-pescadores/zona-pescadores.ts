import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService, Avistamiento, Mensaje } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { AuthService } from '../../services/auth';
import { ESPECIES, PUERTOS_COORDS, nombrePuerto } from '../../constants/app.constants';
import { reducirFoto } from '../../utils/foto';
import { textoError } from '../../utils/texto-error';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-zona-pescadores',
  standalone: true,
  imports: [CommonModule, SidebarComponent, FormsModule, RouterLink],
  templateUrl: 'zona-pescadores.html',
  styleUrl: 'zona-pescadores.css'
})
export class ZonaPescadoresComponent implements OnInit, OnDestroy {

  @ViewChild('chatBottom') chatBottomRef!: ElementRef;

  tab: 'avistamientos' | 'chat' =
    inject(ActivatedRoute).snapshot.queryParamMap.get('ver') === 'chat' ? 'chat' : 'avistamientos';

  // --- Avistamientos ---
  avistamientos:    Avistamiento[] = [];
  mostrarFormulario = false;
  cargando          = true;
  enviando          = false;
  errorMsg          = '';
  private votados   = new Set<number>();

  readonly puertos      = Object.keys(PUERTOS_COORDS);
  readonly nombrePuerto = nombrePuerto;

  readonly especies = ESPECIES;

  fotoSeleccionada: File | null = null;
  fotoPreview: string | null = null;

  // --- Chat ---
  mensajes:       Mensaje[] = [];
  cargandoChat    = false;
  enviandoMensaje = false;
  textoMensaje    = '';
  tipoMensaje     = 'GENERAL';
  private miId    = 0;
  private reconexion:    ReturnType<typeof setTimeout> | undefined;
  private pingInterval:  ReturnType<typeof setInterval> | undefined;
  private ws?: WebSocket;

  readonly baseFotos = environment.apiUrl.replace('/api/v2', '');

  tiposMensaje = [
    { id: 'GENERAL',   label: 'General' },
    { id: 'ALERTA',    label: 'Alerta' },
    { id: 'PREGUNTA',  label: 'Pregunta' },
    { id: 'OFERTA',    label: 'Oferta' },
  ];

  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);

  constructor(
    private api: ApiService,
    private cdr: ChangeDetectorRef,
  ) {}

  nuevoAvistamiento = this.formularioVacio();

  private formularioVacio() {
    return { especie: 'ANCHOVETA', zona: this.authService.getZonaHabitual(), descripcion: '' };
  }

  ngOnInit() {
    this.miId = Number(this.authService.getIdUsuario());
    this.cargarAvistamientos();
    this.cargarMensajes();
    this.conectarWebSocket();
    // Mantiene abierta la conexión del chat
    this.pingInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: 'ping' }));
    }, 25000);
  }

  ngOnDestroy() {
    clearInterval(this.pingInterval);
    clearTimeout(this.reconexion);
    if (this.ws) {
      this.ws.onclose = null;   // cierre voluntario: no hay que reconectar
      this.ws.close();
    }
  }

  private conectarWebSocket() {
    const wsBase = environment.apiUrl.replace(/^http/, 'ws');
    this.ws = new WebSocket(`${wsBase}/ws/chat`);

    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'history') {
        this.mensajes = data.mensajes;
      } else if (data.type === 'mensaje' && !this.mensajes.some((m) => m.id === data.id)) {
        this.mensajes.push(data);
      } else if (data.type === 'borrado') {
        this.quitarMensaje(data.id);
        return;
      } else {
        return;
      }
      this.cdr.detectChanges();
      setTimeout(() => this.scrollChat(), 100);
    };

    // El servidor corta la conexión al reiniciarse o si se pierde la red: se vuelve a conectar
    // y, mientras no se pueda, los mensajes se piden por la vía normal
    this.ws.onclose = () => {
      this.reconexion = setTimeout(() => {
        if (this.tab === 'chat') this.cargarMensajes(true);
        this.conectarWebSocket();
      }, 10000);
    };
  }

  // =================== Avistamientos ===================

  cargarAvistamientos() {
    this.cargando = true;
    this.api.getAvistamientos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.avistamientos = data;
        this.cargando      = false;
        this.cdr.detectChanges();
      },
      error: () => { this.cargando = false; this.cdr.detectChanges(); }
    });
  }

  async onFotoSeleccionada(event: Event) {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    this.quitarFoto();
    if (!archivo) return;
    try {
      this.fotoSeleccionada = await reducirFoto(archivo);
      this.fotoPreview = URL.createObjectURL(this.fotoSeleccionada);
    } catch {
      input.value = '';
      this.mostrarError('No se pudo leer la foto. Prueba con otra en JPEG o PNG.');
    }
    this.cdr.detectChanges();
  }

  private quitarFoto() {
    if (this.fotoPreview) URL.revokeObjectURL(this.fotoPreview);
    this.fotoSeleccionada = null;
    this.fotoPreview = null;
  }

  private mostrarError(texto: string) {
    this.errorMsg = texto;
    setTimeout(() => { this.errorMsg = ''; this.cdr.detectChanges(); }, 4000);
    this.cdr.detectChanges();
  }

  cerrarFormulario() {
    this.quitarFoto();
    this.mostrarFormulario = false;
  }

  reportarAvistamiento() {
    if (!this.nuevoAvistamiento.descripcion.trim()) {
      this.mostrarError('La descripción es obligatoria');
      return;
    }
    this.enviando = true;

    const obs$ = this.fotoSeleccionada
      ? this.api.crearAvistamientoConFoto(this.nuevoAvistamiento, this.fotoSeleccionada)
      : this.api.crearAvistamiento(this.nuevoAvistamiento);

    obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (nuevo) => {
          this.avistamientos.unshift(nuevo);
          this.nuevoAvistamiento = this.formularioVacio();
          this.cerrarFormulario();
          this.enviando          = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.enviando = false;
          this.mostrarError(textoError(err, 'Error al publicar avistamiento.'));
        }
      });
  }

  eliminarAvistamiento(a: Avistamiento) {
    if (!confirm('¿Eliminar tu avistamiento? No se puede deshacer.')) return;
    this.api.eliminarAvistamiento(a.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.avistamientos = this.avistamientos.filter((x) => x.id !== a.id);
        this.cdr.detectChanges();
      },
      error: () => {},   // el aviso global ya lo muestra
    });
  }

  votar(avistamiento: any) {
    if (this.votados.has(avistamiento.id)) return;
    this.api.votarAvistamiento(avistamiento.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          avistamiento.votos = res.votos;
          this.votados.add(avistamiento.id);
          this.cdr.detectChanges();
        }
      });
  }

  yaVotado(id: number): boolean { return this.votados.has(id); }

  // =================== Chat ===================

  cargarMensajes(silencioso = false) {
    if (!silencioso) this.cargandoChat = true;
    this.api.getMensajes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.mensajes     = data;
        this.cargandoChat = false;
        this.cdr.detectChanges();
        setTimeout(() => this.scrollChat(), 100);
      },
      error: () => { this.cargandoChat = false; this.cdr.detectChanges(); }
    });
  }

  enviarMensaje() {
    if (this.enviandoMensaje || !this.textoMensaje.trim()) return;
    this.enviandoMensaje = true;
    this.api.enviarMensaje({ texto: this.textoMensaje, tipo: this.tipoMensaje })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (msg) => {
          // El WebSocket suele entregarlo antes que esta respuesta
          if (!this.mensajes.some((m) => m.id === msg.id)) this.mensajes.push(msg);
          this.textoMensaje    = '';
          this.tipoMensaje     = 'GENERAL';
          this.enviandoMensaje = false;
          this.cdr.detectChanges();
          setTimeout(() => this.scrollChat(), 100);
        },
        error: () => { this.enviandoMensaje = false; this.cdr.detectChanges(); }
      });
  }

  abrirChat() {
    this.tab = 'chat';
    setTimeout(() => this.scrollChat());
  }

  scrollChat() {
    if (this.chatBottomRef) {
      this.chatBottomRef.nativeElement.scrollIntoView({ behavior: 'smooth' });
    }
  }

  eliminarMensaje(msg: Mensaje) {
    if (!confirm('¿Eliminar tu mensaje?')) return;
    this.api.eliminarMensaje(msg.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.quitarMensaje(msg.id),
      error: () => {},   // el aviso global ya lo muestra
    });
  }

  private quitarMensaje(id: number) {
    this.mensajes = this.mensajes.filter((m) => m.id !== id);
    this.cdr.detectChanges();
  }

  /** Por id y no por nombre: dos personas pueden llamarse igual. */
  esMio(item: { id_usuario?: number | null }): boolean {
    return !!item.id_usuario && item.id_usuario === this.miId;
  }

  // =================== Shared ===================

  tiempoTranscurrido(fecha: string | null): string {
    if (!fecha) return '';
    const diffMs   = new Date().getTime() - new Date(fecha).getTime();
    const diffMin  = Math.floor(diffMs / 60000);
    const diffHrs  = Math.floor(diffMin / 60);
    const diffDias = Math.floor(diffHrs / 24);
    if (diffMin < 1)  return 'ahora';
    if (diffMin < 60) return `hace ${diffMin}m`;
    if (diffHrs < 24) return `hace ${diffHrs}h`;
    return `hace ${diffDias}d`;
  }
}
