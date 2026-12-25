import { canvasSize } from './canvasSize';
/**
 * Minimal Canvas 2D line chart for associative strength over trials.
 * No chart library: keeps the bundle small for low-end machines.
 */
import type { TrialRecord } from '../engine';
import { recorded, type CueSeries, type LineOptions, type LineSeries, type RateMinute, type ScatterOptions, type ScatterPoint, type TrialSpread } from './plots';

export type Series = CueSeries;

const PAD = { left: 40, right: 10, top: 10, bottom: 28 };
/** Height of the strip above a plot that holds the phase names. */
const PHASE_BAND = 15;
/**
 * Padding for charts that can name their phases: while phase marks are on, a
 * strip above the plot is kept for the names (even before a second phase
 * starts, so the plot does not jump), and the data never runs under them.
 */
function phasePad(): typeof PAD {
  return chartOverlays.phases ? { ...PAD, top: PAD.top + PHASE_BAND } : PAD;
}

/** What extra information the charts show; toggled with the buttons above the charts. */
export interface ChartOverlays {
  /** Dashed lines where a new phase begins. */
  phases: boolean;
  /** Which stimuli (CS) were presented on each trial. */
  cues: boolean;
  /** Trials that ended with the US (shock or food); reinforcer marks in cumulative records. */
  us: boolean;
  /** Groups of subjects: the line of each animal behind the mean. */
  animals: boolean;
}
export const chartOverlays: ChartOverlays = { phases: true, cues: true, us: true, animals: false };

/** The line of each animal of a group, behind the mean. */
function drawThin(ctx: CanvasRenderingContext2D, color: string, lines: readonly (readonly [number, number][])[]): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1;
  for (const line of lines) {
    ctx.beginPath();
    line.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  }
  ctx.restore();
}

/** Band of ± one standard error around a mean, broken where a point is missing. */
function drawBand(ctx: CanvasRenderingContext2D, color: string, points: readonly ({ x: number; lo: number; hi: number } | null)[]): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.18;
  let run: { x: number; lo: number; hi: number }[] = [];
  const flush = () => {
    if (run.length > 1) {
      ctx.beginPath();
      run.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.hi) : ctx.lineTo(p.x, p.hi)));
      for (let i = run.length - 1; i >= 0; i--) ctx.lineTo(run[i]!.x, run[i]!.lo);
      ctx.closePath();
      ctx.fill();
    } else if (run[0]) ctx.fillRect(run[0].x - 3, run[0].hi, 6, run[0].lo - run[0].hi);
    run = [];
  };
  for (const p of points) {
    if (p) run.push(p);
    else flush();
  }
  flush();
  ctx.restore();
}

/**
 * Zoom on the x axis: drag across a chart to show only that stretch, double
 * click to see it all again. Stored per canvas as fractions of the full range,
 * so it keeps working while new trials arrive.
 */
const zooms = new WeakMap<HTMLCanvasElement, [number, number]>();
const plots = new WeakMap<HTMLCanvasElement, { left: number; width: number; top: number; height: number }>();
const selections = new WeakMap<HTMLCanvasElement, [number, number]>();
const wired = new WeakSet<HTMLCanvasElement>();
let requestRedraw: () => void = () => {};

/** The app sets this so a zoom or a toggle redraws the charts. */
export function setChartRedraw(fn: () => void): void {
  requestRedraw = fn;
}

export function resetZoom(canvas: HTMLCanvasElement): void {
  zooms.delete(canvas);
}

function enableZoom(canvas: HTMLCanvasElement): void {
  if (wired.has(canvas)) return;
  wired.add(canvas);
  canvas.classList.add('zoomable');
  canvas.title = 'Arrastra para ampliar un tramo; doble clic para ver todo';
  let startX: number | null = null;
  const local = (e: PointerEvent) => e.clientX - canvas.getBoundingClientRect().left;
  canvas.addEventListener('pointerdown', (e) => {
    const p = plots.get(canvas);
    const lx = local(e);
    if (!p || lx < p.left || lx > p.left + p.width) return;
    startX = lx;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (startX === null) return;
    selections.set(canvas, [startX, local(e)]);
    requestRedraw();
  });
  const finish = (e: PointerEvent) => {
    if (startX === null) return;
    const p = plots.get(canvas);
    const a = Math.min(startX, local(e));
    const b = Math.max(startX, local(e));
    startX = null;
    selections.delete(canvas);
    if (p && b - a > 8) {
      const [f0, f1] = zooms.get(canvas) ?? [0, 1];
      const toF = (px: number) => f0 + (f1 - f0) * Math.min(1, Math.max(0, (px - p.left) / p.width));
      const n0 = toF(a);
      const n1 = toF(b);
      if (n1 - n0 > 0.002) zooms.set(canvas, [n0, n1]);
    }
    requestRedraw();
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', () => {
    startX = null;
    selections.delete(canvas);
    requestRedraw();
  });
  canvas.addEventListener('dblclick', () => {
    zooms.delete(canvas);
    requestRedraw();
  });
}

