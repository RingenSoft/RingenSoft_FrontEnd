import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { AuthService } from '../../services/auth';
import { ESPECIES } from '../../constants/app.constants';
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
  avistamientos:    any[] = [];
  mostrarFormulario = false;
  cargando          = true;
  enviando          = false;
  errorMsg          = '';
  private votados   = new Set<number>();

  puertos = [
    'PAITA', 'TALARA', 'CHICAMA', 'SALAVERRY', 'CHIMBOTE',
    'COISHCO', 'HUARMEY', 'SUPE', 'HUACHO', 'CALLAO',
    'PISCO', 'ILO', 'MATARANI', 'MOLLENDO', 'QUILCA'
  ];

  readonly especies = ESPECIES;

  nuevoAvistamiento = {
    especie:     'ANCHOVETA',
    zona:        'CHIMBOTE',
    descripcion: ''
  };
  fotoSeleccionada: File | null = null;
  fotoPreview: string | null = null;

  // --- Chat ---
  mensajes:       any[] = [];
  cargandoChat    = false;
  enviandoMensaje = false;
  textoMensaje    = '';
  tipoMensaje     = 'GENERAL';
  miNombre        = '';
  private chatInterval:  ReturnType<typeof setInterval> | undefined;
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

  constructor(
    private api: ApiService,
    private cdr: ChangeDetectorRef,
    private authService: AuthService,
  ) {}

  ngOnInit() {
    this.miNombre = this.authService.getUsuarioActual() || 'Tú';
    this.cargarAvistamientos();
    this.cargarMensajes();
    this.conectarWebSocket();
  }

  ngOnDestroy() {
    if (this.chatInterval) clearInterval(this.chatInterval);
    if (this.pingInterval) clearInterval(this.pingInterval);
    this.ws?.close();
  }

  private conectarWebSocket() {
    try {
      const proto  = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const wsBase = environment.apiUrl.replace(/^https?/, proto).replace(/\/api\/v2$/, '');
      const wsUrl  = `${wsBase}/api/v2/ws/chat`;
      this.ws = new WebSocket(wsUrl);

      this.ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'history') {
          this.mensajes = data.mensajes;
          this.cdr.detectChanges();
          setTimeout(() => this.scrollChat(), 100);
        } else if (data.type === 'mensaje') {
          const existe = this.mensajes.some((m: any) => m.id === data.id);
          if (!existe) {
            this.mensajes.push(data);
            this.cdr.detectChanges();
            setTimeout(() => this.scrollChat(), 100);
          }
        }
      };

      this.ws.onerror = () => {
        // Fallback a polling si WS no disponible
        this.ws = undefined;
        this.chatInterval = setInterval(() => {
          if (this.tab === 'chat') this.cargarMensajes(true);
        }, 15000);
      };

      // Ping keepalive cada 25 s — guardado para limpiarlo en ngOnDestroy
      this.pingInterval = setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    } catch {
      this.chatInterval = setInterval(() => {
        if (this.tab === 'chat') this.cargarMensajes(true);
      }, 15000);
    }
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

  onFotoSeleccionada(event: Event) {
    const input = event.target as HTMLInputElement;
    const file  = input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.errorMsg = 'La imagen no puede superar 5 MB';
      setTimeout(() => { this.errorMsg = ''; this.cdr.detectChanges(); }, 3000);
      return;
    }
    this.fotoSeleccionada = file;
    const reader = new FileReader();
    reader.onload = (e) => { this.fotoPreview = e.target?.result as string; this.cdr.detectChanges(); };
    reader.readAsDataURL(file);
  }

  reportarAvistamiento() {
    if (!this.nuevoAvistamiento.descripcion.trim()) {
      this.errorMsg = 'La descripción es obligatoria';
      setTimeout(() => { this.errorMsg = ''; this.cdr.detectChanges(); }, 3000);
      this.cdr.detectChanges();
      return;
    }
    this.enviando = true;

    const obs$ = this.fotoSeleccionada
      ? this.api.crearAvistamientoConFoto(this.nuevoAvistamiento, this.fotoSeleccionada)
      : this.api.crearAvistamiento(this.nuevoAvistamiento);

    obs$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (nuevo: any) => {
          this.avistamientos.unshift(nuevo);
          this.nuevoAvistamiento = { especie: 'ANCHOVETA', zona: 'CHIMBOTE', descripcion: '' };
          this.fotoSeleccionada  = null;
          this.fotoPreview       = null;
          this.mostrarFormulario = false;
          this.enviando          = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.enviando = false;
          this.errorMsg = 'Error al publicar avistamiento.';
          setTimeout(() => { this.errorMsg = ''; this.cdr.detectChanges(); }, 3000);
          this.cdr.detectChanges();
        }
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
    if (!this.textoMensaje.trim()) return;
    this.enviandoMensaje = true;
    this.api.enviarMensaje({ texto: this.textoMensaje, tipo: this.tipoMensaje })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (msg: any) => {
          // El WebSocket suele entregarlo antes que esta respuesta
          if (!this.mensajes.some((m: any) => m.id === msg.id)) this.mensajes.push(msg);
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

  esMio(msg: any): boolean {
    return msg.autor === this.miNombre;
  }

  // =================== Shared ===================

  tiempoTranscurrido(fecha: string): string {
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
