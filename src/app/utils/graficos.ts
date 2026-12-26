import {
  BarController, BarElement, CategoryScale, Chart, ChartOptions, LinearScale, Tooltip,
} from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

/** Se evalúa al dibujar: basta `chart.update()` para tomar el tema nuevo. */
const color = (variable: string) => () =>
  getComputedStyle(document.documentElement).getPropertyValue(variable).trim();

const opciones = (eje: 'x' | 'y'): ChartOptions<'bar'> => {
  const texto = { color: color('--text-secondary'), font: { family: 'Atkinson Hyperlegible Next', size: 13 } };
  const valores = {
    beginAtZero: true,
    border: { display: false },
    grid: { color: color('--border-subtle') },
    ticks: { ...texto, precision: 0, maxTicksLimit: 5 },
  };
  const categorias = {
    border: { color: color('--border-mid') },
    grid: { display: false },
    ticks: texto,
  };
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: eje,
    plugins: { legend: { display: false } },
    scales: eje === 'x' ? { x: categorias, y: valores } : { x: valores, y: categorias },
  } as ChartOptions<'bar'>;
};

/** Distancia de las últimas rutas; la captura registrada se lee al pasar el cursor. */
export function graficoRutas(
  canvas: HTMLCanvasElement,
  rutas: { distancia?: number; captura_real?: number }[],
): Chart {
  const base = opciones('x');
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels: rutas.map((_, i) => `R${i + 1}`),
      datasets: [
        {
          label: 'Distancia (km)',
          data: rutas.map((r) => r.distancia ?? 0),
          backgroundColor: color('--accent-cyan'),
          maxBarThickness: 36,
        },
      ],
    },
    options: {
      ...base,
      plugins: {
        ...base.plugins,
        tooltip: {
          callbacks: { afterLabel: (c) => `Captura registrada: ${rutas[c.dataIndex].captura_real ?? '—'} TM` },
        },
      },
    },
  });
}

export function graficoEspecies(
  canvas: HTMLCanvasElement,
  datos: { especie: string; rutas: number }[],
): Chart {
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels: datos.map((d) => d.especie),
      datasets: [
        {
          label: 'Rutas',
          data: datos.map((d) => d.rutas),
          backgroundColor: color('--accent-ruta'),
          maxBarThickness: 28,
        },
      ],
    },
    options: opciones('y'),
  });
}
