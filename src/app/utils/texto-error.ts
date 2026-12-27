import { HttpErrorResponse } from '@angular/common/http';

/** Texto legible de un error del backend: `detail` puede ser texto, una lista de validación u objeto. */
export function textoError(err: HttpErrorResponse, porDefecto: string): string {
  const detalle = err?.error?.detail;
  if (typeof detalle === 'string') return detalle;
  if (Array.isArray(detalle)) {
    const textos = detalle.map((d) => String(d?.msg ?? '').replace(/^Value error, /, ''));
    return textos.filter(Boolean).join('. ') || porDefecto;
  }
  if (Array.isArray(detalle?.errores_embarcacion)) return detalle.errores_embarcacion.join('. ');
  return porDefecto;
}
