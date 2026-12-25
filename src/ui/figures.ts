/**
 * Figures drawn across all the groups of an experiment (one panel above the
 * group panels).
 */
import { errorsAfter, fitHyperbola, type DataTable, type RatePoint } from '../engine';
import { drawBars } from './bars';
import { drawLines, drawScatter } from './chart';
import type { BarRow, LineSeries } from './plots';
import { esc } from './html';

/** Minutes left out at the start, while the rate settles. */
const WARMUP_MIN = 10;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** "63 %" */
const percent = (v: number) => `${Math.round(v)} %`;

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
/** Matching law (fig. 7.9): % of presses on the left lever against % of reinforcers there, one point per group. */
export class MatchingFigure {
  private readonly canvas = el('canvas');
  private readonly note = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Porcentaje de presiones en la palanca izquierda según el porcentaje de reforzadores obtenidos en ella');
    panel.append(
      el('h2', undefined, 'Ley de igualación: todas las ratas juntas'),
      el('h3', undefined, 'Porcentaje de presiones en la palanca izquierda según el porcentaje de reforzadores obtenidos en ella (fig. 7.9)'),
      this.canvas,
      this.note,
    );
    this.note.textContent = 'Línea punteada: igualación perfecta (el mismo porcentaje de presiones que de reforzadores).';
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const points = tables.flatMap((t, i) => {
      const sum = (c: string) => t.rows.reduce((a, r) => a + Number(r[c] ?? 0), 0);
      const p = sum('presiones_izq') + sum('presiones_der');
      const r = sum('reforzadores_izq') + sum('reforzadores_der');
      if (p === 0 || r === 0) return [];
      return [{ x: (100 * sum('reforzadores_izq')) / r, y: (100 * sum('presiones_izq')) / p, color: this.colors[i % this.colors.length] as string, label: this.names[i] ?? '' }];
    });
    drawScatter(this.canvas, points, () => (x) => x, '% de reforzadores en la izquierda', '% de presiones', { xMax: 100, yMax: 100 });
  }
}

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
    const points = tables.flatMap((t, i) => {
      const p = ratePoint(t);
      return p ? [{ x: p.r, y: p.b, color: this.colors[i % this.colors.length] as string, label: this.names[i] ?? '' }] : [];
    });
    const fit = (ps: readonly { x: number; y: number }[]) => (ps.length >= 3 ? fitHyperbola(ps.map((p): RatePoint => ({ r: p.x, b: p.y }))) : null);
    drawScatter(
      this.canvas,
      points,
      (ps) => {
        const f = fit(ps);
        return f && ((x) => (f.k * x) / (x + f.re));
      },
      'Reforzadores por hora',
      'Presiones/min',
      {
        onDraw: (ps) => {
          const f = fit(ps);
          this.legend.innerHTML = f
            ? `Línea punteada: B = k·R/(R + Re) con k ≈ <strong>${f.k.toFixed(0)}</strong> presiones/min (tasa máxima) y Re ≈ <strong>${f.re.toFixed(0)}</strong> reforzadores/h (lo que valen las demás conductas).`
            : 'Los puntos aparecen a partir del minuto 11 de la sesión.';
        },
      },
    );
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
      .map((s) => `<span style="color:${esc(s.color)}">━ ${esc(s.label)}</span>`)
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
      series.map((s) => `<span style="color:${esc(s.color)}">━ ${esc(s.label)}</span>`).join(' &nbsp; ') +
      ' &nbsp; · <span class="muted">0.5 = sin supresión; 0 = la rata dejó de presionar</span>';
  }
}

/** Share of trials of the last phase in which the rat escaped or avoided the shock, from an avoidance trial table. */
export function testEscapeShare(table: DataTable): number | null {
  const last = table.rows[table.rows.length - 1];
  if (!last) return null;
  const rows = table.rows.filter((r) => r['fase'] === last['fase']);
  return rows.filter((r) => r['resultado'] === 'evita' || r['resultado'] === 'escapa').length / rows.length;
}

/** Learned helplessness (fig. 10.11): shocks escaped or avoided in the test, one bar per group. */
export class EscapeTestFigure {
  private readonly bars = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly testPhase: string,
  ) {
    const panel = el('article', 'group figure');
    panel.append(
      el('h2', undefined, 'Desamparo aprendido: todas las ratas juntas'),
      el('h3', undefined, 'Choques escapados o evitados en la prueba (fase 2), como en la fig. 10.11'),
      this.bars,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows = tables.map((t, i): BarRow => {
      const testRows = t.rows.filter((r) => r['fase'] === this.testPhase);
      return { label: this.names[i] ?? '', value: testRows.length ? testEscapeShare({ columns: t.columns, rows: testRows }) : null, color: this.colors[i % this.colors.length] as string };
    });
    drawBars(this.bars, rows, { max: () => 1, format: (v) => `${Math.round(100 * v)} %` });
  }
}

/** Presses per minute in the last phase (the test), from an operant minute table. */
export function lastPhaseRate(table: DataTable): number | null {
  const last = table.rows[table.rows.length - 1];
  if (!last) return null;
  const rows = table.rows.filter((r) => r['fase'] === last['fase']);
  return rows.reduce((a, r) => a + Number(r['respuestas'] ?? 0), 0) / rows.length;
}

/** Habits (fig. 10.23): presses per minute in the extinction test, one bar per group. */
export class TestRateFigure {
  private readonly bars = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly testPhases: string[],
    figureLabel = '10.23',
  ) {
    const panel = el('article', 'group figure');
    panel.append(
      el('h2', undefined, 'Prueba en extinción: todas las ratas juntas'),
      el('h3', undefined, `Presiones por minuto en la prueba (fig. ${figureLabel})`),
      this.bars,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows = tables.map((t, i): BarRow => {
      const test = t.rows.filter((r) => r['fase'] === this.testPhases[i]);
      return {
        label: this.names[i] ?? '',
        value: test.length ? lastPhaseRate({ columns: t.columns, rows: test }) : null,
        color: this.colors[Math.floor(i / 2) % this.colors.length] as string,
        ...(i % 2 === 0 ? { opacity: 0.6 } : {}),
      };
    });
    drawBars(this.bars, rows, { max: (rs) => Math.max(20, ...rs.map((r) => r.value ?? 0)), format: (v) => v.toFixed(1) });
  }
}

/** One habituation block: share of presentations with a response, and the mean model probability. */
export interface HabituationBlock {
  block: number;
  phase: string;
  responded: number;
  probability: number;
}

/** Per-block summary of a habituation trial table (see habituationTrialsTable). */
export function habituationBlocks(table: DataTable): HabituationBlock[] {
  const out: HabituationBlock[] = [];
  const n: number[] = [];
  for (const r of table.rows) {
    const b = Number(r['bloque']) - 1;
    const cur = out[b] ?? { block: b + 1, phase: String(r['fase']), responded: 0, probability: 0 };
    cur.responded += Number(r['responde']);
    cur.probability += Number(r['probabilidad']);
    out[b] = cur;
    n[b] = (n[b] ?? 0) + 1;
  }
  return out.map((x, i) => ({ ...x, responded: x.responded / (n[i] as number), probability: x.probability / (n[i] as number) }));
}

/** Text that says which blocks belong to which phase. */
export function blockPhasesText(blocks: readonly HabituationBlock[]): string {
  const ranges: { phase: string; from: number; to: number }[] = [];
  for (const b of blocks) {
    const last = ranges.at(-1);
    if (last && last.phase === b.phase) last.to = b.block;
    else ranges.push({ phase: b.phase, from: b.block, to: b.block });
  }
  if (ranges.length > 6 && ranges.every((r) => r.from === r.to)) return `Cada bloque es una fase (${ranges[0]?.phase} … ${ranges.at(-1)?.phase}).`;
  return ranges.map((r) => `${r.from === r.to ? `bloque ${r.from}` : `bloques ${r.from}-${r.to}`}: ${r.phase}`).join(' · ');
}

/**
 * Phase separators for the comparison chart: only when every group shares the same phase sequence
 * and the phases are few and span several blocks (otherwise the labels would crowd the band).
 */
function phaseMarks(blocks: readonly (readonly HabituationBlock[])[]): { phases?: readonly string[] } {
  const first = blocks[0];
  if (!first || blocks.some((b) => b.length !== first.length || b.some((x, i) => x.phase !== first[i]?.phase))) return {};
  const names = first.map((b) => b.phase);
  const runs = names.filter((n, i) => i === 0 || names[i - 1] !== n).length;
  return runs > 1 && runs <= 12 && runs < names.length ? { phases: names } : {};
}

