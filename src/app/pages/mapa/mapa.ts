import { Component, OnInit, OnDestroy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService, Temporada } from '../../services/api.service';
import { SidebarComponent } from '../../components/sidebar/sidebar';
import { AlertaBadgeService } from '../../services/alerta-badge.service';
import { AuthService } from '../../services/auth';
import { NotificacionesService } from '../../services/notificaciones.service';
import { TemporadaComponent } from '../../components/temporada/temporada';
import { DEFAULT_PUERTO, ESPECIES, PUERTOS_COORDS, colorPorScore, nombrePuerto } from '../../constants/app.constants';
import { ErrorGlobalService } from '../../services/error-global.service';
import { indiceRecomendada, textoCaptura } from '../../utils/rutas';
import { textoError } from '../../utils/texto-error';
import * as L from 'leaflet';
import { agregarCapasBase, iconoNumero, iconoPuerto } from '../../utils/mapa-base';

interface HoraMar {
  hora: string;
  etiqueta: string;
  /** Solo en la primera hora de cada día: 'dom 27' */
  dia: string;
  olas_m: number | null;
  viento_kmh: number | null;
}

/** Precio de venta orientativo en puerto (S/ por kg): el usuario lo ajusta en la calculadora. */
const PRECIO_KG: Record<string, number> = { ANCHOVETA: 0.8, BONITO: 3.5, CABALLA: 2 };

@Component({
  selector: 'app-mapa',
  standalone: true,
  imports: [CommonModule, RouterLink, SidebarComponent, FormsModule, TemporadaComponent],
  templateUrl: 'mapa.html',
  styleUrl: 'mapa.css',
})
export class MapaComponent implements OnInit, OnDestroy {

  private mapa!: L.Map;
  private rutaLayer?: L.LayerGroup;
  private zonasLayer?: L.LayerGroup;
  /** Qué muestra el panel: el formulario, las tres rutas o la ruta elegida. */
  vista: 'form' | 'comparar' | 'ruta' = 'form';
  mostrarCalculadora   = false;
  cargandoComparador   = false;
  rutasComparadas: any = null;
  aisDisponible        = false;   // el botón solo aparece si el servidor tiene clave
  temporada: Temporada | null = null;
  readonly textoCaptura = textoCaptura;
  mostrarAIS           = false;
  cargandoAIS          = false;
  private aisLayer?: L.LayerGroup;

  mostrarSST           = false;
  private sstLayer?: L.TileLayer;
  calcRentabilidad = {
    precio_kg:             2.5,
    captura_estimada:      0,
    costo_combustible_sol: 6.3,   // diésel ~S/ 24 por galón (Osinergmin Facilito, dic. 2026) ÷ 3.785
    costo_tripulacion:     500,
    otros_costos:          200,
  };
  resultadoRentabilidad: any = null;

  // Zonas de pesca (antes, "Mapa de calor")
  mostrarZonas  = true;
  cargandoZonas = false;
  zonas: any[]  = [];
  readonly escala = [
    { min: 70, texto: '70 o más' },
    { min: 50, texto: '50 a 69' },
    { min: 30, texto: '30 a 49' },
    { min: 0, texto: 'menos de 30' },
  ];
  private readonly pedirZonas$ = new Subject<void>();

  // Mar por horas
  horas: HoraMar[] = [];
  avisoManana: string | null = null;
  cargandoRuta   = false;
  cargandoClima  = false;
  errorRuta      = '';
  datosRuta: any = null;
  condiciones: any = null;
  embarcaciones: any[] = [];
  embarcacionSeleccionada: any = null;
  puertos: any[]  = [];
  private puertosCoords: Record<string, [number, number]> = {};
  readonly especies = ESPECIES;

  form = {
    id_puerto:        DEFAULT_PUERTO as string,
    especie:          'ANCHOVETA',
    combustible_pct:  0.8,
    velocidad_nudos:  10,
    autonomia_horas:  24,
    consumo_hora:     20,
    capacidad_bodega: 15,
    anio_fabricacion: 2015,
    tripulacion:      6,
    id_embarcacion:   null as string | null,
  };

