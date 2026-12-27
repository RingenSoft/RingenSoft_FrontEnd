import * as L from 'leaflet';

const ESRI = 'https://services.arcgisonline.com/ArcGIS/rest/services/Ocean';

/** Fondo oceánico de Esri (no pide clave) más las señales marítimas de OpenSeaMap. */
export function agregarCapasBase(mapa: L.Map): void {
  const opciones = { maxNativeZoom: 10, maxZoom: 16 };
  L.tileLayer(`${ESRI}/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}`, {
    ...opciones,
    className: 'capa-fondo',
    attribution: 'Fondo: Esri, GEBCO, NOAA, Garmin',
  }).addTo(mapa);
  L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
    attribution: '© OpenSeaMap',
    opacity: 0.8,
  }).addTo(mapa);
}

export function iconoPuerto(nombre: string): L.DivIcon {
  return L.divIcon({
    html: `<span class="marca-puerto${nombre === 'Coishco' ? ' arriba' : ''}">${nombre}</span>`,
    className: '',
    iconSize: [0, 0],
  });
}

export function iconoNumero(texto: string | number, color: string): L.DivIcon {
  return L.divIcon({
    html: `<span class="marca-numero" style="background:${color}">${texto}</span>`,
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}