/** Habituation curves of every group together: share of presentations with a response per block, as the book plots them. */
export class HabituationFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');
  private readonly phases = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    figureLabel = '',
    /** With big blocks the observed share is smooth, as in the book; with small ones the model's probability reads better. */
    private readonly observed = true,
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Porcentaje de presentaciones con respuesta por bloque en todos los grupos');
    this.legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos'),
      el('h3', undefined, observed ? `Porcentaje de presentaciones con respuesta, por bloque${figureLabel ? ` (fig. ${figureLabel})` : ''}` : `Probabilidad de responder por bloque (promedio del modelo; con bloques pequeños el porcentaje observado salta mucho)${figureLabel ? ` · fig. ${figureLabel}` : ''}`),
      this.canvas,
      this.legend,
      this.phases,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const blocks = tables.map(habituationBlocks);
    drawLines(
      this.canvas,
      blocks.map((b, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: b.map((x) => (this.observed ? x.responded : x.probability)) })),
      'Bloques',
      1,
      (v) => `${Math.round(v * 100)} %`,
      phaseMarks(blocks),
    );
    const longest = blocks.reduce((a, b) => (b.length > a.length ? b : a), [] as HabituationBlock[]);
    this.phases.textContent = blockPhasesText(longest);
  }
}

/** Focal and general search per minute of CS (CS minus pre-CS), over the last trials with a CS. */
export function searchRates(table: DataTable, lastTrials = 10): { focal: number; general: number } | null {
  const rows = table.rows.filter((r) => r['recorridos_EC'] !== undefined && r['recorridos_EC'] !== '').slice(-lastTrials);
  if (rows.length === 0) return null;
  let focal = 0;
  let general = 0;
  let minutes = 0;
  for (const r of rows) {
    focal += Number(r['entradas_comedero_EC']) - Number(r['entradas_comedero_pre_EC']);
    general += Number(r['recorridos_EC']) - Number(r['recorridos_pre_EC']);
    minutes += Number(r['duracion_EC_s']) / 60;
  }
  return { focal: focal / minutes, general: general / minutes };
}

/** Behavior systems (fig. 5.19): focal search (food cup) and general search (crossings), one bar per group. */
export class BehaviorSystemFigure {
  private readonly focal = el('div', 'test-results');
  private readonly general = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos: últimos 10 ensayos'),
      el('h3', undefined, 'A. Búsqueda focal: entradas al comedero por minuto de EC, menos las de antes del EC'),
      this.focal,
      el('h3', undefined, 'B. Búsqueda general: recorridos de la caja por minuto de EC, menos los de antes del EC'),
      this.general,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const values = tables.map((t) => searchRates(t));
    this.bars(this.focal, values.map((v) => (v ? v.focal : null)));
    this.bars(this.general, values.map((v) => (v ? v.general : null)));
  }

  private bars(box: HTMLElement, values: (number | null)[]): void {
    const rows = values.map((value, i): BarRow => ({ label: this.names[i] ?? '', value, color: this.colors[i % this.colors.length] as string }));
    drawBars(box, rows, { max: (rs) => Math.max(1, ...rs.map((r) => r.value ?? 0)), format: (v) => v.toFixed(1) });
  }
}

/** Peak procedure: mean presses per minute per bin of the empty trials in the second half, from a timing table. */
export function peakRates(table: DataTable): { binS: number; rates: number[] } | null {
  const rows = table.rows.filter((r) => r['tarea'] === 'pico');
  if (rows.length === 0) return null;
  const maxTrial = Math.max(...rows.map((r) => Number(r['ensayo'])));
  const probes = rows.filter((r) => Number(r['ensayo_vacio']) === 1 && Number(r['ensayo']) > maxTrial / 2);
  if (probes.length === 0) return null;
  const binS = Number(probes[0]?.['ancho_bin_s']);
  const sums = new Map<number, { n: number; sum: number }>();
  for (const r of probes) {
    const b = Math.round(Number(r['tiempo_s']) / binS - 0.5);
    const cur = sums.get(b) ?? { n: 0, sum: 0 };
    cur.n++;
    cur.sum += Number(r['respuestas']);
    sums.set(b, cur);
  }
  const bins = Math.max(...sums.keys()) + 1;
  const rates = Array.from({ length: bins }, (_, b) => {
    const c = sums.get(b);
    return c ? (c.sum / c.n / binS) * 60 : 0;
  });
  return { binS, rates };
}

/** Peak procedure (fig. 8.28): every group on absolute time, and on time as a proportion of its interval. */
export class PeakFigure {
  private readonly absolute = el('canvas');
  private readonly relative = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    const legend = el('div', 'status');
    legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
    this.absolute.setAttribute('role', 'img');
    this.absolute.setAttribute('aria-label', 'Tasa de presiones según el tiempo, todos los grupos');
    this.relative.setAttribute('role', 'img');
    this.relative.setAttribute('aria-label', 'Tasa de presiones según la proporción del intervalo, todos los grupos');
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos: ensayos vacíos'),
      el('h3', undefined, 'Presiones por minuto según los segundos desde que se enciende la luz (fig. 8.28, arriba)'),
      this.absolute,
      el('h3', undefined, 'Las mismas curvas según la proporción del intervalo reforzado: se superponen (fig. 8.28, abajo)'),
      this.relative,
      legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const curves = tables.map((t) => peakRates(t));
    const valid = curves.filter((c): c is { binS: number; rates: number[] } => c !== null);
    if (valid.length === 0) return;
    // Absolute time: resample every curve on the finest grid.
    const step = Math.min(...valid.map((c) => c.binS));
    const span = Math.max(...valid.map((c) => c.binS * c.rates.length));
    const points = Math.round(span / step);
    const series = curves.map((c, i) => ({
      label: this.names[i] ?? '',
      color: this.colors[i % this.colors.length] as string,
      values: Array.from({ length: points }, (_, k) => {
        if (!c) return null;
        const b = Math.floor((k * step) / c.binS);
        return b < c.rates.length ? (c.rates[b] as number) : null;
      }),
    }));
    drawLines(this.absolute, series, 'Segundos desde que se enciende la luz', 30, (v) => v.toFixed(0), {
      minPoints: points,
      xTicks: Array.from({ length: points }, (_, k) => (Math.round(k * step) % 20 === 0 ? String(Math.round(k * step)) : '')),
    });
    // Relative time: the same number of bins per interval in every group.
    const bins = Math.max(...valid.map((c) => c.rates.length));
    drawLines(
      this.relative,
      curves.map((c, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: c ? c.rates : [] })),
      'Proporción del intervalo reforzado',
      30,
      (v) => v.toFixed(0),
      { minPoints: bins, xTicks: Array.from({ length: bins }, (_, b) => (b % 5 === 0 ? (b / 10).toFixed(1) : '')) },
    );
  }
}

/** Bisection: share of "long" choices per test duration in the last phase, from a timing table. */
export function bisectionPoints(table: DataTable): { durationS: number; long: number }[] {
  const rows = table.rows.filter((r) => r['tarea'] === 'biseccion');
  const lastPhase = rows.at(-1)?.['fase'];
  const by = new Map<number, { n: number; long: number }>();
  for (const r of rows.filter((x) => x['fase'] === lastPhase)) {
    const d = Number(r['duracion_s']);
    const cur = by.get(d) ?? { n: 0, long: 0 };
    cur.n++;
    if (r['eleccion'] === 'larga') cur.long++;
    by.set(d, cur);
  }
  return [...by].sort((a, b) => a[0] - b[0]).map(([durationS, c]) => ({ durationS, long: c.long / c.n }));
}

/** Bisection: every group on a relative scale (duration / short duration). */
export class BisectionFigure {
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    const legend = el('div', 'status');
    legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Elecciones de larga según la duración relativa, todos los grupos');
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos: prueba'),
      el('h3', undefined, 'Elecciones de "larga" según la duración, como múltiplo de la señal corta (la media geométrica es ×2)'),
      this.canvas,
      legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const curves = tables.map((t) => bisectionPoints(t));
    const n = Math.max(0, ...curves.map((c) => c.length));
    if (n === 0) return;
    const ref = curves.find((c) => c.length === n) ?? [];
    const short = ref[0]?.durationS ?? 1;
    drawLines(
      this.canvas,
      curves.map((c, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: c.map((p) => p.long) })),
      'Duración / duración corta',
      1,
      (v) => `${Math.round(v * 100)} %`,
      { minPoints: n, xTicks: ref.map((p) => `×${(p.durationS / short).toFixed(1)}`) },
    );
  }
}

