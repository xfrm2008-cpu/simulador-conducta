/**
 * Figures drawn across all the groups of an experiment (one panel above the
 * group panels).
 */
import { fitHyperbola, type DataTable, type RatePoint } from '../engine';
import { drawScatter } from './chart';

/** Minutes left out at the start, while the rate settles. */
const WARMUP_MIN = 10;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Mean responses per minute and reinforcers per hour after the warm-up, from an operant minute table. */
export function ratePoint(table: DataTable): RatePoint | null {
  const rows = table.rows.slice(WARMUP_MIN);
  if (rows.length === 0) return null;
  let presses = 0;
  let reinforcers = 0;
  for (const r of rows) {
    presses += Number(r['respuestas'] ?? 0);
    reinforcers += Number(r['reforzadores'] ?? 0);
  }
  return { r: (60 * reinforcers) / rows.length, b: presses / rows.length };
}

/** Herrnstein's hyperbola (fig. 7.11): one point per group and the fitted curve. */
export class HerrnsteinFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Tasa de respuesta según la tasa de reforzamiento obtenida, un punto por rata');
    panel.append(
      el('h2', undefined, 'Hipérbola de Herrnstein: todas las ratas juntas'),
      el('h3', undefined, `Presiones por minuto según reforzadores por hora (desde el minuto ${WARMUP_MIN + 1})`),
      this.canvas,
      this.legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const pts = tables.map(ratePoint);
    const shown = pts.flatMap((p, i) => (p ? [{ x: p.r, y: p.b, color: this.colors[i % this.colors.length] as string, label: this.names[i] ?? '' }] : []));
    const fit = pts.filter((p): p is RatePoint => p !== null).length >= 3 ? fitHyperbola(pts.filter((p): p is RatePoint => p !== null)) : null;
    drawScatter(this.canvas, shown, fit ? (x) => (fit.k * x) / (x + fit.re) : null, 'Reforzadores por hora', 'Presiones/min');
    this.legend.innerHTML = fit
      ? `Línea punteada: B = k·R/(R + Re) con k ≈ <strong>${fit.k.toFixed(0)}</strong> presiones/min (tasa máxima) y Re ≈ <strong>${fit.re.toFixed(0)}</strong> reforzadores/h (lo que valen las demás conductas).`
      : 'Los puntos aparecen a partir del minuto 11 de la sesión.';
  }
}
