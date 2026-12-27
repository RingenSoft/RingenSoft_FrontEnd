/** Fecha AAAA-MM-DD del dispositivo. toISOString() usa UTC y de noche en Perú ya marca mañana. */
export function fechaLocal(diasDesdeHoy = 0): string {
  const f = new Date();
  f.setDate(f.getDate() + diasDesdeHoy);
  return f.toLocaleDateString('en-CA');
}