/** PIT summary from a PIT table (same as pitSummary, but from the CSV columns). */
export function pitSummaryFromTable(table: DataTable): { baseline: number; same: number; different: number; general: number } | null {
  if (table.rows.length === 0) return null;
  const acc: Record<string, [number, number]> = { baseline: [0, 0], mismo_resultado: [0, 0], otro_resultado: [0, 0], general: [0, 0] };
  for (const r of table.rows) {
    const min = Number(r['duracion_s']) / 60;
    for (const side of ['izq', 'der']) {
      const b = acc['baseline'] as [number, number];
      b[0] += Number(r[`${side}_pre_EC`]);
      b[1] += min;
      const k = acc[String(r[`relacion_${side}`])] as [number, number];
      k[0] += Number(r[`${side}_EC`]);
      k[1] += min;
    }
  }
  const per = (x: [number, number]) => (x[1] > 0 ? x[0] / x[1] : 0);
  return { baseline: per(acc['baseline'] as [number, number]), same: per(acc['mismo_resultado'] as [number, number]), different: per(acc['otro_resultado'] as [number, number]), general: per(acc['general'] as [number, number]) };
}

/** PIT (fig. 9.16): the summary bars of every group on the same scale. */
export class PitFigure {
  private readonly boxes: HTMLElement[];

  constructor(
    parent: HTMLElement,
    names: string[],
    private readonly draw: (box: HTMLElement, summary: ReturnType<typeof pitSummaryFromTable>, max: number) => void,
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Todos los grupos juntos: presiones por minuto en la prueba (fig. 9.16B y C)'));
    this.boxes = names.map((n) => {
      const box = el('div', 'test-results');
      panel.append(el('h3', undefined, n), box);
      return box;
    });
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const sums = tables.map((t) => pitSummaryFromTable(t));
    const max = Math.max(1, ...sums.flatMap((x) => (x ? [x.baseline, x.same, x.different, x.general] : [])));
    sums.forEach((x, i) => this.draw(this.boxes[i] as HTMLElement, x, max));
  }
}

/** Mean licks per minute by kind of water, in the rows of one phase of a drink table. */
export function drinkPhaseMeans(table: DataTable, phaseName: string): { water: string; licksPerMin: number }[] {
  const by = new Map<string, { sum: number; n: number }>();
  for (const r of table.rows) {
    if (r['fase'] !== phaseName) continue;
    const k = String(r['agua']);
    const cur = by.get(k) ?? { sum: 0, n: 0 };
    cur.sum += Number(r['lametones_por_min']);
    cur.n++;
    by.set(k, cur);
  }
  return [...by].map(([water, v]) => ({ water, licksPerMin: v.sum / v.n }));
}

/** Water bottle experiments (figs. 2.16C, 2.19, 6.1): every group on the same scale. */
export class DrinkFigure {
  private readonly boxes: HTMLElement[] = [];
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly mode: 'bars' | 'lines' | 'test-lines',
    private readonly lastPhases: string[],
    figureLabel: string,
    private readonly baseLicks = 300,
  ) {
    const panel = el('article', 'group figure');
    if (mode === 'bars') {
      panel.append(el('h2', undefined, `Todos los grupos juntos: lametones por minuto en la prueba (fig. ${figureLabel})`));
      this.boxes = names.map((n) => {
        const box = el('div', 'test-results');
        panel.append(el('h3', undefined, n), box);
        return box;
      });
    } else {
      const legend = el('div', 'status');
      legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
      this.canvas.setAttribute('role', 'img');
      const what = mode === 'lines' ? 'consumo en cada bebida como proporción de la primera' : 'consumo en cada bebida de la prueba como proporción de la primera bebida';
      this.canvas.setAttribute('aria-label', `${what[0]?.toUpperCase()}${what.slice(1)}, todos los grupos`);
      panel.append(el('h2', undefined, `Todos los grupos juntos: ${what} (fig. ${figureLabel})`), this.canvas, legend);
    }
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    if (this.mode === 'test-lines') {
      // As in fig. 6.2: only the test drinks, as a proportion of the first drink of the experiment (before any illness).
      const series = tables.map((t, i) => {
        const base = Number(t.rows[0]?.['lametones_por_min']) || 1;
        const test = t.rows.filter((r) => r['fase'] === this.lastPhases[i]).map((r) => Number(r['lametones_por_min']) / base);
        return { label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: test };
      });
      drawLines(this.canvas, series, 'Ensayo de prueba', 1, (v) => v.toFixed(1), { minPoints: Math.max(1, ...series.map((x) => x.values.length)) });
      return;
    }
    if (this.mode === 'lines') {
      const n = Math.max(1, ...tables.map((t) => t.rows.length));
      drawLines(
        this.canvas,
        // As in fig. 6.1: intake as a proportion of the first drink (the baseline, before any illness).
        tables.map((t, i) => {
          const licks = t.rows.map((r) => Number(r['lametones_por_min']));
          const base = licks[0] || 1;
          return { label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: licks.map((v) => v / base) };
        }),
        'Bebida',
        1,
        (v) => v.toFixed(1),
        { minPoints: n },
      );
      return;
    }
    tables.forEach((t, i) => {
      const rows = drinkPhaseMeans(t, this.lastPhases[i] ?? '').map((m): BarRow => ({ label: m.water, value: m.licksPerMin, color: this.colors[i % this.colors.length] as string }));
      drawBars(this.boxes[i] as HTMLElement, rows, { max: () => this.baseLicks * 1.2, format: (v) => v.toFixed(0), empty: 'La prueba llega al final.' });
    });
  }
}

/** Mean of the `supresion_quinto_k` columns over the last `last` rows of a table. */
export function csPartsFromTable(table: DataTable, last = 10): (number | null)[] {
  const cols = table.columns.filter((c) => c.startsWith('supresion_quinto_'));
  const rows = table.rows.slice(-last);
  return cols.map((c) => {
    const v = rows.map((r) => r[c]).filter((x): x is number => typeof x === 'number');
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  });
}

/** Inhibition of delay (fig. 8.29A): suppression by relative time in the CS, every group. */
export class DelayInhibitionFigure {
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly minTrials: number,
  ) {
    const panel = el('article', 'group figure');
    const legend = el('div', 'status');
    legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Razón de supresión según la proporción del EC, todos los grupos');
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos: razón de supresión según la proporción del EC transcurrida, últimos 10 ensayos (fig. 8.29A)'),
      this.canvas,
      legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    drawLines(
      this.canvas,
      tables.map((t, i) => ({
        label: this.names[i] ?? '',
        color: this.colors[i % this.colors.length] as string,
        values: t.rows.length >= this.minTrials ? csPartsFromTable(t) : [],
      })),
      'Proporción del EC transcurrida',
      0.5,
      (v) => v.toFixed(2),
      { minPoints: 5, xTicks: ['0.2', '0.4', '0.6', '0.8', '1.0'] },
    );
  }
}

/** Rows of a pigeon trial table with the key lit. */
function keyRows(table: DataTable): DataTable['rows'] {
  return table.rows.filter((r) => typeof r['picotazos_EC'] === 'number');
}

/** Key pecks per second in blocks of `block` trials with the key lit. */
export function peckBlocksFromTable(table: DataTable, csDurationS: number, block = 20): number[] {
  const rows = keyRows(table);
  const out: number[] = [];
  for (let i = 0; i + block <= rows.length; i += block) {
    out.push(rows.slice(i, i + block).reduce((a, r) => a + Number(r['picotazos_EC']), 0) / block / csDurationS);
  }
  return out;
}

/** % of the time near the key with the key lit and before, over the last `last` trials with the key lit. */
export function nearKeyFromTable(table: DataTable, last = 40): { cs: number; pre: number } | null {
  const rows = keyRows(table).slice(-last);
  if (rows.length < Math.min(last, 20)) return null;
  const mean = (c: string) => rows.reduce((a, r) => a + Number(r[c]), 0) / rows.length;
  return { cs: mean('junto_tecla_EC_pct'), pre: mean('junto_tecla_pre_EC_pct') };
}