  private readonly destroyRef = inject(DestroyRef);
  private readonly auth       = inject(AuthService);
  private readonly rutaUrl    = inject(ActivatedRoute);
  readonly avisosNav          = inject(AlertaBadgeService);
  // La carta comparte espacio con el panel y las horas: si cambian, el mapa se reajusta
  private alCambiarTamano?: ResizeObserver;

  constructor(
    private api: ApiService,
    private cdr: ChangeDetectorRef,
    private notifs: NotificacionesService,
    private avisos: ErrorGlobalService,
  ) {}

  /** Solo cuenta en el celular, donde el panel tapa la carta. */
  panelAbierto = false;

  private inicioTimer?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    const pedido = this.rutaUrl.snapshot.queryParamMap.get('puerto') ?? this.auth.getZonaHabitual();
    const especie = ESPECIES.find((e) => e === this.rutaUrl.snapshot.queryParamMap.get('especie'));
    if (especie) this.form.especie = especie;
    if (PUERTOS_COORDS[pedido]) this.form.id_puerto = pedido;

    this.pedirZonas$.pipe(
      switchMap(() => {
        this.cargandoZonas = true;
        this.zonas = [];
        this.zonasLayer?.clearLayers();
        this.cdr.detectChanges();
        return this.api.getZonasCalor(this.form.id_puerto, this.form.especie).pipe(
          catchError(() => { this.cargandoZonas = false; this.cdr.detectChanges(); return EMPTY; }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(data => {
      this.cargandoZonas = false;
      this.zonas = data.zonas || [];
      this.dibujarZonas();
      this.cdr.detectChanges();
    });

    this.notifs.solicitarPermiso();
    this.api.getHistorialPendientes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => { this.avisosNav.regresosPendientes.set(r.rutas?.length ?? 0); this.cdr.detectChanges(); },
      error: () => {},
    });

    this.inicioTimer = setTimeout(() => {
      this.iniciarMapa();
      this.cargarPuertos();      // llama cargarCondicionesIniciales() al terminar
      this.cargarEmbarcaciones();
      this.api.getCapacidades().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(c => {
        this.aisDisponible = c.ais;
        this.cdr.detectChanges();
      });
    }, 100);
  }

  ngOnDestroy() {
    clearTimeout(this.inicioTimer);
    this.alCambiarTamano?.disconnect();
    if (this.mapa) this.mapa.remove();
  }

  iniciarMapa() {
    this.mapa = L.map('mapa-leaflet', {
      center: [-9.0, -78.5],
      zoom: 7,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(this.mapa);

    agregarCapasBase(this.mapa);
    this.alCambiarTamano = new ResizeObserver(() => this.mapa?.invalidateSize());
    this.alCambiarTamano.observe(this.mapa.getContainer());

    this.mapa.createPane('zonas').style.zIndex = '350';   // debajo de la ruta
    this.zonasLayer     = L.layerGroup().addTo(this.mapa);
    this.rutaLayer      = L.layerGroup().addTo(this.mapa);
    this.aisLayer       = L.layerGroup().addTo(this.mapa);

    // Temperatura superficial (NASA GIBS, mismo dato JPL MUR que usa el backend) — se activa con toggleSST()
    this.sstLayer = L.tileLayer(
      'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/' +
        'GHRSST_L4_MUR_Sea_Surface_Temperature/default/default/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png',
      { maxNativeZoom: 7, opacity: 0.55, attribution: 'Temperatura: NASA GIBS / JPL MUR' },
    );
  }

  cargarPuertos() {
    this.api.getPuertos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.puertos = data.puertos;
        // Índice de coordenadas dinámico — no depende de la constante estática
        this.puertosCoords = {};
        for (const p of data.puertos) {
          this.puertosCoords[p.id] = [p.lat, p.lon];
        }
        this.puertos.forEach(p => this.agregarMarcadorPuerto(p));
        this.onPuertoChange();
        this.cdr.detectChanges();
      }
    });
  }

  cargarEmbarcaciones() {
    this.api.getEmbarcaciones().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.embarcaciones = data;
        if (data.length > 0) this.seleccionarEmbarcacion(data[0]);
        else this.cargarTemporada();
        this.cdr.detectChanges();
      }
    });
  }

  seleccionarEmbarcacion(emb: any) {
    this.embarcacionSeleccionada = emb;
    this.form.id_embarcacion     = emb.id_embarcacion;
    this.form.velocidad_nudos    = emb.velocidad_promedio;
    this.form.consumo_hora       = emb.consumo_hora;
    this.form.capacidad_bodega   = emb.capacidad_bodega;
    this.form.autonomia_horas    = emb.autonomia_horas;
    this.form.anio_fabricacion   = emb.anio_fabricacion;
    this.form.tripulacion        = emb.tripulacion_max;
    this.cargarTemporada();
    this.cdr.detectChanges();
  }

  /** La temporada depende de la especie, de la zona y del tamaño del barco. */
  cargarTemporada() {
    this.api.getTemporadas({
      especie: this.form.especie,
      lat:     this.puertosCoords[this.form.id_puerto]?.[0],
      bodega:  this.form.capacidad_bodega,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => { this.temporada = r.temporadas[0]; this.cdr.detectChanges(); },
      error: () => {},
    });
  }

  onEspecieChange() {
    this.olvidarRuta();
    this.cargarCondicionesIniciales();
    this.pedirZonas$.next();
    this.cargarTemporada();
  }

  agregarMarcadorPuerto(puerto: any) {
    L.marker([puerto.lat, puerto.lon], { icon: iconoPuerto(puerto.nombre) })
      .addTo(this.mapa)
      .bindPopup(`<b>${puerto.nombre}</b><br>Puerto pesquero`);
  }

  calcularRentabilidad() {
    const ingreso = this.calcRentabilidad.precio_kg *
                    this.calcRentabilidad.captura_estimada * 1000;
    const costo_combustible = (this.datosRuta?.resultado?.combustible_usado_l ?? 0) *
                              this.calcRentabilidad.costo_combustible_sol;
    const total_costos = costo_combustible +
                         this.calcRentabilidad.costo_tripulacion +
                         this.calcRentabilidad.otros_costos;
    const ganancia = ingreso - total_costos;

    this.resultadoRentabilidad = {
      ingreso_bruto:     Math.round(ingreso),
      costo_combustible: Math.round(costo_combustible),
      costo_tripulacion: this.calcRentabilidad.costo_tripulacion,
      otros_costos:      this.calcRentabilidad.otros_costos,
      total_costos:      Math.round(total_costos),
      ganancia_neta:     Math.round(ganancia),
      rentable:          ganancia > 0,
      margen_pct:        ingreso > 0 ? Math.round((ganancia / ingreso) * 100) : 0,
    };
    this.cdr.detectChanges();
  }

  abrirCalculadora() {
    this.calcRentabilidad.captura_estimada = this.datosRuta?.resultado?.captura?.tm ?? 0;
    this.calcRentabilidad.precio_kg = PRECIO_KG[this.form.especie] ?? 2.5;
    this.mostrarCalculadora    = true;
    this.resultadoRentabilidad = null;
    this.cdr.detectChanges();
  }

  cargarCondicionesIniciales() {
    const coords = this.puertosCoords[this.form.id_puerto] || [-9.07, -78.59];
    this.cargandoClima = true;
    this.api.getCondiciones(coords[0], coords[1], this.form.especie)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: any) => {
          this.condiciones   = data;
          this.cargandoClima = false;
          this.cdr.detectChanges();
          const alerta = data.clima?.alerta;
          if (alerta?.nivel && alerta?.mensaje) this.notifs.alertaClima(alerta.nivel, alerta.mensaje);
        },
        error: () => { this.cargandoClima = false; this.cdr.detectChanges(); }
      });
  }

  onPuertoChange() {
    this.olvidarRuta();
    const coords = this.puertosCoords[this.form.id_puerto];
    if (coords && this.mapa) this.mapa.setView(coords, 8);
    this.cargarCondicionesIniciales();
    this.cargarHoras();
    this.pedirZonas$.next();
    this.cargarTemporada();
  }

  calcularRuta() {
    this.cargandoRuta = true;
    this.errorRuta    = '';
    this.olvidarRuta();
    this.cdr.detectChanges();

    this.api.calcularRutaOptima(this.form)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.datosRuta    = res;
          this.cargandoRuta = false;
          if (res.status === 'OK') {
            this.vista = 'ruta';
            this.panelAbierto = false;
            this.dibujarRuta(res.resultado.ruta);
            this.notifs.rutaCalculada(
              Math.round(res.resultado.distancia_total_km || 0),
              this.form.especie || 'ANCHOVETA'
            );
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.errorRuta    = textoError(err, 'Error al calcular la ruta. Verifica los datos e inténtalo de nuevo.');
          this.cargandoRuta = false;
          this.cdr.detectChanges();
        }
      });
  }

  dibujarRuta(ruta: any[], encuadrar = true) {
    if (!ruta || ruta.length < 2 || !this.mapa) return;

    this.rutaLayer?.clearLayers();
    this.atenuarZonas(true);

    const coordenadas: L.LatLngExpression[] = ruta.map(n => [n.lat, n.lon]);

    L.polyline(coordenadas, {
      color: '#B0186A',
      weight: 3,
    }).addTo(this.rutaLayer!);

    ruta.forEach((nodo, i) => {
      const esPuerto = nodo.tipo === 'SALIDA' || nodo.tipo === 'RETORNO';
      const color    = esPuerto ? '#12243C' : colorPorScore(nodo.fish_score);
      const icono    = iconoNumero(i + 1, color);

      const popup = esPuerto
        ? `<b>${nodo.nombre}</b>`
        : `<b>Zona ${i}</b><br>
           FishScore: <b>${nodo.fish_score}</b><br>
           Clorofila: ${nodo.clorofila ?? 'N/D'} mg/m³<br>
           Temperatura: ${nodo.temperatura_c ?? 'N/D'} °C`;

      L.marker([nodo.lat, nodo.lon], { icon: icono })
        .addTo(this.rutaLayer!)
        .bindPopup(popup);
    });

    if (!encuadrar) return;
    try {
      const bounds = L.latLngBounds(coordenadas);
      if (bounds.isValid()) {
        setTimeout(() => this.mapa.fitBounds(bounds, { padding: [40, 40] }), 100);
      }
    } catch (e) {
      console.warn('fitBounds error:', e);
    }
  }

  calcularRutasComparadas() {
    this.cargandoComparador  = true;
    this.errorRuta           = '';
    this.olvidarRuta();
    this.cdr.detectChanges();

    this.api.calcularRutasComparadas(this.form)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.cargandoComparador = false;
          if (res.status !== 'OK') {
            this.datosRuta = res;
            this.vista     = 'form';
            this.cdr.detectChanges();
            return;
          }
          this.rutasComparadas   = res;
          this.vista             = 'comparar';
          this.dibujarRuta(res.rutas[this.idxRecomendada]?.ruta);
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.errorRuta = textoError(err, 'No se pudieron comparar las rutas. Inténtalo de nuevo.');
          this.cargandoComparador = false;
          this.cdr.detectChanges();
        }
      });
  }

  seleccionarRutaComparada(idx: number) {
    const ruta = this.rutasComparadas?.rutas?.[idx];
    if (!ruta) return;
    this.datosRuta    = { status: 'OK', alerta: this.rutasComparadas.alerta, resultado: ruta };
    this.dibujarRuta(ruta.ruta);
    this.vista              = 'ruta';
    this.mostrarCalculadora = false;
    this.panelAbierto       = false;
    this.cdr.detectChanges();
  }

  get idxRecomendada(): number {
    return indiceRecomendada(this.rutasComparadas?.rutas ?? []);
  }

  modoCfg(modo: string): string {
    const nombres: Record<string, string> = {
      equilibrado: 'Equilibrada', max_captura: 'Mejores zonas', min_combustible: 'Mínimo combustible',
    };
    return nombres[modo] ?? modo;
  }

  get puertoNombre(): string {
    return nombrePuerto(this.form.id_puerto);
  }

  get estadoMar(): { texto: string; color: string } {
    switch (this.condiciones?.clima?.alerta?.nivel) {
      case 'VERDE':    return { texto: 'Mar apto para navegar', color: 'var(--accent-green)' };
      case 'AMARILLO': return { texto: 'Navega con precaución', color: 'var(--accent-amber)' };
      case 'ROJO':     return { texto: 'No salgas a navegar', color: 'var(--accent-red)' };
      default:         return { texto: 'Sin datos del mar', color: 'var(--text-secondary)' };
    }
  }

  fuente(dato: { fuente?: string; fecha_dato?: string } | undefined): string {
    return dato?.fecha_dato ? `${dato.fuente}, ${dato.fecha_dato}` : 'Sin datos';
  }

  nivel(valor: number | null, precaucion: number, peligro: number): string | null {
    if (valor === null) return null;
    return valor < precaucion ? 'bueno' : valor < peligro ? 'cuidado' : 'peligro';
  }

  /** Una ruta calculada con otros datos ya no vale: se borra de la carta y del panel. */
  private olvidarRuta() {
    this.vista              = 'form';
    this.datosRuta          = null;
    this.rutasComparadas    = null;
    this.mostrarCalculadora = false;
    this.rutaLayer?.clearLayers();
    this.atenuarZonas(false);
  }

  // ---- Mar por horas ----
  private cargarHoras() {
    const [lat, lon] = this.puertosCoords[this.form.id_puerto] ?? PUERTOS_COORDS[DEFAULT_PUERTO];
    const puerto     = this.form.id_puerto;
    this.horas       = [];
    this.avisoManana = null;
    this.api.getPronostico48h(lat, lon).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        if (puerto !== this.form.id_puerto) return;
        this.horas = this.desdeAhora(data?.horas ?? []);
        this.cdr.detectChanges();
      },
      error: () => {},
    });
    this.api.getAvisoManana(puerto).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ aviso }) => {
        if (puerto !== this.form.id_puerto) return;
        this.avisoManana = aviso;
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }

  /** El backend entrega días completos en hora de Lima. */
  private desdeAhora(horas: { hora: string; olas_m: number | null; viento_kmh: number | null }[]): HoraMar[] {
    const ahora = new Date().toLocaleString('sv-SE', { timeZone: 'America/Lima' }).replace(' ', 'T').slice(0, 13);
    return horas
      .filter(h => h.hora.slice(0, 13) >= ahora)
      .map(h => ({
        hora: h.hora,
        etiqueta: h.hora.slice(11, 13),
        dia: h.hora.slice(11, 13) === '00'
          ? new Date(h.hora).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric' })
          : '',
        olas_m: h.olas_m ?? null,
        viento_kmh: h.viento_kmh ?? null,
      }));
  }

  // ---- Zonas de pesca ----
  toggleZonas() {
    this.mostrarZonas = !this.mostrarZonas;
    if (this.mostrarZonas) this.zonasLayer?.addTo(this.mapa);
    else this.zonasLayer?.remove();
  }

  /** Con una ruta dibujada, las zonas pasan a segundo plano. */
  private atenuarZonas(si: boolean) {
    const panel = this.mapa?.getPane('zonas');
    if (panel) panel.style.opacity = si ? '0.45' : '1';
  }

  private dibujarZonas() {
    this.zonasLayer?.clearLayers();
    for (const z of this.zonas) {
      const color = colorPorScore(z.fish_score);
      const media = 0.1;   // la grilla tiene celdas de 0.2°
      L.rectangle([[z.lat - media, z.lon - media], [z.lat + media, z.lon + media]], {
        pane: 'zonas', fillColor: color, fillOpacity: 0.38, color, weight: 0.5, opacity: 0.35,
      })
        .addTo(this.zonasLayer!)
        .bindPopup(
          `<b>FishScore ${z.fish_score}</b><br>Agua: ${z.temperatura ?? 'N/D'} °C<br>` +
          `Clorofila: ${z.clorofila ?? 'N/D'} mg/m³<br>${z.lat}, ${z.lon}`,
        );
    }
  }

  colorPorScore(score: number): string {
    return colorPorScore(score);
  }

  // ---- Exportar GPX ----
  exportarGPX() {
    const ruta = this.datosRuta?.resultado?.ruta;
    if (!ruta || ruta.length === 0) return;

    const fecha = new Date().toISOString();
    const waypoints = ruta.map((n: any, i: number) => `
  <wpt lat="${n.lat}" lon="${n.lon}">
    <name>${n.nombre ?? `Zona ${i + 1}`}</name>
    <desc>FishScore: ${n.fish_score ?? 'N/D'} | Tipo: ${n.tipo ?? ''}</desc>
  </wpt>`).join('');

    const trkpts = ruta.map((n: any) =>
      `      <trkpt lat="${n.lat}" lon="${n.lon}"><ele>0</ele></trkpt>`
    ).join('\n');

    const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="FishRoute Pro" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>Ruta FishRoute Pro — ${this.form.especie}</name>
    <time>${fecha}</time>
    <desc>Puerto: ${this.form.id_puerto} | Especie: ${this.form.especie}</desc>
  </metadata>
  ${waypoints}
  <trk>
    <name>Ruta óptima</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;

    const blob = new Blob([gpx], { type: 'application/gpx+xml' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `fishroute-${this.form.id_puerto}-${this.form.especie}.gpx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ---- SST — Temperatura superficial del mar ----
  toggleSST() {
    this.mostrarSST = !this.mostrarSST;
    if (this.mostrarSST) {
      this.sstLayer?.addTo(this.mapa);
    } else {
      this.sstLayer?.remove();
    }
    this.cdr.detectChanges();
  }

  // ---- AIS — tráfico de embarcaciones cercanas ----
  toggleAIS() {
    this.mostrarAIS = !this.mostrarAIS;
    if (this.mostrarAIS) {
      this.cargarAIS();
    } else {
      this.aisLayer?.clearLayers();
    }
    this.cdr.detectChanges();
  }

  cargarAIS() {
    const coords = this.puertosCoords[this.form.id_puerto] || [-9.07, -78.59];
    this.cargandoAIS = true;
    this.api.getAisCercanos(coords[0], coords[1], 80)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data: any) => {
          this.cargandoAIS = false;
          this.aisLayer?.clearLayers();
          if (!data.disponible || !data.vessels?.length) {
            this.mostrarAIS = false;
            this.avisos.mostrar(
              data.disponible
                ? 'No hay barcos con AIS cerca de este puerto ahora mismo'
                : 'El tráfico de barcos (AIS) no está disponible por ahora',
              'info',
            );
            this.cdr.detectChanges();
            return;
          }
          for (const v of data.vessels) {
            // El nombre lo emite cada barco: se pinta como texto, nunca como HTML
            const etiqueta = document.createElement('div');
            etiqueta.className = 'marca-ais';
            etiqueta.textContent = `▲ ${v.nombre}`;
            const detalle = document.createElement('span');
            detalle.textContent =
              `${v.nombre} · ${v.velocidad ?? '—'} nudos · rumbo ${v.rumbo ?? '—'}° · hace ${v.hace_min} min`;
            L.marker([v.lat, v.lon], {
              icon: L.divIcon({ html: etiqueta, className: '', iconAnchor: [0, 8] }),
            })
              .addTo(this.aisLayer!)
              .bindPopup(detalle);
          }
          this.cdr.detectChanges();
        },
        error: () => { this.cargandoAIS = false; this.cdr.detectChanges(); },
      });
  }
}
