import { indiceRecomendada, textoCaptura } from './rutas';

const ruta = (fish_score_promedio: number, combustible_usado_l: number) => ({
  fish_score_promedio,
  combustible_usado_l,
});

describe('rutas', () => {
  it('recomienda la más barata entre las que tienen casi el mejor puntaje', () => {
    expect(indiceRecomendada([ruta(66, 200), ruta(67, 265), ruta(50, 90)])).toBe(0);
    expect(indiceRecomendada([ruta(50, 90), ruta(67, 265)])).toBe(1);
  });

  it('no inventa una captura cuando no hay datos', () => {
    const base = { origen: 'SIN_DATOS' as const, detalle: '' };
    expect(textoCaptura({ ...base, tm: null, min: null, max: null })).toBe('Sin datos');
    expect(textoCaptura({ ...base, tm: 2, min: 1, max: 3 })).toBe('1 a 3 TM');
    expect(textoCaptura({ ...base, tm: 2, min: 2, max: 2 })).toBe('2 TM');
  });
});