/** Pigeons: autoshaping curves (fig. 3.7B) or approach and withdrawal (fig. 2.13), every group. */
export class PigeonFigure {
  private readonly canvas = el('canvas');
  private readonly boxes: HTMLElement[] = [];

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly mode: 'autoshaping' | 'sign-tracking',
    private readonly csDurationS: number,
  ) {
    const panel = el('article', 'group figure');
    if (mode === 'autoshaping') {
      const legend = el('div', 'status');
      legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
      this.canvas.setAttribute('role', 'img');
      this.canvas.setAttribute('aria-label', 'Picotazos por segundo en bloques de 20 ensayos, todos los grupos');
      panel.append(el('h2', undefined, 'Todos los grupos juntos: picotazos por segundo a la tecla iluminada, bloques de 20 ensayos (fig. 3.7B)'), this.canvas, legend);
    } else {
      panel.append(el('h2', undefined, 'Todos los grupos juntos: porcentaje del tiempo junto a la tecla, últimos 40 ensayos con la tecla (fig. 2.13)'));
      this.boxes = names.map((n) => {
        const box = el('div', 'test-results');
        panel.append(el('h3', undefined, n), box);
        return box;
      });
    }
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    if (this.mode === 'autoshaping') {
      drawLines(
        this.canvas,
        tables.map((t, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: peckBlocksFromTable(t, this.csDurationS) })),
        'Bloques de 20 ensayos',
        1,
        (v) => v.toFixed(2),
      );
      return;
    }
    tables.forEach((t, i) => {
      const x = nearKeyFromTable(t);
      const rows: BarRow[] = x
        ? [
            { label: 'Tecla encendida', value: x.cs, color: this.colors[i % this.colors.length] as string },
            { label: 'El mismo tiempo antes', value: x.pre, color: '#b9ad94' },
          ]
        : [];
      drawBars(this.boxes[i] as HTMLElement, rows, { max: () => 100, format: percent, empty: 'Faltan ensayos.' });
    });
  }
}

/** Total pecks to each test value, from a key components table. */
export function gradientFromTable(table: DataTable): { value: number; pecks: number }[] {
  const col = table.columns.find((c) => c.startsWith('valor_'));
  if (!col) return [];
  const by = new Map<number, number>();
  for (const r of table.rows) {
    const v = r[col];
    if (r['prueba'] !== true || typeof v !== 'number' || r['frente_a']) continue;
    by.set(v, (by.get(v) ?? 0) + Number(r['picotazos']));
  }
  return [...by].sort((a, b) => a[0] - b[0]).map(([value, pecks]) => ({ value, pecks }));
}

/** Horizontal bars with the % of choices of the first key of each pair. */
export function renderChoiceBars(box: HTMLElement, pairs: readonly { label: string; pct: number }[], color: string): void {
  drawBars(
    box,
    pairs.map((p) => ({ label: p.label, value: p.pct, color })),
    { max: () => 100, format: percent, empty: 'La prueba de elección llega al final.' },
  );
}

/** Old vs new pictures in a categorization transfer test (fig. 8.5). */
export function renderCategoryTransfer(box: HTMLElement, t: { old: number | null; fresh: number | null }, color: string): void {
  const rows: BarRow[] =
    t.old === null && t.fresh === null
      ? []
      : [
          { label: 'Imágenes del entrenamiento', value: t.old, color },
          { label: 'Imágenes nuevas', value: t.fresh, color },
        ];
  drawBars(box, rows, { max: () => 100, format: percent, empty: 'La prueba de transferencia llega al final.' });
}

/** Categorization transfer from a trials table: % correct with old and new pictures. */
export function categoryTransferFromTable(table: DataTable): { old: number | null; fresh: number | null } {
  const test = table.rows.filter((r) => r['prueba'] === true);
  const pct = (rows: typeof test) => (rows.length ? (100 * rows.filter((r) => r['acierto'] === true).length) / rows.length : null);
  return { old: pct(test.filter((r) => r['imagen_nueva'] !== true)), fresh: pct(test.filter((r) => r['imagen_nueva'] === true)) };
}

/** Categorization after training with categories of different sizes (fig. 8.5): old vs new pictures, every group. */
export class CategorizationFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Aciertos con imágenes viejas y nuevas según el tamaño de la categoría');
    this.legend.innerHTML = `<span style="color:${esc(colors[0])}">━ Imágenes del entrenamiento</span> &nbsp; <span style="color:${esc(colors[1])}">━ Imágenes nuevas</span> &nbsp; <span class="muted">25 % = azar</span>`;
    panel.append(el('h2', undefined, 'Todos los grupos juntos: aciertos en la prueba de transferencia según el tamaño de la categoría (fig. 8.5)'), this.canvas, this.legend);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const t = tables.map((x) => categoryTransferFromTable(x));
    if (t.some((x) => x.old === null)) return;
    drawLines(
      this.canvas,
      [
        { label: 'Imágenes del entrenamiento', color: this.colors[0] as string, values: t.map((x) => x.old ?? 0) },
        { label: 'Imágenes nuevas', color: this.colors[1] as string, values: t.map((x) => x.fresh ?? 0) },
      ],
      'Imágenes por categoría en el entrenamiento',
      100,
      (v) => `${Math.round(v)} %`,
      { minPoints: this.names.length, xTicks: this.names.map((n) => n.split(' ')[0] ?? n) },
    );
  }
}

/** Choice tests from a key-components table: % of choices of the first key of each pair. */
export function choiceFromTable(table: DataTable): { label: string; pct: number }[] {
  const col = table.columns.find((c) => c.startsWith('valor_'));
  const by = new Map<string, { chosen: number; n: number; value: number }>();
  for (const r of table.rows) {
    if (!r['frente_a']) continue;
    const key = `${String(r['estimulo'])} frente a ${String(r['frente_a'])}`;
    const cur = by.get(key) ?? { chosen: 0, n: 0, value: col ? Number(r[col]) : 0 };
    cur.n++;
    if (r['eligio'] === r['estimulo']) cur.chosen++;
    by.set(key, cur);
  }
  return [...by].sort((a, b) => a[1].value - b[1].value).map(([label, v]) => ({ label, pct: (100 * v.chosen) / v.n }));
}

/** Transposition (fig. 8.13): choices between two lit keys, every group. */
export class TranspositionFigure {
  private readonly boxes: HTMLElement[];

  constructor(
    parent: HTMLElement,
    names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Todos los grupos juntos: % de veces que la paloma eligió la primera tecla de cada par (fig. 8.13)'));
    this.boxes = names.map((n) => {
      const box = el('div', 'test-results');
      panel.append(el('h3', undefined, n), box);
      return box;
    });
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    tables.forEach((t, i) => renderChoiceBars(this.boxes[i] as HTMLElement, choiceFromTable(t), this.colors[i % this.colors.length] as string));
  }
}

/** Generalization gradients of every group (figs. 8.8-8.12), in pecks or in % of each group's total. */
export class GeneralizationFigure {
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly percent: boolean,
    private readonly xLabel: string,
    figureLabel: string,
  ) {
    const panel = el('article', 'group figure');
    const legend = el('div', 'status');
    legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Gradientes de generalización, todos los grupos');
    panel.append(
      el('h2', undefined, `Todos los grupos juntos: ${percent ? 'porcentaje del total de picotazos' : 'picotazos'} en la prueba de generalización (fig. ${figureLabel})`),
      this.canvas,
      legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const gradients = tables.map((t) => gradientFromTable(t));
    const values = [...new Set(gradients.flatMap((g) => g.map((p) => p.value)))].sort((a, b) => a - b);
    if (values.length === 0) return;
    drawLines(
      this.canvas,
      gradients.map((g, i) => {
        const total = g.reduce((a, p) => a + p.pecks, 0);
        const complete = g.length === values.length;
        return {
          label: this.names[i] ?? '',
          color: this.colors[i % this.colors.length] as string,
          values: complete ? values.map((v) => {
            const pecks = g.find((p) => p.value === v)?.pecks ?? 0;
            return this.percent ? (total > 0 ? (100 * pecks) / total : 0) : pecks;
          }) : [],
        };
      }),
      this.xLabel,
      this.percent ? 50 : 100,
      (v) => (this.percent ? `${Math.round(v)} %` : String(Math.round(v))),
      { minPoints: values.length, xTicks: values.map(String) },
    );
  }
}

/** % correct by delay from a matching-to-sample table, optionally only same/different previous sample. */
export function dmtsFromTable(table: DataTable, same?: boolean): { delayS: number; pct: number }[] {
  const rows = table.rows.filter((r) => same === undefined || r['igual_que_anterior'] === same);
  const delays = [...new Set(rows.map((r) => Number(r['demora_s'])))].sort((a, b) => a - b);
  return delays.map((d) => {
    const xs = rows.filter((r) => Number(r['demora_s']) === d);
    return { delayS: d, pct: (100 * xs.filter((r) => r['acierto'] === true).length) / xs.length };
  });
}

