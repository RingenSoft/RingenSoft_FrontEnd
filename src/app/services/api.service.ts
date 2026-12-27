import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { environment } from '../../environments/environment';

// --- Interfaces de respuesta ---

export interface Puerto {
  id: string;
  nombre: string;
  lat: number;
  lon: number;
}

export interface Embarcacion {
  id_embarcacion: string;
  nombre: string;
  capacidad_bodega: number;
  velocidad_promedio: number;
  consumo_hora: number;
  autonomia_horas: number;
  material_casco: string;
  tripulacion_max: number;
  anio_fabricacion: number;
  estado: string;
  puerto_base_id: string | null;
}

export interface RutaHistorial {
  id: number;
  fecha: string | null;
  distancia_km: number | null;
  carga_estimada: number | null;
  captura_real: number | null;
  especie: string | null;
  condicion_olas: number | null;
  temp_mar: number | null;
  id_embarcacion: string | null;
  fish_score: number | null;
  tiempo_horas: number | null;
}

/** TM esperadas en la salida completa. Sin datos propios ni reales, `tm` es null. */
export interface CapturaEstimada {
  tm: number | null;
  min: number | null;
  max: number | null;
  origen: 'TUS_VIAJES' | 'MODELO' | 'DESCARGAS_2024' | 'SIN_DATOS';
  detalle: string;
}

export type EstadoTemporada = 'CERRADA' | 'CUOTA' | 'EXPLORATORIA' | 'SIN_CONFIRMAR';

export interface Temporada {
  especie: string;
  fecha: string;
  estado: EstadoTemporada;
  en_veda: boolean;
  mensaje: string;
  detalle: string;
  norma: string | null;
  url: string;
  desde: string | null;
  hasta: string | null;
  revisado: string;
  calendario_vencido: boolean;
}

export interface AsignacionFlota {
  id_embarcacion: string;
  nombre: string;
  zonas_asignadas: number;
  temporada: Temporada;
  motivo: string | null;
  resultado: {
    distancia_total_km: number;
    tiempo_total_horas: number;
    combustible_usado_l: number;
    fish_score_promedio: number;
    ruta: { tipo: string; lat: number; lon: number; fish_score: number }[];
  } | null;
}

export interface RepartoFlota {
  status: string;
  mensaje?: string;
  alerta?: { nivel: string; mensaje: string };
  combustible_total_l: number;
  asignaciones: AsignacionFlota[];
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  nombre: string;
  rol: string;
  id_usuario: number;
  zona_habitual: string | null;
}

export interface RutaOptimaRequest {
  id_puerto: string;
  especie?: string;
  combustible_pct?: number;
  velocidad_nudos?: number | null;
  autonomia_horas?: number | null;
  consumo_hora?: number | null;
  capacidad_bodega?: number | null;
  anio_fabricacion?: number | null;
  tripulacion?: number | null;
  top_zonas?: number;
  id_embarcacion?: string | null;
  fecha?: string;
}

export interface Avistamiento {
  id: number;
  especie: string;
  zona: string;
  descripcion: string;
  fecha: string | null;
  votos: number;
  foto_url?: string | null;
  id_usuario?: number | null;
}

export interface SolicitudContacto {
  id: number;
  nombre: string;
  telefono: string;
  correo: string | null;
  puerto: string | null;
  embarcaciones: number | null;
  mensaje: string | null;
  estado: 'NUEVA' | 'CONTACTADA' | 'CERRADA';
  fecha: string | null;
}

export interface Plan {
  id: number;
  nombre_viaje: string;
  puerto_id: string;
  especie: string;
  fecha_salida: string;
  hora_salida: string;
  id_embarcacion: string | null;
  combustible_pct: number;
  notas: string | null;
  estado: string;
  condiciones_json: string | null;
  fecha_creado: string | null;
}

