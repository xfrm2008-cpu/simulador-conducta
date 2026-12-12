/**
 * Figures drawn across all the groups of an experiment (one panel above the
 * group panels).
 */
import { fitHyperbola, type DataTable, type RatePoint } from '../engine';
import { drawLines, drawScatter } from './chart';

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

/** Pellets eaten in each phase, from an operant minute table (one phase = one price). */
export function phaseTotals(table: DataTable): number[] {
  const out: number[] = [];
  let current: unknown = undefined;
  for (const r of table.rows) {
    if (r['fase'] !== current) {
      current = r['fase'];
      out.push(0);
    }
    out[out.length - 1] = (out[out.length - 1] as number) + Number(r['reforzadores'] ?? 0);
  }
  return out;
}

/** Demand curves (fig. 7.15): pellets per session at each price, one line per group. */
export class DemandFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly prices: readonly number[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Bolitas consumidas en cada sesión según el precio, una línea por rata');
    panel.append(
      el('h2', undefined, 'Curvas de demanda: todas las ratas juntas'),
      el('h3', undefined, 'Bolitas consumidas en cada sesión según el precio (presiones por bolita)'),
      this.canvas,
      this.legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const series = tables.map((t, i) => ({
      label: this.names[i] ?? '',
      color: this.colors[i % this.colors.length] as string,
      values: this.prices.map((_, p) => phaseTotals(t)[p] ?? null),
    }));
    drawLines(this.canvas, series, 'Precio (presiones por bolita)', 20, undefined, {
      minPoints: this.prices.length,
      xTicks: this.prices.map((p) => `RF ${p}`),
    });
    this.legend.innerHTML = series
      .map((s) => `<span style="color:${s.color}">━ ${s.label}</span>`)
      .join(' &nbsp; ');
  }
}

/**
 * Suppression ratio of each phase after the first (the baseline), from an
 * operant minute table: B / (A + B), where A and B are the presses per minute
 * in the baseline and in the phase (Church, 1969; Camp et al., 1967). 0.5 =
 * no suppression, 0 = complete suppression.
 */
export function phaseSuppression(table: DataTable): (number | null)[] {
  const presses: number[] = [];
  const minutes: number[] = [];
  let current: unknown = undefined;
  for (const r of table.rows) {
    if (r['fase'] !== current) {
      current = r['fase'];
      presses.push(0);
      minutes.push(0);
    }
    presses[presses.length - 1] = (presses[presses.length - 1] as number) + Number(r['respuestas'] ?? 0);
    minutes[minutes.length - 1] = (minutes[minutes.length - 1] as number) + 1;
  }
  if (presses.length === 0) return [];
  const a = (presses[0] as number) / (minutes[0] as number);
  return presses.slice(1).map((p, i) => {
    const b = p / (minutes[i + 1] as number);
    return a + b === 0 ? null : b / (a + b);
  });
}

/** Punishment (figs. 2.15B and 2.17B): suppression ratio in each session, one line per group. */
export class SuppressionFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly phaseNames: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Razón de supresión en cada sesión, una línea por rata');
    panel.append(
      el('h2', undefined, 'Castigo: todas las ratas juntas'),
      el('h3', undefined, 'Razón de supresión en cada sesión: presiones de la sesión / (presiones de la línea base + presiones de la sesión)'),
      this.canvas,
      this.legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const n = this.phaseNames.length;
    const series = tables.map((t, i) => ({
      label: this.names[i] ?? '',
      color: this.colors[i % this.colors.length] as string,
      values: phaseSuppression(t).slice(0, n),
    }));
    drawLines(this.canvas, series, 'Sesión', 0.6, (v) => v.toFixed(2), { minPoints: n, xTicks: this.phaseNames });
    this.legend.innerHTML =
      series.map((s) => `<span style="color:${s.color}">━ ${s.label}</span>`).join(' &nbsp; ') +
      ' &nbsp; · <span class="muted">0.5 = sin supresión; 0 = la rata dejó de presionar</span>';
  }
}