/** Delayed matching-to-sample, every group: retention curves (fig. 8.21) or proactive interference. */
export class DmtsFigure {
  private readonly canvas = el('canvas');
  private readonly boxes: HTMLElement[] = [];

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly mode: 'dmts-retention' | 'dmts-interference',
  ) {
    const panel = el('article', 'group figure');
    if (mode === 'dmts-retention') {
      const legend = el('div', 'status');
      legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length])}">━ ${esc(n)}</span>`).join(' &nbsp; ');
      this.canvas.setAttribute('role', 'img');
      this.canvas.setAttribute('aria-label', 'Porcentaje de aciertos según la demora, todos los grupos');
      panel.append(el('h2', undefined, 'Todos los grupos juntos: porcentaje de aciertos según la demora (fig. 8.21)'), this.canvas, legend);
    } else {
      panel.append(el('h2', undefined, 'Todos los grupos juntos: aciertos según la muestra del ensayo anterior'));
      this.boxes = names.map((n) => {
        const box = el('div', 'test-results');
        panel.append(el('h3', undefined, n), box);
        return box;
      });
    }
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    if (this.mode === 'dmts-retention') {
      const curves = tables.map((t) => dmtsFromTable(t));
      const ref = curves.find((c) => c.length > 0);
      if (!ref) return;
      drawLines(
        this.canvas,
        curves.map((c, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: c.length === ref.length ? c.map((p) => p.pct) : [] })),
        'Demora (s)',
        100,
        (v) => `${Math.round(v)} %`,
        { minPoints: ref.length, xTicks: ref.map((p) => String(p.delayS)) },
      );
      return;
    }
    tables.forEach((t, i) => {
      const pct = (same: boolean) => {
        const rows = t.rows.filter((r) => r['igual_que_anterior'] === same);
        return rows.length ? (100 * rows.filter((r) => r['acierto'] === true).length) / rows.length : null;
      };
      const rows: BarRow[] = [
        { label: 'Muestra anterior igual', value: pct(true), color: this.colors[2] as string },
        { label: 'Muestra anterior distinta', value: pct(false), color: this.colors[1] as string },
      ].filter((r) => r.value !== null);
      drawBars(this.boxes[i] as HTMLElement, rows, { max: () => 100, format: percent });
    });
  }
}

/** Mean of a numeric column over rows, ignoring empty cells. */
function meanOf(rows: readonly Record<string, unknown>[], col: string): number | null {
  const v = rows.map((r) => r[col]).filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/**
 * Test results of every group side by side, so groups can be compared at a
 * glance as in the book's bar figures. With a lever-press baseline the
 * measure is the mean suppression ratio of the test trials; otherwise it is
 * the predicted response ΣV.
 */
export class PavlovianTestFigure {
  private readonly bars = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly testPhases: string[][],
    private readonly ratio: boolean,
    /**
     * Book figure that plots the percentage of trials with a conditioned response (figs. 3.17, 4.18B):
     * the bars then show the observed share of the CS the rat spends responding.
     */
    private readonly percentFigure = '',
  ) {
    const panel = el('article', 'group figure');
    panel.append(
      el('h2', undefined, 'Prueba: todos los grupos juntos'),
      el(
        'h3',
        undefined,
        ratio
          ? 'Razón de supresión media en la prueba (0.5 = sin supresión, 0 = supresión total; más corta = más miedo)'
          : percentFigure
            ? percentFigure === '5.8'
              ? 'Congelamiento ante el tono en la prueba, en % del tiempo del EC (fig. 5.8)'
              : `Respuesta condicionada en la prueba, en % del tiempo del EC, como el porcentaje de RC de la fig. ${percentFigure}`
            : 'Respuesta predicha ΣV en la prueba (más larga = más respuesta)',
      ),
      this.bars,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const items: BarRow[] = [];
    tables.forEach((t, i) => {
      const phases = this.testPhases[i] ?? [];
      const rows = t.rows.filter((r) => phases.includes(String(r['fase'])));
      const types = [...new Set(rows.map((r) => String(r['tipo'])))];
      const severalPhases = new Set(rows.map((r) => String(r['fase']))).size > 1;
      for (const ph of [...new Set(rows.map((r) => String(r['fase'])))]) {
        for (const type of types) {
          const sel = rows.filter((r) => String(r['fase']) === ph && String(r['tipo']) === type);
          if (!sel.length) continue;
          const name = this.names[i] ?? '';
          const extra = [severalPhases ? ph : '', types.length > 1 ? type.replace(/−$/, '') : ''].filter(Boolean).join(' · ');
          items.push({ label: extra ? `${name} · ${extra}` : name, value: meanOf(sel, this.ratio ? 'razon_supresion' : this.percentFigure ? 'congelamiento_pct' : 'prediccion'), color: this.colors[i % this.colors.length] as string });
        }
      }
    });
    drawBars(this.bars, items, {
      max: (rs) => (this.ratio ? 0.6 : this.percentFigure ? 100 : Math.max(1, ...rs.map((r) => r.value ?? 0))),
      format: (v) => (this.percentFigure ? percent(v) : v.toFixed(2)),
      empty: 'Los resultados aparecen cuando los grupos llegan a la prueba.',
    });
  }
}

/** Minutes per point in the operant comparison figure. */
const RATE_BLOCK_MIN = 5;

/** Mean presses per minute in consecutive blocks of RATE_BLOCK_MIN minutes. */
export function blockRates(table: DataTable, block = RATE_BLOCK_MIN): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i < table.rows.length; i += block) {
    const rows = table.rows.slice(i, i + block);
    out.push(rows.reduce((a, r) => a + Number(r['respuestas'] ?? 0), 0) / rows.length);
  }
  return out;
}

/**
 * Response rate of every operant group on one chart (blocks of 5 min), so
 * groups can be compared directly, as in the book's rate figures.
 */
export class OperantRateFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Presiones por minuto de cada grupo, en bloques de 5 minutos');
    panel.append(el('h2', undefined, 'Todos los grupos juntos'), el('h3', undefined, `Presiones por minuto, en bloques de ${RATE_BLOCK_MIN} minutos`), this.canvas, this.legend);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const series = tables.map((t, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: blockRates(t) }));
    const n = Math.max(1, ...series.map((s) => s.values.length));
    // Where each phase starts, from the first group's table.
    const first = tables[0]?.rows ?? [];
    const starts: string[] = [];
    for (let b = 0; b < n; b++) {
      starts.push(String(b * RATE_BLOCK_MIN));
    }
    drawLines(this.canvas, series, 'Minutos (inicio de cada bloque)', 10, (v) => v.toFixed(0), { minPoints: n, xTicks: starts });
    // Phase names differ between groups, so only say where the phases change.
    const changes: number[] = [];
    for (let i = 1; i < first.length; i++) if (String(first[i]?.['fase']) !== String(first[i - 1]?.['fase'])) changes.push(i);
    this.legend.innerHTML =
      series.map((s) => `<span style="color:${esc(s.color)}">━ ${esc(s.label)}</span>`).join(' &nbsp; ') +
      (changes.length ? ` &nbsp; · <span class="muted">${esc(`Cambio de fase en el minuto ${changes.join(', ')}`)}</span>` : '');
  }
}

/**
 * Trial-by-trial curve of every Pavlovian group in its last phase, on one
 * chart, for multi-group experiments that have no separate test phase
 * (e.g. US magnitude, CS intensity, latent inhibition): the comparison is
 * the shape of the learning curves themselves, as in the book's figures.
 * It follows the cue each group is trained on in that phase: its V, or the
 * suppression ratio on its trials when the rat presses a lever.
 */