export interface Mensaje {
  id: number;
  texto: string;
  tipo: string;
  autor: string;
  id_usuario?: number | null;
  fecha: string | null;
}

export interface BitacoraCaptura {
  id: number;
  id_ruta: number | null;
  especie: string;
  kilos: number;
  ingreso_estimado: number | null;
  zona_nombre: string | null;
  lat: number | null;
  lon: number | null;
  condicion_mar: string | null;
  notas: string | null;
  id_embarcacion: string | null;
  fecha: string | null;
}

export interface BitacoraResumen {
  total_kg: number;
  total_ingresos: number;
  ultimos_7_dias_kg: number;
  por_especie: { especie: string; kg: number; salidas: number }[];
}

export interface Perfil {
  id_usuario: number;
  username: string;
  nombre_completo: string;
  rol: string;
  zona_habitual: string | null;
  tipo_pescador: string | null;
  anos_experiencia: number | null;
  licencia_pesca: string | null;
  telefono: string | null;
  contacto_emergencia: string | null;
  avisos_whatsapp: boolean;
}

export interface SOSResponse {
  sos_registrado: boolean;
  whatsapp_enviado: boolean;
  motivo: 'SIN_CONTACTO' | 'ENVIO_FALLIDO' | null;
  lat: number;
  lon: number;
  maps_url: string;
}

export interface Mantenimiento {
  id: number;
  id_embarcacion: string;
  nombre_embarcacion: string | null;
  fecha: string;
  tipo: string;
  descripcion: string;
  costo: number;
  proxima_revision: string | null;
}

@Injectable({ providedIn: 'root' })
export class ApiService {

  private apiUrl = environment.apiUrl;

  // Cache de requests estáticos — se comparte entre todos los componentes
  private puertos$:      Observable<{ puertos: Puerto[] }> | null = null;
  private embarcaciones$: Observable<Embarcacion[]> | null = null;

  constructor(private http: HttpClient) {}

  /** Limpia el caché (útil tras login/logout) */
  limpiarCache(): void {
    this.puertos$ = null;
    this.embarcaciones$ = null;
  }