/** Maps the visible part of the domain [lo, hi] onto the plot width. */
function xAxis(canvas: HTMLCanvasElement, left: number, width: number, top: number, height: number, lo: number, hi: number) {
  enableZoom(canvas);
  plots.set(canvas, { left, width, top, height });
  const [f0, f1] = zooms.get(canvas) ?? [0, 1];
  const d0 = lo + (hi - lo) * f0;
  const d1 = lo + (hi - lo) * f1;
  return { d0, d1, zoomed: f0 > 0 || f1 < 1, x: (v: number) => left + (width * (v - d0)) / (d1 - d0) };
}

/** Round step (1, 2, 5, 10, 20, 50…) so that ticks are at least `minPx` apart. */
function niceStep(span: number, width: number, minPx = 38): number {
  const raw = (span * minPx) / Math.max(1, width);
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)));
  for (const m of [1, 2, 5, 10]) if (m * mag >= raw) return Math.max(1, m * mag);
  return Math.max(1, 10 * mag);
}

/**
 * Step between the horizontal grid lines of an axis from 0 to `max`: a round
 * number (1, 2, 2.5, 5, 10…) that gives 3 to 6 lines and that `format` writes
 * exactly, so no label is rounded to a number its line is not at.
 */
export function yStep(max: number, format: (v: number) => string = String): number {
  const mag = 10 ** Math.floor(Math.log10(Math.max(max, 1e-9)));
  const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5].map((m) => m * mag).filter((s) => max / s >= 2 - 1e-9 && max / s <= 6 + 1e-9);
  const exact = (s: number) => Math.abs(Number.parseFloat(format(s)) - s) < 1e-9 * Math.max(1, s) || Math.abs(Number.parseFloat(format(s)) - 100 * s) < 1e-6;
  return steps.find(exact) ?? (steps[0] as number);
}

/** Numbers along the x axis at whole values (trial, minute or block numbers). */
function drawXTicks(
  ctx: CanvasRenderingContext2D,
  d0: number,
  d1: number,
  x: (v: number) => number,
  plotBottom: number,
  width: number,
  first = 1,
  label: (k: number) => string = String,
): void {
  const step = niceStep(d1 - d0, width);
  ctx.save();
  ctx.fillStyle = '#5b5d78';
  ctx.strokeStyle = '#b8ab94';
  ctx.lineWidth = 1;
  ctx.font = '10px Montserrat, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const startK = Math.max(first, Math.ceil(d0 / step) * step);
  for (let k = startK === 0 && first === 1 ? step : startK; k <= d1 + 1e-9; k += step) {
    const xx = x(k);
    ctx.beginPath();
    ctx.moveTo(xx, plotBottom);
    ctx.lineTo(xx, plotBottom + 3);
    ctx.stroke();
    ctx.fillText(label(k), xx, plotBottom + 4);
  }
  ctx.restore();
}

/** While dragging: the stretch that will be shown. When zoomed: how to go back. */
function drawZoomUi(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, zoomed: boolean, w: number): void {
  const p = plots.get(canvas);
  const sel = selections.get(canvas);
  if (p && sel) {
    ctx.fillStyle = 'rgba(113, 132, 244, 0.18)';
    ctx.fillRect(Math.min(sel[0], sel[1]), p.top, Math.abs(sel[1] - sel[0]), p.height);
  }
  if (zoomed) {
    ctx.save();
    ctx.font = '10px Montserrat, system-ui, sans-serif';
    ctx.fillStyle = '#4A5BD0';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('🔍 ampliado · doble clic para ver todo', w - PAD.right - 2, 0);
    ctx.restore();
  }
}

/** Height of the strip under trial charts that marks the CS and the US of each trial. */
function markerBand(): number {
  if (!chartOverlays.cues && !chartOverlays.us) return 0;
  return 4 + (chartOverlays.cues ? 9 : 0) + (chartOverlays.us ? 7 : 0);
}

/**
 * Under the plot, one slot per trial: coloured bars for the stimuli presented
 * (one row split among them) and an orange mark when the US followed.
 */
function drawTrialMarkers(
  ctx: CanvasRenderingContext2D,
  records: readonly TrialRecord[],
  x: (v: number) => number,
  d0: number,
  d1: number,
  top: number,
  series: readonly Series[],
): void {
  if (!chartOverlays.cues && !chartOverlays.us) return;
  // A group whose animals got the trials in different orders has no marks to show.
  if (records.length > 0 && !records.some((r) => r.cues.length > 0 || r.us)) return;
  const colorOf = new Map(series.map((s) => [s.cue, s.color]));
  ctx.save();
  ctx.font = '9px Montserrat, system-ui, sans-serif';
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let rowY = top + 6;
  const cueRow = chartOverlays.cues ? rowY : -1;
  if (chartOverlays.cues) {
    ctx.fillText('EC', 4, rowY + 3);
    rowY += 9;
  }
  const usRow = chartOverlays.us ? rowY : -1;
  if (chartOverlays.us) ctx.fillText('EI', 4, usRow + 2);
  const first = Math.max(0, Math.floor(d0));
  const last = Math.min(records.length, Math.ceil(d1));
  for (let i = first; i < last; i++) {
    const r = records[i] as TrialRecord;
    const a = x(i);
    const b = x(i + 1);
    const gap = b - a > 4 ? 1 : 0;
    const wBar = Math.max(1, b - a - gap);
    if (cueRow >= 0 && r.cues.length > 0) {
      const hEach = 6 / r.cues.length;
      r.cues.forEach((c, k) => {
        ctx.fillStyle = colorOf.get(c) ?? '#8c8fa8';
        ctx.fillRect(a, cueRow + k * hEach, wBar, hEach);
      });
    }
    if (usRow >= 0 && r.us) {
      ctx.fillStyle = '#f07800';
      ctx.fillRect(a, usRow, wBar, 4);
    }
  }
  ctx.restore();
}


