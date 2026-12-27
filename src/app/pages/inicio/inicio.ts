import { AfterViewInit, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CONTACTO, enlaceWhatsapp } from '../../constants/contacto';
import { PUERTOS_COORDS, nombrePuerto } from '../../constants/app.constants';
import { ApiService, LoginResponse } from '../../services/api.service';
import { AuthService } from '../../services/auth';
import { textoError } from '../../utils/texto-error';

/** Página pública: qué hace FishRoute y formulario para pedir una demostración. */
@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: 'inicio.html',
  styleUrl: 'inicio.css',
})
export class InicioComponent implements AfterViewInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly contacto = viewChild.required<ElementRef<HTMLElement>>('contacto');

  readonly conSesion = this.auth.estaAutenticado();
  readonly correo = CONTACTO.correo;
  readonly whatsapp =
    CONTACTO.whatsapp &&
    enlaceWhatsapp(CONTACTO.whatsapp, 'Hola, quiero una demostración de FishRoute.');
  readonly puertos = Object.keys(PUERTOS_COORDS).map((id) => ({ id, nombre: nombrePuerto(id) }));

  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly demo = signal<LoginResponse | null>(null);
  readonly error = signal('');

  form = {
    nombre: '',
    telefono: '',
    correo: '',
    puerto: '',
    embarcaciones: null as number | null,
    mensaje: '',
    acepta: false,
    sitio_web: '', // invisible: solo lo rellenan los robots
  };

  readonly pasos = [
    {
      titulo: 'La víspera',
      texto: 'Miras a qué hora habrá buen mar en tu puerto: olas, viento y ráfagas de las próximas 48 horas.',
    },
    {
      titulo: 'Antes de zarpar',
      texto:
        'Eliges especie y barco. FishRoute revisa si hay veda y puntúa las zonas a las que llegas con tu combustible.',
    },
    {
      titulo: 'Al elegir rumbo',
      texto:
        'Comparas tres rutas con sus kilómetros, horas y litros: la equilibrada, la de mejores zonas y la que menos gasta.',
    },
    { titulo: 'A bordo', texto: 'Descargas la ruta en GPX y la abres en tu GPS o plotter.' },
    {
      titulo: 'Al volver',
      texto:
        'Anotas lo que pescaste. Con tres regresos, la captura esperada se calcula con tus propios viajes.',
    },
  ];

  readonly fuentes = [
    ['Temperatura del agua', 'NASA, satélite MUR SST'],
    ['Clorofila', 'Satélites de NASA, NOAA y Copernicus'],
    ['Olas y viento', 'Open-Meteo, pronóstico por horas'],
    ['Vedas', 'Resoluciones de PRODUCE, con enlace a la norma'],
    ['Carta', 'Esri, GEBCO y OpenSeaMap'],
  ];

  ngAfterViewInit(): void {
    if (this.router.url.startsWith('/contacto')) this.irAContacto('instant');
  }

  irAContacto(modo: ScrollBehavior = 'smooth'): void {
    this.contacto().nativeElement.scrollIntoView({ behavior: modo });
  }

  entrarDemo(sesion: LoginResponse): void {
    this.auth.guardarSesion(sesion);
    void this.router.navigate(['/mapa'], { queryParams: { especie: 'PERICO' } }); // la de los viajes de ejemplo
  }

  enviar(): void {
    if (this.enviando()) return;
    const f = this.form;
    if (f.nombre.trim().length < 2 || !f.telefono.trim()) {
      this.error.set('Escribe tu nombre y un teléfono para poder responderte.');
      return;
    }
    if (!f.acepta) {
      this.error.set('Marca la casilla para que podamos usar tus datos y responderte.');
      return;
    }
    this.error.set('');
    this.enviando.set(true);
    this.api
      .enviarContacto({ ...f, correo: f.correo || null, puerto: f.puerto || null })
      .pipe(
        finalize(() => this.enviando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (r) => {
          this.demo.set(r.demo);
          this.enviado.set(true);
        },
        error: (err) =>
          this.error.set(
            err.status === 429
              ? 'Ya recibimos varias solicitudes desde tu conexión. Prueba de nuevo en una hora.'
              : textoError(err, 'No se pudo enviar. Revisa tu conexión y vuelve a intentarlo.'),
          ),
      });
  }
}