  // AUTH
  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, { username, password });
  }

  registro(datos: { username: string; password: string; nombre_completo: string }): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/registro`, datos);
  }

  // PUERTOS — cacheado: la lista no cambia en sesión
  getPuertos(): Observable<{ puertos: Puerto[] }> {
    if (!this.puertos$) {
      this.puertos$ = this.http.get<{ puertos: Puerto[] }>(`${this.apiUrl}/puertos`)
        .pipe(shareReplay(1));
    }
    return this.puertos$;
  }

  // CONDICIONES EN TIEMPO REAL
  getCondiciones(lat: number, lon: number, especie: string = 'ANCHOVETA'): Observable<any> {
    return this.http.get(`${this.apiUrl}/condiciones?lat=${lat}&lon=${lon}&especie=${especie}`);
  }

  getPronostico48h(lat: number, lon: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/pronostico?lat=${lat}&lon=${lon}`);
  }

  // RUTA ÓPTIMA
  calcularRutaOptima(datos: RutaOptimaRequest): Observable<any> {
    return this.http.post(`${this.apiUrl}/ruta-optima`, datos);
  }

  calcularRutasComparadas(datos: RutaOptimaRequest): Observable<any> {
    return this.http.post(`${this.apiUrl}/rutas-comparadas`, datos);
  }

  // ML
  mlEntrenar(): Observable<any> {
    return this.http.post(`${this.apiUrl}/ml/entrenar`, {});
  }

  mlEstado(): Observable<any> {
    return this.http.get(`${this.apiUrl}/ml/estado`);
  }

  // HISTORIAL
  getHistorial(): Observable<{ usuario: string; total: number; rutas: RutaHistorial[] }> {
    return this.http.get<{ usuario: string; total: number; rutas: RutaHistorial[] }>(`${this.apiUrl}/historial`);
  }

  getHistorialPendientes(): Observable<{ total: number; rutas: RutaHistorial[] }> {
    return this.http.get<{ total: number; rutas: RutaHistorial[] }>(`${this.apiUrl}/historial/pendientes`);
  }

  getHistorialEmbarcacion(idEmbarcacion: string): Observable<{ usuario: string; total: number; rutas: RutaHistorial[] }> {
    return this.http.get<{ usuario: string; total: number; rutas: RutaHistorial[] }>(
      `${this.apiUrl}/historial?id_embarcacion=${idEmbarcacion}`
    );
  }

  // ZONAS DE CALOR
  getZonasCalor(puertoId: string, especie: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/zonas-calor?puerto_id=${puertoId}&especie=${especie}`);
  }

  // ESTADÍSTICAS
  getEstadisticas(): Observable<any> {
    return this.http.get(`${this.apiUrl}/estadisticas`);
  }

  // EMBARCACIONES — cacheado, se invalida tras mutaciones
  getEmbarcaciones(): Observable<Embarcacion[]> {
    if (!this.embarcaciones$) {
      this.embarcaciones$ = this.http.get<Embarcacion[]>(`${this.apiUrl}/embarcaciones`)
        .pipe(shareReplay(1));
    }
    return this.embarcaciones$;
  }

  crearEmbarcacion(datos: Partial<Embarcacion>): Observable<{ id_embarcacion: string; nombre: string }> {
    this.embarcaciones$ = null; // invalida cache
    return this.http.post<{ id_embarcacion: string; nombre: string }>(`${this.apiUrl}/embarcaciones`, datos);
  }

  actualizarEmbarcacion(id: string, datos: Partial<Embarcacion>): Observable<any> {
    this.embarcaciones$ = null; // invalida cache
    return this.http.patch(`${this.apiUrl}/embarcaciones/${id}`, datos);
  }

  eliminarEmbarcacion(id: string): Observable<any> {
    this.embarcaciones$ = null; // invalida cache
    return this.http.delete(`${this.apiUrl}/embarcaciones/${id}`);
  }

  cambiarEstadoEmbarcacion(id: string, estado: string): Observable<any> {
    this.embarcaciones$ = null; // invalida cache
    return this.http.patch(`${this.apiUrl}/embarcaciones/${id}/estado`, { estado });
  }

  // AVISTAMIENTOS
  getAvistamientos(): Observable<Avistamiento[]> {
    return this.http.get<Avistamiento[]>(`${this.apiUrl}/avistamientos`);
  }

  crearAvistamiento(datos: { especie: string; zona: string; descripcion: string }): Observable<Avistamiento> {
    return this.http.post<Avistamiento>(`${this.apiUrl}/avistamientos`, datos);
  }

  eliminarAvistamiento(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.apiUrl}/avistamientos/${id}`);
  }

  votarAvistamiento(id: number): Observable<{ id: number; votos: number }> {
    return this.http.patch<{ id: number; votos: number }>(`${this.apiUrl}/avistamientos/${id}/votar`, {});
  }

  // PLANES DE VIAJE
  getPlanes(): Observable<Plan[]> {
    return this.http.get<Plan[]>(`${this.apiUrl}/planes`);
  }

  crearPlan(datos: Partial<Plan>): Observable<Plan> {
    return this.http.post<Plan>(`${this.apiUrl}/planes`, datos);
  }

  actualizarEstadoPlan(id: number, estado: string): Observable<{ id: number; estado: string }> {
    return this.http.patch<{ id: number; estado: string }>(`${this.apiUrl}/planes/${id}/estado`, { estado });
  }

  eliminarPlan(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.apiUrl}/planes/${id}`);
  }

  // PERFIL
  getPerfil(): Observable<Perfil> {
    return this.http.get<Perfil>(`${this.apiUrl}/perfil`);
  }

  actualizarPerfil(datos: Partial<Perfil>): Observable<{ mensaje: string }> {
    return this.http.patch<{ mensaje: string }>(`${this.apiUrl}/perfil`, datos);
  }

  // MANTENIMIENTOS
  getMantenimientos(): Observable<Mantenimiento[]> {
    return this.http.get<Mantenimiento[]>(`${this.apiUrl}/mantenimientos`);
  }

  crearMantenimiento(datos: Omit<Mantenimiento, 'id' | 'nombre_embarcacion'>): Observable<{ id: number; mensaje: string }> {
    return this.http.post<{ id: number; mensaje: string }>(`${this.apiUrl}/mantenimientos`, datos);
  }

  eliminarMantenimiento(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.apiUrl}/mantenimientos/${id}`);
  }

  // CONTACTO (página pública) Y SUS SOLICITUDES (administrador)
  enviarContacto(
    datos: Omit<SolicitudContacto, 'id' | 'estado' | 'fecha'> & { acepta: boolean; sitio_web: string },
  ): Observable<{ mensaje: string; demo: LoginResponse | null }> {
    return this.http.post<{ mensaje: string; demo: LoginResponse | null }>(`${this.apiUrl}/contacto`, datos);
  }

  getSolicitudes(): Observable<SolicitudContacto[]> {
    return this.http.get<SolicitudContacto[]>(`${this.apiUrl}/solicitudes`);
  }

  actualizarSolicitud(id: number, estado: SolicitudContacto['estado']): Observable<{ id: number; estado: string }> {
    return this.http.patch<{ id: number; estado: string }>(`${this.apiUrl}/solicitudes/${id}`, { estado });
  }

  eliminarSolicitud(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.apiUrl}/solicitudes/${id}`);
  }

  // RANKINGS
  getRankings(): Observable<any> {
    return this.http.get(`${this.apiUrl}/rankings`);
  }

  // CHAT COMUNIDAD
  getMensajes(): Observable<Mensaje[]> {
    return this.http.get<Mensaje[]>(`${this.apiUrl}/mensajes`);
  }

  enviarMensaje(datos: { texto: string; tipo: string }): Observable<Mensaje> {
    return this.http.post<Mensaje>(`${this.apiUrl}/mensajes`, datos);
  }

  eliminarMensaje(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.apiUrl}/mensajes/${id}`);
  }

  // AVISTAMIENTO CON FOTO (multipart/form-data)
  crearAvistamientoConFoto(datos: { especie: string; zona: string; descripcion: string }, foto?: File): Observable<Avistamiento> {
    const fd = new FormData();
    fd.append('especie',     datos.especie);
    fd.append('zona',        datos.zona);
    fd.append('descripcion', datos.descripcion);
    if (foto) fd.append('foto', foto, foto.name);
    return this.http.post<Avistamiento>(`${this.apiUrl}/avistamientos/con-foto`, fd);
  }

  // MAREAS
  getMareas(lat: number, lon: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/mareas?lat=${lat}&lon=${lon}`);
  }

  // TEMPORADAS Y VEDAS (dependen de la especie, la fecha, la latitud y la bodega)
  getTemporadas(
    filtro: { especie?: string; fecha?: string; lat?: number; bodega?: number },
  ): Observable<{ temporadas: Temporada[] }> {
    const params: Record<string, string | number> = {};
    for (const [clave, valor] of Object.entries(filtro)) if (valor) params[clave] = valor;
    return this.http.get<{ temporadas: Temporada[] }>(`${this.apiUrl}/vedas`, { params });
  }

  // FISHSCORE TENDENCIA
  getFishScoreTendencia(especie: string, limite = 20): Observable<any> {
    return this.http.get(`${this.apiUrl}/fishscore/tendencia?especie=${especie}&limite=${limite}`);
  }

  // SERVICIOS OPCIONALES ACTIVOS EN EL SERVIDOR
  getCapacidades(): Observable<{ ais: boolean; whatsapp: boolean }> {
    return this.http.get<{ ais: boolean; whatsapp: boolean }>(`${this.apiUrl}/capacidades`);
  }

  // AVISO DE MAR PARA MAÑANA
  getAvisoManana(puertoId: string): Observable<{ aviso: string | null }> {
    return this.http.get<{ aviso: string | null }>(`${this.apiUrl}/avisos/manana?puerto_id=${puertoId}`);
  }

  // AIS — TRÁFICO DE EMBARCACIONES
  getAisCercanos(lat: number, lon: number, radio = 50): Observable<any> {
    return this.http.get(`${this.apiUrl}/ais/cercanos?lat=${lat}&lon=${lon}&radio=${radio}`);
  }

  // FLOTA MULTI-EMBARCACION
  optimizarFlota(datos: { id_puerto: string; especie: string; combustible_pct: number; id_embarcaciones: string[] }): Observable<RepartoFlota> {
    return this.http.post<RepartoFlota>(`${this.apiUrl}/flota/optimizar`, datos);
  }

  // SOS
  enviarSOS(datos: { lat: number; lon: number; mensaje?: string }): Observable<SOSResponse> {
    return this.http.post<SOSResponse>(`${this.apiUrl}/sos`, datos);
  }

  // BITÁCORA DE CAPTURAS
  getBitacora(pagina = 1, limite = 20, especie?: string): Observable<{
    total: number; pagina: number; limite: number; paginas: number; capturas: BitacoraCaptura[];
  }> {
    let url = `${this.apiUrl}/bitacora?pagina=${pagina}&limite=${limite}`;
    if (especie) url += `&especie=${especie}`;
    return this.http.get<{ total: number; pagina: number; limite: number; paginas: number; capturas: BitacoraCaptura[]; }>(url);
  }

  /** Con `id_ruta` registra el regreso de esa ruta; repetirlo corrige la entrada. */
  crearEntradaBitacora(datos: {
    id_ruta?: number;
    id_embarcacion?: string;
    especie: string;
    kilos: number;
    lat?: number;
    lon?: number;
    zona_nombre?: string;
    precio_kg?: number;
    condicion_mar?: string;
    notas?: string;
  }): Observable<BitacoraCaptura & { mensaje: string }> {
    return this.http.post<BitacoraCaptura & { mensaje: string }>(`${this.apiUrl}/bitacora`, datos);
  }

  eliminarEntradaBitacora(id: number): Observable<{ mensaje: string; id: number }> {
    return this.http.delete<{ mensaje: string; id: number }>(`${this.apiUrl}/bitacora/${id}`);
  }

  getBitacoraResumen(): Observable<BitacoraResumen> {
    return this.http.get<BitacoraResumen>(`${this.apiUrl}/bitacora/resumen`);
  }

  // AVISTAMIENTOS PAGINADOS
  getAvistamientosFeed(pagina = 1, limite = 20, especie?: string): Observable<{
    total: number; pagina: number; paginas: number; avistamientos: Avistamiento[];
  }> {
    let url = `${this.apiUrl}/avistamientos/feed?pagina=${pagina}&limite=${limite}`;
    if (especie) url += `&especie=${especie}`;
    return this.http.get<{ total: number; pagina: number; paginas: number; avistamientos: Avistamiento[]; }>(url);
  }

  // ONBOARDING
  completarOnboarding(datos: { zona_habitual: string; tipo_pescador?: string; anos_experiencia?: number }): Observable<any> {
    return this.http.post(`${this.apiUrl}/onboarding/completar`, datos);
  }

  getOnboardingEstado(): Observable<{ onboarding_completo: boolean; tiene_telefono: boolean; tiene_zona: boolean }> {
    return this.http.get<{ onboarding_completo: boolean; tiene_telefono: boolean; tiene_zona: boolean }>(
      `${this.apiUrl}/onboarding/estado`
    );
  }
}
