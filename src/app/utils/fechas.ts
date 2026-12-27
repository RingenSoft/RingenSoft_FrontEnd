/** Fecha AAAA-MM-DD del dispositivo. toISOString() usa UTC y de noche en Perú ya marca mañana. */
export function fechaLocal(diasDesdeHoy = 0): string {
  const f = new Date();
  f.setDate(f.getDate() + diasDesdeHoy);
  return f.toLocaleDateString('en-CA');
}

/** Días desde hoy hasta una fecha YYYY-MM-DD: 0 es hoy, negativo ya pasó. */
export function diasHasta(fecha: string): number {
  return Math.round((Date.parse(fecha) - Date.parse(fechaLocal())) / 86_400_000);
}
