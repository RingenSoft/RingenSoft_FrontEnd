import { CapturaEstimada } from '../services/api.service';

/** '22.7 a 82.2 TM', '2 TM' o 'Sin datos' */
export function textoCaptura(c?: CapturaEstimada | null): string {
  if (!c || c.tm === null) return 'Sin datos';
  return c.min !== c.max ? `${c.min} a ${c.max} TM` : `${c.tm} TM`;
}

/** Puntos de FishScore que no compensan gastar más combustible. */
const DIFERENCIA_MINIMA = 3;

/** Índice de la ruta que gasta menos entre las que tienen casi el mejor FishScore. */
export function indiceRecomendada(
  rutas: { fish_score_promedio: number; combustible_usado_l: number }[],
): number {
  const mejor = Math.max(...rutas.map((r) => r.fish_score_promedio));
  return rutas.reduce((elegida, r, i) => {
    if (r.fish_score_promedio < mejor - DIFERENCIA_MINIMA) return elegida;
    return elegida < 0 || r.combustible_usado_l < rutas[elegida].combustible_usado_l ? i : elegida;
  }, -1);
}