/** Means of consecutive pairs (a last odd value stays alone); a pair with no data gives null. */
export function pairMeans(values: readonly (number | null)[]): (number | null)[] {
  const out: (number | null)[] = [];
  for (let k = 0; k < values.length; k += 2) {
    const xs = values.slice(k, k + 2).filter((v): v is number => v !== null);
    out.push(xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  }
  return out;
}

export class PavlovianCurveFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly lastPhases: string[][],
    private readonly cues: string[],
    private readonly cueNames: string[],
    private readonly ratio: boolean,
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Curva de cada grupo, ensayo por ensayo, en la última fase');
    const phases = [...new Set(lastPhases.map((x) => x.join(' y ')))];
    const where = (lastPhases[0]?.length ?? 0) > 1 ? 'toda la sesión' : phases.length === 1 ? `la fase «${phases[0]}»` : 'la última fase';
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos'),
      el(
        'h3',
        undefined,
        ratio
          ? `Razón de supresión en bloques de 2 ensayos, en ${where} (0.5 = sin supresión, 0 = supresión total)`
          : `Fuerza asociativa (V) del estímulo entrenado en cada ensayo de ${where} (bajo 0 = inhibidor)`,
      ),
      this.canvas,
      this.legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    let phases: string[] = [];
    const series = tables.map((t, i) => {
      const cue = this.cues[i] ?? '';
      const rows = t.rows.filter((r) => (this.lastPhases[i] ?? []).includes(String(r['fase'])) && (String(r['tipo']).split(/[+−→]/)[0] ?? '').includes(cue));
      const raw = rows.map((r) => {
        const v = r[this.ratio ? 'razon_supresion' : `V(${cue})`];
        return v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v);
      });
      // The book plots the suppression ratio in blocks of two trials (e.g. figs. 3.6B and 4.8).
      const values = this.ratio ? pairMeans(raw) : raw;
      if (i === 0) phases = (this.ratio ? rows.filter((_, k) => k % 2 === 0) : rows).map((r) => String(r['fase']));
      const cueName = this.cueNames[i] ?? cue;
      const label = this.ratio || new Set(this.cueNames).size === 1 ? (this.names[i] ?? '') : `${this.names[i] ?? ''} (${cueName})`;
      return { label, color: this.colors[i % this.colors.length] as string, values };
    });
    drawLines(this.canvas, series, this.ratio ? 'Bloques de 2 ensayos' : 'Ensayos', this.ratio ? 0.6 : 1, (v) => v.toFixed(2), {
      ...((this.lastPhases[0]?.length ?? 0) > 1 ? { phases } : {}),
      ...(this.ratio ? { minPoints: 5 } : {}),
    });
    this.legend.innerHTML = series.map((s) => `<span style="color:${esc(s.color)}">━ ${esc(s.label)}</span>`).join(' &nbsp; ');
  }
}

/** Mean paw-lick latency (s) of the rows of a trial table in one phase. */
export function phaseLatency(table: DataTable, phase: string): number | null {
  return meanOf(table.rows.filter((r) => String(r['fase']) === phase), 'latencia_lamer_s');
}

/**
 * Drug tolerance (fig. 2.12): the paw-lick latency of every group over the
 * injections, as in the left panel, and the mean of each test, as in the
 * right panel (plus the saline test that Siegel reports in the text).
 */
export class ToleranceFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');
  private readonly bars = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly testPhases: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Latencia para lamerse la pata de cada grupo en cada inyección');
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos'),
      el('h3', undefined, 'Latencia para lamerse la pata en cada inyección de morfina, en segundos (fig. 2.12, izquierda)'),
      this.canvas,
      this.legend,
      el('h3', undefined, 'Latencia media en cada prueba, en el cuarto A (fig. 2.12, derecha; la salina, en el texto)'),
      this.bars,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const series = tables.map((t, i) => ({
      label: this.names[i] ?? '',
      color: this.colors[i % this.colors.length] as string,
      values: t.rows.filter((r) => !this.testPhases.includes(String(r['fase']))).map((r) => {
        const v = r['latencia_lamer_s'];
        return v === undefined || v === null || v === '' ? null : Number(v);
      }),
    }));
    drawLines(this.canvas, series, 'Inyecciones (una por día)', 32, (v) => `${v.toFixed(0)} s`, { minPoints: Math.max(1, ...series.map((x) => x.values.length)) });
    this.legend.innerHTML = series.map((s) => `<span style="color:${esc(s.color)}">━ ${esc(s.label)}</span>`).join(' &nbsp; ');
    const items: BarRow[] = [];
    for (const ph of this.testPhases)
      tables.forEach((t, i) => items.push({ label: `${this.names[i] ?? ''} · ${ph.replace(/^Prueba: /, '')}`, value: phaseLatency(t, ph), color: this.colors[i % this.colors.length] as string }));
    drawBars(this.bars, items, { max: (rs) => Math.max(30, ...rs.map((r) => r.value ?? 0)), format: (v) => `${v.toFixed(1)} s`, empty: 'Los resultados aparecen cuando los grupos llegan a la prueba.' });
  }
}

/** Food-cup entries during the CS minus before it, in blocks of `block` conditioning trials (priming presentations left out). */
export function primingBlocks(table: DataTable, block = 4): (number | null)[] {
  const rows = table.rows.filter((r) => !String(r['tipo']).includes('preparación') && r['entradas_comedero_EC'] !== undefined && r['entradas_comedero_EC'] !== '');
  const out: (number | null)[] = [];
  for (let i = 0; i < rows.length; i += block) {
    const sel = rows.slice(i, i + block);
    out.push(sel.reduce((a, r) => a + Number(r['entradas_comedero_EC'] ?? 0) - Number(r['entradas_comedero_pre_EC'] ?? 0), 0) / sel.length);
  }
  return out;
}

/** Self-generated priming of the CS (fig. 4.11B): entries over baseline, blocks of four trials, one line per group. */
export class PrimingFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Entradas al comedero sobre la línea base de cada grupo, en bloques de cuatro ensayos');
    panel.append(
      el('h2', undefined, 'Todos los grupos juntos'),
      el('h3', undefined, 'Entradas al comedero durante el EC menos antes del EC, en bloques de 4 ensayos con comida (fig. 4.11B)'),
      this.canvas,
      this.legend,
    );
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const series = tables.map((t, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: primingBlocks(t) }));
    drawLines(this.canvas, series, 'Bloques de 4 ensayos', 4, (v) => v.toFixed(1), { minPoints: Math.max(1, ...series.map((x) => x.values.length)) });
    this.legend.innerHTML = series.map((s) => `<span style="color:${esc(s.color)}">━ ${esc(s.label)}</span>`).join(' &nbsp; ');
  }
}

/** Columns of the regulation table with each activity, in units. */
const REGULATION_COLUMN: Record<string, [string, string, (v: number) => string]> = {
  press: ['presiones', 'Presiones', (v) => v.toFixed(0)],
  eat: ['bolitas', 'Bolitas', (v) => v.toFixed(0)],
  drink: ['bebiendo_s', 'Segundos bebiendo', (v) => `${v.toFixed(0)} s`],
  wheel: ['rueda_s', 'Segundos en la rueda', (v) => `${v.toFixed(0)} s`],
};

/**
 * Premack principle and response deprivation (fig. 7.18, pp. 280-282): the
 * instrumental activity of every group in the baseline and with the
 * contingency, on one scale.
 */
export class RegulationChangeFigure {
  private readonly boxes: HTMLElement[];

  constructor(
    parent: HTMLElement,
    names: string[],
    private readonly colors: string[],
    /** Per group: the instrumental activity and the names of the baseline and contingency phases. */
    private readonly setup: { activity: string; baseline: string; contingency: string }[],
    figureLabel: string,
  ) {
    const panel = el('article', 'group figure');
    const what = REGULATION_COLUMN[setup[0]?.activity ?? 'press']?.[1].toLowerCase() ?? '';
    panel.append(el('h2', undefined, `Todos los grupos juntos: ${what} en la línea base y con la contingencia${figureLabel ? ` (fig. ${figureLabel})` : ''}`));
    this.boxes = names.map((n) => {
      const box = el('div', 'test-results');
      panel.append(el('h3', undefined, n), box);
      return box;
    });
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const values = tables.map((t, i) => {
      const s = this.setup[i];
      const col = REGULATION_COLUMN[s?.activity ?? 'press']![0];
      const at = (phase: string) => {
        const r = t.rows.find((x) => x['fase'] === phase);
        return r ? Number(r[col]) : null;
      };
      return [at(s?.baseline ?? ''), at(s?.contingency ?? '')] as const;
    });
    const max = Math.max(1, ...values.flatMap((v) => v.map((x) => x ?? 0)));
    values.forEach(([base, cont], i) => {
      const fmt = REGULATION_COLUMN[this.setup[i]?.activity ?? 'press']![2];
      const color = this.colors[i % this.colors.length] as string;
      drawBars(
        this.boxes[i] as HTMLElement,
        [
          { label: 'Línea base', value: base, color, opacity: 0.45 },
          { label: 'Con la contingencia', value: cont, color },
        ],
        { max: () => max * 1.1, format: fmt, empty: 'La primera sesión llega al final.' },
      );
    });
  }
}

/**
 * Minimum distance model (fig. 7.20): presses and pellets with the ratio
 * schedule of each group.
 */