/**
 * Small name tags for each phase in the strip above a plot (`top` is the
 * plot's top edge), so students can tell acquisition from extinction or test
 * at a glance. A tag that does not
 * fit its phase is shortened with "…"; very short phases get none.
 */
function drawPhaseLabels(
  ctx: CanvasRenderingContext2D,
  spans: readonly { x0: number; x1: number; name: string }[],
  top: number,
  left: number,
  right: number,
): void {
  if (!chartOverlays.phases || spans.length === 0) return;
  ctx.save();
  ctx.font = '600 10px Montserrat, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#8a7d66';
  for (const sp of spans) {
    const a = Math.max(left, sp.x0);
    const b = Math.min(right, sp.x1);
    const room = b - a - 6;
    if (room < 28) continue;
    let text = sp.name;
    if (ctx.measureText(text).width > room) {
      while (text.length > 1 && ctx.measureText(`${text}…`).width > room) text = text.slice(0, -1);
      text = `${text.trimEnd()}…`;
    }
    ctx.fillText(text, a + 3, top - 3);
  }
  ctx.restore();
}

/** Phase spans of a list of trial or minute records, in x coordinates. */
function phaseSpans(
  items: readonly { phaseIndex: number; phaseName?: string }[],
  xAt: (i: number) => number,
): { x0: number; x1: number; name: string }[] {
  const out: { x0: number; x1: number; name: string }[] = [];
  items.forEach((r, i) => {
    const last = out[out.length - 1];
    if (i === 0 || r.phaseIndex !== items[i - 1]!.phaseIndex) out.push({ x0: xAt(i), x1: xAt(i + 1), name: r.phaseName ?? '' });
    else if (last) last.x1 = xAt(i + 1);
  });
  return out.filter((s) => s.name);
}