export class RegulationSchedulesFigure {
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly contingencyPhases: string[],
  ) {
    const panel = el('article', 'group figure');
    const legend = el('div', 'status');
    legend.innerHTML = `<span style="color:${esc(colors[0] as string)}">━ Presiones por sesión</span> &nbsp; <span style="color:${esc(colors[1] as string)}">━ Bolitas obtenidas</span>`;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Presiones y bolitas por sesión según la razón, todos los grupos');
    panel.append(el('h2', undefined, 'Todos los grupos juntos: presiones y bolitas en la sesión con la razón de cada grupo (fig. 7.20)'), this.canvas, legend);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const at = (col: string) =>
      tables.map((t, i) => {
        const r = t.rows.find((x) => x['fase'] === this.contingencyPhases[i]);
        return r ? Number(r[col]) : null;
      });
    drawLines(
      this.canvas,
      [
        { label: 'Presiones', color: this.colors[0] as string, values: at('presiones') },
        { label: 'Bolitas', color: this.colors[1] as string, values: at('bolitas') },
      ],
      'Programa (presiones por bolita)',
      50,
      undefined,
      { minPoints: this.names.length, xTicks: this.names },
    );
  }
}

/** Rescorla and LoLordo (1965), fig. 9.15: responses per minute before the cues, during the CS+ and during the CS−. */
export class AvoidanceTransferFigure {
  private readonly box = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Respuestas de evitación por minuto en la línea base, con el EC+ y con el EC− (fig. 9.15)'), this.box);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows: BarRow[] = [];
    tables.forEach((t, i) => {
      const probes = t.rows.filter((r) => r['resultado'] === 'prueba del estímulo');
      const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
      const during = (cue: string) => mean(probes.filter((r) => r['estimulos'] === cue).map((r) => Number(r['presiones_min_ec'])));
      const prefix = this.names.length > 1 ? `${this.names[i]}: ` : '';
      const color = this.colors[i % this.colors.length] as string;
      rows.push(
        { label: `${prefix}Línea base`, value: mean(probes.map((r) => Number(r['presiones_min_antes']))), color, opacity: 0.45 },
        { label: `${prefix}EC+ (tono)`, value: during('tono'), color },
        { label: `${prefix}EC− (luz)`, value: during('luz'), color, opacity: 0.7 },
      );
    });
    drawBars(this.box, rows, { max: (r) => Math.max(10, ...r.map((x) => x.value ?? 0)) * 1.1, format: (v) => v.toFixed(1), empty: 'La prueba llega al final.' });
  }
}

/** Share of trials with a response during the warning signal. */
export function warningResponseShare(table: DataTable): number | null {
  const trials = table.rows.filter((r) => r['resultado'] !== undefined && r['resultado'] !== 'ensayo pavloviano' && r['resultado'] !== 'prueba del estímulo');
  if (trials.length === 0) return null;
  const responded = trials.filter((r) => r['resultado'] === 'evita' || String(r['resultado']).startsWith('responde durante el aviso')).length;
  return (100 * responded) / trials.length;
}

/** Bolles, Stokes and Younger (1966), fig. 10.5: % of trials with a response in the warning, by apparatus and contingencies. */
export class AvoidanceFactorialFigure {
  private readonly boxes: HTMLElement[] = [];
  private readonly places: string[];

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Todos los grupos juntos: % de ensayos en que la rata responde durante el aviso (fig. 10.5)'));
    this.places = [...new Set(names.map((n) => n.split(':')[0] ?? n))];
    for (const place of this.places) {
      const box = el('div', 'test-results');
      panel.append(el('h3', undefined, place === 'Caja' ? 'Caja de dos compartimentos' : place === 'Rueda' ? 'Rueda de actividad' : place), box);
      this.boxes.push(box);
    }
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    this.places.forEach((place, k) => {
      const rows: BarRow[] = [];
      tables.forEach((t, i) => {
        const [p, rest] = (this.names[i] ?? '').split(': ');
        if (p !== place) return;
        rows.push({ label: rest ? rest[0]!.toUpperCase() + rest.slice(1) : '', value: warningResponseShare(t), color: this.colors[i % this.colors.length] as string });
      });
      drawBars(this.boxes[k] as HTMLElement, rows, { max: () => 100, format: (v) => `${v.toFixed(0)} %`, empty: 'Los ensayos llegan al final.' });
    });
  }
}

/** Bolles and Riley (1973), fig. 10.8A: % of time frozen in 5-min blocks of the whole session, every group. */
export class FreezingAvoidanceFigure {
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    const legend = el('div', 'status');
    legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length] as string)}">━ ${esc(n)}</span>`).join(' &nbsp; ');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Porcentaje del tiempo congelada por bloques de 5 minutos, todos los grupos');
    panel.append(el('h2', undefined, 'Todos los grupos juntos: % del tiempo congelada en bloques de 5 minutos (fig. 10.8A)'), this.canvas, legend);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const series = tables.map((t, i) => {
      const rows = t.rows;
      const values: number[] = [];
      for (let k = 0; k + 5 <= rows.length; k += 5) values.push(rows.slice(k, k + 5).reduce((a, r) => a + Number(r['congelada_s']), 0) / 3);
      return { label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values };
    });
    drawLines(this.canvas, series, 'Bloques de 5 minutos', 100, (v) => `${v.toFixed(0)} %`, { minPoints: 8 });
  }
}

/** Colwill and Rescorla (1990b), fig. 10.22B: presses per minute on each lever with the light and with the noise, in the test. */
export class SignalOutcomeFigure {
  private readonly box = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly testPhases: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Prueba en extinción: presiones por minuto en cada palanca con la luz y con el ruido (fig. 10.22B)'), this.box);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows: BarRow[] = [];
    tables.forEach((t, i) => {
      const test = t.rows.filter((r) => r['fase'] === this.testPhases[i]);
      const rate = (cue: string, col: string) => {
        const m = test.filter((r) => r['estimulo'] === cue);
        return m.length ? m.reduce((a, r) => a + Number(r[col]), 0) / m.length : null;
      };
      const prefix = this.names.length > 1 ? `${this.names[i]}: ` : '';
      const color = this.colors[i % this.colors.length] as string;
      rows.push(
        { label: `${prefix}Luz · R1 (izquierda)`, value: rate('L', 'presiones_izq'), color },
        { label: `${prefix}Luz · R2 (derecha)`, value: rate('L', 'presiones_der'), color, opacity: 0.55 },
        { label: `${prefix}Ruido · R1 (izquierda)`, value: rate('N', 'presiones_izq'), color },
        { label: `${prefix}Ruido · R2 (derecha)`, value: rate('N', 'presiones_der'), color, opacity: 0.55 },
      );
    });
    drawBars(this.box, rows, { max: (r) => Math.max(5, ...r.map((x) => x.value ?? 0)) * 1.1, format: (v) => v.toFixed(1), empty: 'La prueba llega al final.' });
  }
}

/** Lines of several groups from their tables: one value per trial or per block. */
class GroupLinesFigure {
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    title: string,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly values: (t: DataTable) => number[],
    private readonly xLabel: string,
    private readonly yMax: number,
    private readonly yFormat: (v: number) => string,
    private readonly minPoints: number,
  ) {
    const panel = el('article', 'group figure');
    const legend = el('div', 'status');
    legend.innerHTML = names.map((n, i) => `<span style="color:${esc(colors[i % colors.length] as string)}">━ ${esc(n)}</span>`).join(' &nbsp; ');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', title);
    panel.append(el('h2', undefined, title), this.canvas, legend);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const series = tables.map((t, i) => ({ label: this.names[i] ?? '', color: this.colors[i % this.colors.length] as string, values: this.values(t) }));
    drawLines(this.canvas, series, this.xLabel, this.yMax, this.yFormat, { minPoints: this.minPoints });
  }
}

/** Tolman and Honzik (1930), fig. 7.4B: errors in each trial, every group. */
export class MazeErrorsFigure extends GroupLinesFigure {
  constructor(parent: HTMLElement, names: string[], colors: string[]) {
    super(parent, 'Todos los grupos juntos: errores en cada ensayo (fig. 7.4B)', names, colors, (t) => t.rows.map((r) => Number(r['errores'])), 'Ensayos', 10, (v) => v.toFixed(0), 17);
  }
}

/** Tolman, Ritchie and Kalish (1946b), fig. 7.3: % correct choices in blocks of 8 trials, every group. */
export class PlusMazeFigure extends GroupLinesFigure {
  constructor(parent: HTMLElement, names: string[], colors: string[]) {
    super(
      parent,
      'Todos los grupos juntos: % de elecciones correctas por bloque de 8 ensayos',
      names,
      colors,
      (t) => {
        const out: number[] = [];
        for (let i = 0; i < t.rows.length; i += 8) {
          const b = t.rows.slice(i, i + 8);
          out.push((100 * b.reduce((a, r) => a + Number(r['correcto']), 0)) / b.length);
        }
        return out;
      },
      'Bloques de 8 ensayos',
      100,
      (v) => `${v.toFixed(0)} %`,
      6,
    );
  }
}

/** Olton: different arms entered in the first n choices, against chance. */
export class RadialDistinctFigure {
  private readonly box = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
    private readonly arms: number[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Brazos distintos en las primeras elecciones (tantas como brazos), frente al azar'), this.box);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows: BarRow[] = [];
    tables.forEach((t, i) => {
      const n = this.arms[i] ?? 8;
      const v = t.rows.length ? t.rows.reduce((a, r) => a + Number(r['distintos_primeras']), 0) / t.rows.length : null;
      const color = this.colors[i % this.colors.length] as string;
      rows.push(
        { label: `${this.names[i]}: la rata`, value: v, color },
        { label: `${this.names[i]}: al azar`, value: n * (1 - (1 - 1 / n) ** n), color, opacity: 0.35 },
      );
    });
    drawBars(this.box, rows, { max: () => Math.max(...this.arms), format: (v) => v.toFixed(1), empty: 'Los ensayos llegan al final.' });
  }
}

/** Suzuki et al. (1980), fig. 8.23: after the pause, choices to objects (places) and to arms not visited before it. */
export class RadialCuesFigure {
  private readonly box = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Las 4 elecciones después de la pausa: % a objetos no visitados y % a brazos no recorridos (fig. 8.23)'), this.box);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows: BarRow[] = [];
    const mean = (t: DataTable, col: string) => {
      const xs = t.rows.map((r) => r[col]).filter((v) => v !== undefined && v !== '').map(Number);
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    };
    tables.forEach((t, i) => {
      const color = this.colors[i % this.colors.length] as string;
      rows.push(
        { label: `${this.names[i]}: a objetos nuevos`, value: mean(t, 'objetos_nuevos_tras_pausa'), color },
        { label: `${this.names[i]}: a brazos nuevos`, value: mean(t, 'brazos_nuevos_tras_pausa'), color, opacity: 0.5 },
      );
    });
    drawBars(this.box, rows, { max: () => 100, format: (v) => `${v.toFixed(0)} %`, empty: 'Los ensayos llegan al final.' });
  }
}

/** Cook, Brown and Riley (1985), fig. 8.24A: errors after the pause minus those of the control at the same point. */
export class RadialCodingFigure {
  private readonly canvas = el('canvas');

  constructor(
    parent: HTMLElement,
    private readonly points: (number | undefined)[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Errores de más tras la pausa, según la elección tras la que llegó');
    panel.append(el('h2', undefined, 'Errores de más tras la pausa, frente al control, según cuándo llegó la pausa (fig. 8.24A)'), this.canvas);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const armsOf = (t: DataTable) => t.rows.map((r) => String(r['brazos'] ?? '').split('-').filter((x) => x).map(Number));
    const control = tables.find((_, i) => this.points[i] === undefined);
    const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
    const shown = this.points
      .map((k, i) => ({ k, t: tables[i] }))
      .filter((x): x is { k: number; t: DataTable } => x.k !== undefined && x.t !== undefined)
      .sort((a, b) => a.k - b.k);
    const values = shown.map(({ k, t }) => {
      if (!control || t.rows.length === 0 || control.rows.length === 0) return NaN;
      return mean(armsOf(t).map((a) => errorsAfter(a, k))) - mean(armsOf(control).map((a) => errorsAfter(a, k)));
    });
    drawLines(this.canvas, [{ label: 'Errores de más', color: '#2e3192', values: values.filter((v) => !Number.isNaN(v)) }], 'Elección tras la que llegó la pausa', 2, (v) => v.toFixed(1), { minPoints: shown.length, xTicks: shown.map((x) => String(x.k)) });
  }
}

/** Morris (1981), fig. 8.34: on the test trial, seconds to the platform and seconds in the quadrant where it used to be. */
export class PoolMorrisFigure {
  private readonly box = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Ensayo de prueba: segundos hasta la plataforma y segundos en el cuadrante donde estaba antes (fig. 8.34)'), this.box);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows: BarRow[] = [];
    tables.forEach((t, i) => {
      const test = t.rows.length > 15 ? t.rows.at(-1) : undefined;
      const color = this.colors[i % this.colors.length] as string;
      rows.push(
        { label: `${this.names[i]}: hasta la plataforma`, value: test ? Number(test['latencia_s']) : null, color },
        { label: `${this.names[i]}: en el cuadrante de antes`, value: test ? Number(test['tiempo_cuadrante_s']) : null, color, opacity: 0.5 },
      );
    });
    drawBars(this.box, rows, { max: () => 60, format: (v) => `${v.toFixed(1)} s`, empty: 'La prueba llega al final, tras los 15 ensayos de entrenamiento.' });
  }
}

/** Roberts and Pearce (1999), fig. 8.36B: seconds in the right quadrant in the test without beacon or platform. */
export class PoolBlockingFigure {
  private readonly box = el('div', 'test-results');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    panel.append(el('h2', undefined, 'Prueba sin faro ni plataforma: segundos en el cuadrante correcto, de 60 (fig. 8.36B)'), this.box);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const rows: BarRow[] = tables.map((t, i) => {
      const test = t.rows.at(-1);
      const done = test !== undefined && test['plataforma'] === 'sin plataforma';
      return { label: this.names[i] as string, value: done ? Number(test['tiempo_cuadrante_s']) : null, color: this.colors[i % this.colors.length] as string };
    });
    rows.push({ label: 'Al azar (un cuarto del tiempo)', value: 15, color: '#8a8fa8', opacity: 0.4 });
    drawBars(this.box, rows, { max: () => 40, format: (v) => `${v.toFixed(1)} s`, empty: 'La prueba llega al final.' });
  }
}

/** Wagner (1959), fig. 9.11: speed in the second alley after food and after no food in the first goal box, in blocks of 8 trials. */
export class RunwayFrustrationFigure {
  private readonly canvas = el('canvas');
  private readonly legend = el('div', 'status');

  constructor(
    parent: HTMLElement,
    private readonly names: string[],
    private readonly colors: string[],
  ) {
    const panel = el('article', 'group figure');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Velocidad en el segundo corredor por bloques de 8 ensayos');
    panel.append(el('h2', undefined, 'Velocidad en el segundo corredor (pies/s), por bloques de 8 ensayos (fig. 9.11)'), this.canvas, this.legend);
    parent.append(panel);
  }

  render(tables: DataTable[]): void {
    const BLOCK = 8;
    const series: LineSeries[] = [];
    let blocks = 0;
    const phases: string[] = [];
    tables.forEach((t, i) => {
      const n = Math.ceil(t.rows.length / BLOCK);
      blocks = Math.max(blocks, n);
      if (i === 0) for (let b = 0; b < n; b++) phases.push(String(t.rows[b * BLOCK]?.['fase'] ?? '').startsWith('Prueba') ? 'Prueba' : 'Entrenamiento');
      const mean = (food: string | null) =>
        Array.from({ length: n }, (_, b) => {
          const xs = t.rows.slice(b * BLOCK, b * BLOCK + BLOCK).filter((r) => food === null || r['comida_a1'] === food).map((r) => Number(r['velocidad_a2']));
          return xs.length ? xs.reduce((a, c) => a + c, 0) / xs.length : null;
        });
      const color = this.colors[i % this.colors.length] as string;
      const short = (this.names[i] ?? '').split(':')[0];
      if (t.rows.some((r) => r['comida_a1'] === 'sí')) {
        series.push({ label: `${short}: tras no comida en A1`, color, values: mean('no') }, { label: `${short}: tras comida en A1`, color: tint(color), values: mean('sí') });
      } else series.push({ label: `${short}: nunca comida en A1`, color, values: mean(null) });
    });
    this.legend.innerHTML = series.map((x) => `<span style="color:${esc(x.color)}">━ ${esc(x.label)}</span>`).join(' &nbsp; ');
    drawLines(this.canvas, series, 'Bloques de 8 ensayos', 3, (v) => v.toFixed(1), { minPoints: 14, phases });
  }
}

/** A lighter tone of a color, for a second line of the same group. */
function tint(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(c + (255 - c) * 0.5).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}