export function drawStrengthChart(canvas: HTMLCanvasElement, records: readonly TrialRecord[], series: Series[], spread?: TrialSpread, animals: readonly (readonly TrialRecord[])[] = []): void {
  if (recorded({ kind: 'strength', target: canvas, records, series })) return;
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const P = phasePad();

  // Y range always includes [-0.2, 1] and grows to fit the data (inhibition, overexpectation).
  let yMin = -0.2;
  let yMax = 1;
  for (const r of records) {
    for (const s of series) {
      for (const v of [r.strengths[s.cue] ?? 0, r.excitation?.[s.cue] ?? 0]) {
        if (v < yMin) yMin = v;
        if (v > yMax) yMax = v;
      }
    }
  }
  yMin = Math.floor(yMin * 5) / 5;
  yMax = Math.ceil(yMax * 5) / 5;
  const n = Math.max(records.length, 10);
  const band = markerBand();
  const plotW = w - P.left - P.right;
  const plotH = h - P.top - P.bottom - band;
  const { d0, d1, x, zoomed } = xAxis(canvas, P.left, plotW, P.top, plotH, 0, n);
  const y = (v: number) => P.top + plotH * (1 - (v - yMin) / (yMax - yMin));

  ctx.fillStyle = '#5b5d78';
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  // Counted in whole steps, so that zero is never written as "-0.0".
  for (let k = Math.round(yMin / 0.2); k * 0.2 <= yMax + 1e-9; k++) {
    const v = k * 0.2;
    ctx.beginPath();
    ctx.moveTo(P.left, y(v));
    ctx.lineTo(w - P.right, y(v));
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? '#b8ab94' : '#ece4d4';
    ctx.stroke();
    ctx.fillText(v.toFixed(1), P.left - 4, y(v));
  }
  drawTrialMarkers(ctx, records, x, d0, d1, P.top + plotH, series);
  drawXTicks(ctx, d0, d1, x, P.top + plotH + band, plotW);
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Ensayos', P.left + plotW / 2, h - 13);

  ctx.save();
  ctx.beginPath();
  ctx.rect(P.left, 0, plotW, P.top + plotH + 1);
  ctx.clip();
  // Phase boundaries as dashed vertical lines.
  if (chartOverlays.phases) {
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#b8ab94';
    for (let i = 1; i < records.length; i++) {
      if (records[i]!.phaseIndex !== records[i - 1]!.phaseIndex) {
        ctx.beginPath();
        ctx.moveTo(x(i), P.top);
        ctx.lineTo(x(i), P.top + plotH);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }
  drawPhaseLabels(ctx, phaseSpans(records, x), P.top, P.left, P.left + plotW);

  if (chartOverlays.animals) {
    for (const s of series) drawThin(ctx, s.color, animals.map((rs) => rs.slice(0, records.length).map((r, i) => [x(i + 1), y(r.strengths[s.cue] ?? 0)])));
  }
  for (const s of spread ? series : []) {
    drawBand(
      ctx,
      s.color,
      records.map((r, i) => {
        const v = r.strengths[s.cue];
        const e = spread?.[i]?.[s.cue];
        return v === undefined || e === undefined ? null : { x: x(i + 1), lo: y(v - e), hi: y(v + e) };
      }),
    );
  }
  ctx.lineWidth = 2;
  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(x(0), y(0));
    records.forEach((r, i) => ctx.lineTo(x(i + 1), y(r.strengths[s.cue] ?? 0)));
    ctx.stroke();
  }
  // Retrieval model: the original (excitatory) learning as a thin dashed line,
  // to show that extinction leaves it in place.
  if (records.some((r) => r.excitation)) {
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    for (const s of series) {
      if (records[0]?.excitation?.[s.cue] === undefined) continue;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(x(0), y(0));
      records.forEach((r, i) => ctx.lineTo(x(i + 1), y(r.excitation?.[s.cue] ?? 0)));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }
  ctx.restore();
  drawZoomUi(ctx, canvas, zoomed, w);
}

/**
 * Suppression ratio per CS trial (Bouton, 2016, fig. 3.6B): 0.5 = no
 * suppression, 0 = complete suppression. Trials without a ratio are skipped.
 */
export function drawSuppressionChart(
  canvas: HTMLCanvasElement,
  records: readonly TrialRecord[],
  color: string,
  series: readonly Series[] = [],
  spread?: readonly (number | undefined)[],
  animals: readonly (readonly TrialRecord[])[] = [],
): void {
  if (recorded({ kind: 'suppression', target: canvas, records, color, series })) return;
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const P = phasePad();

  // Ratios above 0.5 (more presses during the CS) happen by chance; grow the axis up to 1.
  let yMax = 0.6;
  for (const r of records) if (r.suppressionRatio != null && r.suppressionRatio > yMax) yMax = r.suppressionRatio;
  yMax = Math.min(1, Math.ceil(yMax * 10 - 1e-9) / 10);
  const n = Math.max(records.length, 10);
  const band = markerBand();
  const plotW = w - P.left - P.right;
  const plotH = h - P.top - P.bottom - band;
  const { d0, d1, x, zoomed } = xAxis(canvas, P.left, plotW, P.top, plotH, 0, n);
  const y = (v: number) => P.top + plotH * (1 - v / yMax);

  ctx.fillStyle = '#5b5d78';
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= yMax + 1e-9; v += 0.1) {
    ctx.strokeStyle = Math.abs(v - 0.5) < 1e-9 ? '#b8ab94' : '#ece4d4';
    ctx.setLineDash(Math.abs(v - 0.5) < 1e-9 ? [4, 3] : []);
    ctx.beginPath();
    ctx.moveTo(P.left, y(v));
    ctx.lineTo(w - P.right, y(v));
    ctx.stroke();
    ctx.fillText(v.toFixed(1), P.left - 4, y(v));
  }
  ctx.setLineDash([]);
  drawTrialMarkers(ctx, records, x, d0, d1, P.top + plotH, series);
  drawXTicks(ctx, d0, d1, (k) => x(k - 0.5), P.top + plotH + band, plotW);
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Ensayos', P.left + plotW / 2, h - 13);

  ctx.save();
  ctx.beginPath();
  ctx.rect(P.left, 0, plotW, P.top + plotH + 4);
  ctx.clip();
  if (chartOverlays.phases) {
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#b8ab94';
    for (let i = 1; i < records.length; i++) {
      if (records[i]!.phaseIndex !== records[i - 1]!.phaseIndex) {
        ctx.beginPath();
        ctx.moveTo(x(i), P.top);
        ctx.lineTo(x(i), P.top + plotH);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }
  drawPhaseLabels(ctx, phaseSpans(records, x), P.top, P.left, P.left + plotW);

  if (chartOverlays.animals) {
    drawThin(ctx, color, animals.map((rs) => rs.slice(0, records.length).flatMap((r, i) => (r.suppressionRatio == null ? [] : [[x(i + 0.5), y(r.suppressionRatio)] as [number, number]]))));
  }
  if (spread) {
    drawBand(
      ctx,
      color,
      records.flatMap((r, i) => {
        const v = r.suppressionRatio;
        const e = spread[i];
        // Trials without a ratio are skipped, as in the line itself.
        return v === undefined || v === null || e === undefined ? [] : [{ x: x(i + 0.5), lo: y(Math.max(0, v - e)), hi: y(v + e) }];
      }),
    );
  }
  // Each trial's ratio sits in the middle of its slot, above its markers.
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  records.forEach((r, i) => {
    const v = r.suppressionRatio;
    if (v === undefined || v === null) return;
    if (started) ctx.lineTo(x(i + 0.5), y(v));
    else ctx.moveTo(x(i + 0.5), y(v));
    started = true;
  });
  ctx.stroke();
  records.forEach((r, i) => {
    const v = r.suppressionRatio;
    if (v === undefined || v === null) return;
    ctx.beginPath();
    ctx.arc(x(i + 0.5), y(v), 2.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
  drawZoomUi(ctx, canvas, zoomed, w);
}

function setupCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const dpr = window.devicePixelRatio || 1;
  const { w, h } = canvasSize(canvas);
  if (w === 0 || h === 0) return null;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '11px Montserrat, system-ui, sans-serif';
  return { ctx, w, h };
}

/**
 * Cumulative record (Bouton, 2016, fig. 7.7-7.8): each press steps the pen up,
 * time runs to the right, and each reinforcer leaves a short downward tick.
 * Like a real cumulative recorder, the pen resets to the bottom when it
 * reaches the top of the paper (`resetAt` responses).
 */
export function drawCumulativeRecord(
  canvas: HTMLCanvasElement,
  pressTicks: readonly number[],
  reinforcerTicks: readonly number[],
  view: { fromTick: number; toTick: number },
  phaseStartTicks: readonly number[],
  ticksPerMinute: number,
  color: string,
  resetAt = 500,
  phaseNames: readonly string[] = [],
): void {
  if (recorded({ kind: 'single', target: canvas, draw: () => drawCumulativeRecord(canvas, pressTicks, reinforcerTicks, view, phaseStartTicks, ticksPerMinute, color, resetAt, phaseNames) })) return;
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const P = phasePad();
  const plotW = w - P.left - P.right;
  const plotH = h - P.top - P.bottom;
  const axis = xAxis(canvas, P.left, plotW, P.top, plotH, view.fromTick, Math.max(view.fromTick + 1, view.toTick));
  const fromTick = axis.d0;
  const toTick = axis.d1;
  const span = Math.max(1, toTick - fromTick);
  const x = axis.x;
  const y = (n: number) => P.top + plotH * (1 - n / resetAt);

  // Paper with a faint grid every 100 responses and every 5 minutes.
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(P.left, P.top, plotW, plotH);
  ctx.strokeStyle = '#ece4d4';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let n = 0; n <= resetAt; n += 100) {
    ctx.beginPath();
    ctx.moveTo(P.left, y(n));
    ctx.lineTo(w - P.right, y(n));
    ctx.stroke();
    ctx.fillText(String(n), P.left - 4, y(n));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const fromMin = fromTick / ticksPerMinute;
  const spanMin = span / ticksPerMinute;
  const stepMin = spanMin > 40 ? 10 : spanMin > 12 ? 5 : 1;
  for (let m = Math.ceil(fromMin / stepMin - 1e-9) * stepMin; m <= fromMin + spanMin + 1e-9; m += stepMin) {
    const xx = x(m * ticksPerMinute);
    ctx.beginPath();
    ctx.moveTo(xx, P.top);
    ctx.lineTo(xx, P.top + plotH);
    ctx.stroke();
    ctx.fillText(String(m), xx, P.top + plotH + 3);
  }
  ctx.fillText('Minutos', P.left + plotW / 2, h - 14);

  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#b8ab94';
  for (const t of chartOverlays.phases ? phaseStartTicks : []) {
    if (t <= fromTick || t >= toTick) continue;
    ctx.beginPath();
    ctx.moveTo(x(t), P.top);
    ctx.lineTo(x(t), P.top + plotH);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  drawPhaseLabels(
    ctx,
    phaseStartTicks
      .map((t, i) => ({ x0: x(t), x1: x(phaseStartTicks[i + 1] ?? toTick), name: phaseNames[i] ?? '' }))
      .filter((sp) => sp.name),
    P.top,
    P.left,
    P.left + plotW,
  );

  // Pen trace.
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.left, P.top - 2, plotW, plotH + 4);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x(fromTick), y(0));
  let count = 0;
  let r = 0;
  const marks: [number, number][] = [];
  let lastTick = fromTick;
  for (const t of pressTicks) {
    if (t <= fromTick) continue;
    if (t > toTick) break;
    lastTick = t;
    // Pellets that dropped since the previous press (delayed ones fall between presses).
    while (r < reinforcerTicks.length && (reinforcerTicks[r] as number) < t) {
      const rt = reinforcerTicks[r] as number;
      if (rt > fromTick) marks.push([x(rt), y(count)]);
      r++;
    }
    while (r < reinforcerTicks.length && (reinforcerTicks[r] as number) <= t) r++;
    ctx.lineTo(x(t), y(count));
    count++;
    if (count > resetAt) {
      count = 1;
      ctx.lineTo(x(t), y(0));
    }
    ctx.lineTo(x(t), y(count));
    if (r > 0 && reinforcerTicks[r - 1] === t) marks.push([x(t), y(count)]);
  }
  ctx.lineTo(x(lastTick), y(count));
  ctx.stroke();
  // Reinforcer ticks: short diagonal deflections, as in fig. 7.8.
  ctx.strokeStyle = '#5b5d78';
  ctx.lineWidth = 1.2;
  for (const [mx, my] of chartOverlays.us ? marks : []) {
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + 4, my + 5);
    ctx.stroke();
  }
  ctx.restore();
  drawZoomUi(ctx, canvas, axis.zoomed, w);
}

/** Presses per minute as bars, with phase boundaries (e.g. fig. 2.14). */
export function drawRateChart(
  canvas: HTMLCanvasElement,
  minutes: readonly RateMinute[],
  totalMinutes: number,
  colors: readonly string[],
): void {
  if (recorded({ kind: 'rate', target: canvas, minutes, totalMinutes, colors })) return;
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const P = phasePad();
  const plotW = w - P.left - P.right;
  const plotH = h - P.top - P.bottom;
  let yMax = 20;
  for (const m of minutes) yMax = Math.max(yMax, m.presses + (m.sem ?? 0));
  yMax = Math.ceil(yMax / 20) * 20;
  const n = Math.max(1, Math.ceil(totalMinutes));
  const { d0, d1, x, zoomed } = xAxis(canvas, P.left, plotW, P.top, plotH, 0, n);
  const at = (i: number): number => minutes[i]?.start ?? (i > 0 && i === minutes.length ? at(i - 1) + (minutes[i - 1]?.length ?? 1) : i);
  const y = (v: number) => P.top + plotH * (1 - v / yMax);

  ctx.strokeStyle = '#ece4d4';
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const step = yMax / 4;
  for (let v = 0; v <= yMax + 1e-9; v += step) {
    ctx.beginPath();
    ctx.moveTo(P.left, y(v));
    ctx.lineTo(w - P.right, y(v));
    ctx.stroke();
    ctx.fillText(String(Math.round(v)), P.left - 4, y(v));
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.left, 0, plotW, h);
  ctx.clip();
  minutes.forEach((m, i) => {
    const from = at(i);
    const to = from + (m.length ?? 1);
    if (to < d0 || from > d1) return;
    ctx.fillStyle = colors[m.phaseIndex % colors.length] as string;
    ctx.fillRect(x(from) + 0.5, y(m.presses), Math.max(1, x(to) - x(from) - 1), y(0) - y(m.presses));
    if (m.sem) {
      ctx.fillStyle = '#1f1b45';
      ctx.fillRect((x(from) + x(to)) / 2 - 0.5, y(m.presses + m.sem), 1, y(m.presses - m.sem) - y(m.presses + m.sem));
    }
  });
  drawPhaseLabels(ctx, phaseSpans(minutes, (i) => x(at(i))), P.top, P.left, P.left + plotW);
  ctx.restore();
  drawXTicks(ctx, d0, d1, x, P.top + plotH, plotW, 0);
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Minutos (presiones por minuto)', P.left + plotW / 2, h - 13);
  drawZoomUi(ctx, canvas, zoomed, w);
}

/**
 * Distribution of behaviour over the approximations to a lever press, like
 * the curves of fig. 2.7: bars for the current distribution, an outline for
 * the starting one, and the trainer's criterion shaded.
 */
export function drawDistributionChart(
  canvas: HTMLCanvasElement,
  current: readonly number[],
  initial: readonly number[],
  labels: readonly string[],
  color: string,
  criterion: number | null,
): void {
  if (recorded({ kind: 'distribution', target: canvas, current, initial, labels, color, criterion })) return;
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const pad = { left: 40, right: 10, top: 10, bottom: 34 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const n = current.length;
  const bw = plotW / n;
  const y = (v: number) => pad.top + plotH * (1 - v);

  ctx.strokeStyle = '#ece4d4';
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= 1 + 1e-9; v += 0.25) {
    ctx.beginPath();
    ctx.moveTo(pad.left, y(v));
    ctx.lineTo(w - pad.right, y(v));
    ctx.stroke();
    ctx.fillText(`${Math.round(v * 100)} %`, pad.left - 4, y(v));
  }
  if (criterion !== null) {
    ctx.fillStyle = 'rgba(232, 179, 58, 0.18)';
    ctx.fillRect(pad.left + criterion * bw, pad.top, (n - criterion) * bw, plotH);
  }
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = color;
    const v = current[i] as number;
    ctx.fillRect(pad.left + i * bw + 4, y(v), bw - 8, y(0) - y(v));
    ctx.strokeStyle = '#5b5d78';
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(pad.left + i * bw + 4, y(initial[i] as number), bw - 8, y(0) - y(initial[i] as number));
    ctx.setLineDash([]);
    ctx.fillStyle = '#5b5d78';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '10px Montserrat, system-ui, sans-serif';
    const words = (labels[i] as string).split(' ');
    ctx.fillText(words[0] as string, pad.left + (i + 0.5) * bw, y(0) + 4);
    if (words.length > 1) ctx.fillText(words.slice(1).join(' '), pad.left + (i + 0.5) * bw, y(0) + 16);
  }
}

/** Two or more lines over a shared x axis (e.g. responses with the light on vs off, fig. 7.5). */
export function drawLines(
  canvas: HTMLCanvasElement,
  series: LineSeries[],
  xLabel: string,
  yMaxMin = 1,
  yFormat: (v: number) => string = (v) => String(Math.round(v)),
  opts: LineOptions = {},
): void {
  if (recorded({ kind: 'lines', target: canvas, series, xLabel, yMaxMin, yFormat, opts })) return;
  opts.onDraw?.(series);
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const phaseItems = (opts.phases ?? []).map((name, i, all) => ({ name, phaseIndex: all.slice(0, i + 1).filter((x, k) => k === 0 || x !== all[k - 1]).length }));
  const nPhases = phaseItems.at(-1)?.phaseIndex ?? 0;
  const showPhases = nPhases > 1 && nPhases < phaseItems.length && nPhases <= 12;
  // The strip for the names is kept from the first point, so the plot does not jump.
  const P = opts.phases ? phasePad() : PAD;
  const plotW = w - P.left - P.right;
  const plotH = h - P.top - P.bottom;
  // Everything drawn must fit: the lines, their bands and, when shown, each animal.
  const extremes = series.flatMap((s) => [
    ...s.values.flatMap((v, i) => (v === null ? [] : [v - (s.sem?.[i] ?? 0), v + (s.sem?.[i] ?? 0)])),
    ...(chartOverlays.animals ? (s.animals ?? []).flatMap((a) => a.filter((v): v is number => v !== null)) : []),
  ]);
  let yMax = yMaxMin;
  for (const v of extremes) if (v > yMax) yMax = v;
  // The top of the axis is a grid line too.
  const step = yStep(yMax, yFormat);
  const above = Math.ceil(yMax / step - 1e-9);
  yMax = above * step;
  const n = Math.max(opts.minPoints ?? 10, ...series.map((s) => s.values.length));
  const axis = xAxis(canvas, P.left, plotW, P.top, plotH, 0, n);
  // Negative values (e.g. an inhibitor's V) extend the axis below 0.
  let yMin = 0;
  for (const v of extremes) if (v < yMin) yMin = v;
  // Keep 0 on a grid line: the negative part uses whole steps of the positive one.
  const below = yMin < 0 ? Math.ceil(-yMin / step - 1e-9) : 0;
  yMin = -below * step;
  const x = (i: number) => axis.x(i + 0.5);
  const y = (v: number) => P.top + plotH * ((yMax - v) / (yMax - yMin));
  ctx.strokeStyle = '#ece4d4';
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let k = -below; k <= above; k++) {
    const v = step * k;
    ctx.beginPath();
    ctx.moveTo(P.left, y(v));
    ctx.lineTo(w - P.right, y(v));
    ctx.stroke();
    ctx.fillText(yFormat(v), P.left - 4, y(v));
  }
  if (yMin < 0) {
    ctx.strokeStyle = '#9a9cb5';
    ctx.beginPath();
    ctx.moveTo(P.left, y(0));
    ctx.lineTo(w - P.right, y(0));
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(xLabel, P.left + plotW / 2, h - 13);
  if (opts.xTicks) {
    // Named points (groups, conditions): label each visible one.
    opts.xTicks.forEach((label, i) => {
      if (i + 0.5 >= axis.d0 && i + 0.5 <= axis.d1) ctx.fillText(label, x(i), h - P.bottom + 2);
    });
  } else {
    drawXTicks(ctx, axis.d0, axis.d1, (k) => x(k - 1), P.top + plotH, plotW, 1);
  }
  if (showPhases && chartOverlays.phases) {
    // Boundaries fall between the last point of a phase and the first of the next.
    const xb = (i: number) => axis.x(i);
    ctx.save();
    ctx.beginPath();
    ctx.rect(P.left, 0, plotW, h);
    ctx.clip();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#b8ab94';
    for (let i = 1; i < phaseItems.length; i++) {
      if (phaseItems[i]!.phaseIndex === phaseItems[i - 1]!.phaseIndex) continue;
      ctx.beginPath();
      ctx.moveTo(xb(i), P.top);
      ctx.lineTo(xb(i), P.top + plotH);
      ctx.stroke();
    }
    ctx.restore();
    drawPhaseLabels(ctx, phaseSpans(phaseItems.map((it) => ({ phaseIndex: it.phaseIndex, phaseName: it.name })), xb), P.top, P.left, P.left + plotW);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.left, 0, plotW, h);
  ctx.clip();
  if (chartOverlays.animals) {
    for (const s of series) {
      drawThin(ctx, s.color, (s.animals ?? []).map((a) => a.slice(0, s.values.length).flatMap((v, i) => (v === null ? [] : [[x(i), y(v)] as [number, number]]))));
    }
  }
  for (const s of series) {
    if (!s.sem) continue;
    drawBand(
      ctx,
      s.color,
      s.values.map((v, i) => (v === null ? null : { x: x(i), lo: y(v - (s.sem?.[i] ?? 0)), hi: y(v + (s.sem?.[i] ?? 0)) })),
    );
  }
  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    s.values.forEach((v, i) => {
      if (v === null) return;
      if (started) ctx.lineTo(x(i), y(v));
      else ctx.moveTo(x(i), y(v));
      started = true;
    });
    ctx.stroke();
    s.values.forEach((v, i) => {
      if (v === null) return;
      ctx.beginPath();
      ctx.arc(x(i), y(v), 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();
  if (opts.names) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    let right = w - P.right - 4;
    for (const s of [...series].reverse()) {
      const text = `━ ${s.label}`;
      ctx.fillStyle = s.color;
      ctx.fillText(text, right, P.top + 2);
      right -= ctx.measureText(text).width + 12;
    }
  }
  drawZoomUi(ctx, canvas, axis.zoomed, w);
}

/**
 * Scatter of one point per group with an optional fitted curve, e.g.
 * Herrnstein's hyperbola (fig. 7.11): reinforcers per hour (x) against
 * responses per minute (y).
 */
export function drawScatter(
  canvas: HTMLCanvasElement,
  points: ScatterPoint[],
  /** Curve fitted to the points drawn (null = none). */
  curve: ((points: readonly ScatterPoint[]) => ((x: number) => number) | null) | null,
  xLabel: string,
  yLabel: string,
  opts: ScatterOptions = {},
): void {
  if (recorded({ kind: 'scatter', target: canvas, points, curve, xLabel, yLabel, opts })) return;
  opts.onDraw?.(points);
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const all = points.flatMap((p) => [p, ...(p.animals ?? [])]);
  const xRaw = opts.xMax ?? Math.max(10, ...all.map((p) => p.x)) * 1.05;
  const yRaw = opts.yMax ?? Math.max(10, ...all.map((p) => p.y)) * 1.1;
  const whole = (v: number) => String(Math.round(v));
  const xGap = yStep(xRaw, whole);
  const yGap = yStep(yRaw, whole);
  const xMax = Math.ceil(xRaw / xGap - 1e-9) * xGap;
  const yMax = Math.ceil(yRaw / yGap - 1e-9) * yGap;
  const x = (v: number) => PAD.left + (plotW * v) / xMax;
  const y = (v: number) => PAD.top + plotH * (1 - v / yMax);
  ctx.strokeStyle = '#ece4d4';
  ctx.fillStyle = '#5b5d78';
  for (let vy = 0; vy <= yMax + 1e-9; vy += yGap) {
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(vy));
    ctx.lineTo(w - PAD.right, y(vy));
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(whole(vy), PAD.left - 4, y(vy));
  }
  for (let vx = 0; vx <= xMax + 1e-9; vx += xGap) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(whole(vx), x(vx), h - PAD.bottom + 3);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(xLabel, PAD.left + plotW / 2, h - 13);
  ctx.save();
  ctx.translate(11, PAD.top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textBaseline = 'middle';
  ctx.fillText(yLabel, 0, 0);
  ctx.restore();
  const line = curve?.(points) ?? null;
  if (line) {
    ctx.strokeStyle = '#5b5d78';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const vx = (xMax * i) / 100;
      const vy = Math.min(yMax, line(vx));
      if (i === 0) ctx.moveTo(x(vx), y(vy));
      else ctx.lineTo(x(vx), y(vy));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.globalAlpha = 0.25;
  for (const p of points) {
    ctx.fillStyle = p.color;
    for (const a of p.animals ?? []) {
      ctx.beginPath();
      ctx.arc(x(a.x), y(a.y), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const spots = labelSpots(
    points.map((p) => ({ x: x(p.x), y: y(p.y), w: ctx.measureText(p.label).width })),
    { left: PAD.left, right: w, bottom: PAD.top + plotH },
  );
  points.forEach((p, i) => {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x(p.x), y(p.y), 5, 0, Math.PI * 2);
    ctx.fill();
    const spot = spots[i] as { x: number; y: number };
    // A light edge keeps the label readable over the curve.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(p.label, spot.x, spot.y);
    ctx.restore();
    ctx.fillText(p.label, spot.x, spot.y);
  });
}

const LABEL_H = 12;

/**
 * Where to write each point's label (left end and baseline of the text): beside the
 * point, on the first corner where it stays inside the plot and covers neither
 * another point nor an earlier label.
 */
export function labelSpots(
  points: readonly { x: number; y: number; w: number }[],
  area: { left: number; right: number; bottom: number },
): { x: number; y: number }[] {
  const placed: { x: number; y: number; w: number }[] = [];
  return points.map((p, i) => {
    const corners = [
      { x: p.x + 7, y: p.y - 3 },
      { x: p.x - 7 - p.w, y: p.y - 3 },
      { x: p.x + 7, y: p.y + 3 + LABEL_H },
      { x: p.x - 7 - p.w, y: p.y + 3 + LABEL_H },
    ];
    const inside = (c: { x: number; y: number }) => c.x >= area.left && c.x + p.w <= area.right && c.y <= area.bottom;
    const free = (c: { x: number; y: number }) =>
      points.every((o, j) => j === i || o.x + 6 < c.x || o.x - 6 > c.x + p.w || o.y + 6 < c.y - LABEL_H || o.y - 6 > c.y) &&
      placed.every((o) => o.x + o.w < c.x || o.x > c.x + p.w || o.y < c.y - LABEL_H || o.y - LABEL_H > c.y);
    const spot = corners.find((c) => inside(c) && free(c)) ?? corners.find(inside) ?? (corners[0] as { x: number; y: number });
    placed.push({ ...spot, w: p.w });
    return spot;
  });
}
