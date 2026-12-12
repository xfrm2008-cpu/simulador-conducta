import { canvasSize } from './canvasSize';
/**
 * Minimal Canvas 2D line chart for associative strength over trials.
 * No chart library: keeps the bundle small for low-end machines.
 */
import type { TrialRecord } from '../engine';

export interface Series {
  cue: string;
  label: string;
  color: string;
}

const PAD = { left: 40, right: 10, top: 10, bottom: 28 };

export function drawStrengthChart(canvas: HTMLCanvasElement, records: readonly TrialRecord[], series: Series[]): void {
  const dpr = window.devicePixelRatio || 1;
  const { w, h } = canvasSize(canvas);
  if (w === 0 || h === 0) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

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
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (plotW * i) / n;
  const y = (v: number) => PAD.top + plotH * (1 - (v - yMin) / (yMax - yMin));

  ctx.font = '11px Montserrat, system-ui, sans-serif';
  ctx.fillStyle = '#5b5d78';
  ctx.strokeStyle = '#ece4d4';
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = yMin; v <= yMax + 1e-9; v += 0.2) {
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(v));
    ctx.lineTo(w - PAD.right, y(v));
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? '#b8ab94' : '#ece4d4';
    ctx.stroke();
    ctx.fillText(v.toFixed(1), PAD.left - 4, y(v));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Ensayos', PAD.left + plotW / 2, h - 14);

  // Phase boundaries as dashed vertical lines.
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#b8ab94';
  for (let i = 1; i < records.length; i++) {
    if (records[i]!.phaseIndex !== records[i - 1]!.phaseIndex) {
      ctx.beginPath();
      ctx.moveTo(x(i), PAD.top);
      ctx.lineTo(x(i), PAD.top + plotH);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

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
}

/**
 * Suppression ratio per CS trial (Bouton, 2016, fig. 3.6B): 0.5 = no
 * suppression, 0 = complete suppression. Trials without a ratio are skipped.
 */
export function drawSuppressionChart(canvas: HTMLCanvasElement, records: readonly TrialRecord[], color: string): void {
  const dpr = window.devicePixelRatio || 1;
  const { w, h } = canvasSize(canvas);
  if (w === 0 || h === 0) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Ratios above 0.5 (more presses during the CS) happen by chance; grow the axis up to 1.
  let yMax = 0.6;
  for (const r of records) if (r.suppressionRatio != null && r.suppressionRatio > yMax) yMax = r.suppressionRatio;
  yMax = Math.min(1, Math.ceil(yMax * 10 - 1e-9) / 10);
  const n = Math.max(records.length, 10);
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (plotW * i) / n;
  const y = (v: number) => PAD.top + plotH * (1 - v / yMax);

  ctx.font = '11px Montserrat, system-ui, sans-serif';
  ctx.fillStyle = '#5b5d78';
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= yMax + 1e-9; v += 0.1) {
    ctx.strokeStyle = Math.abs(v - 0.5) < 1e-9 ? '#b8ab94' : '#ece4d4';
    ctx.setLineDash(Math.abs(v - 0.5) < 1e-9 ? [4, 3] : []);
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(v));
    ctx.lineTo(w - PAD.right, y(v));
    ctx.stroke();
    ctx.fillText(v.toFixed(1), PAD.left - 4, y(v));
  }
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Ensayos', PAD.left + plotW / 2, h - 14);

  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#b8ab94';
  for (let i = 1; i < records.length; i++) {
    if (records[i]!.phaseIndex !== records[i - 1]!.phaseIndex) {
      ctx.beginPath();
      ctx.moveTo(x(i + 0.5), PAD.top);
      ctx.lineTo(x(i + 0.5), PAD.top + plotH);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  records.forEach((r, i) => {
    const v = r.suppressionRatio;
    if (v === undefined || v === null) return;
    if (started) ctx.lineTo(x(i + 1), y(v));
    else ctx.moveTo(x(i + 1), y(v));
    started = true;
  });
  ctx.stroke();
  records.forEach((r, i) => {
    const v = r.suppressionRatio;
    if (v === undefined || v === null) return;
    ctx.beginPath();
    ctx.arc(x(i + 1), y(v), 2.5, 0, Math.PI * 2);
    ctx.fill();
  });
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
): void {
  const { fromTick, toTick } = view;
  const span = Math.max(1, toTick - fromTick);
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const x = (tick: number) => PAD.left + (plotW * (tick - fromTick)) / span;
  const y = (n: number) => PAD.top + plotH * (1 - n / resetAt);

  // Paper with a faint grid every 100 responses and every 5 minutes.
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(PAD.left, PAD.top, plotW, plotH);
  ctx.strokeStyle = '#ece4d4';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let n = 0; n <= resetAt; n += 100) {
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(n));
    ctx.lineTo(w - PAD.right, y(n));
    ctx.stroke();
    ctx.fillText(String(n), PAD.left - 4, y(n));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const fromMin = fromTick / ticksPerMinute;
  const spanMin = span / ticksPerMinute;
  const stepMin = spanMin > 40 ? 10 : spanMin > 12 ? 5 : 1;
  for (let m = Math.ceil(fromMin / stepMin - 1e-9) * stepMin; m <= fromMin + spanMin + 1e-9; m += stepMin) {
    const xx = x(m * ticksPerMinute);
    ctx.beginPath();
    ctx.moveTo(xx, PAD.top);
    ctx.lineTo(xx, PAD.top + plotH);
    ctx.stroke();
    ctx.fillText(String(m), xx, PAD.top + plotH + 3);
  }
  ctx.fillText('Minutos', PAD.left + plotW / 2, h - 14);

  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#b8ab94';
  for (const t of phaseStartTicks) {
    if (t <= fromTick || t >= toTick) continue;
    ctx.beginPath();
    ctx.moveTo(x(t), PAD.top);
    ctx.lineTo(x(t), PAD.top + plotH);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Pen trace.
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
  for (const [mx, my] of marks) {
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + 4, my + 5);
    ctx.stroke();
  }
}

/** Presses per minute as bars, with phase boundaries (e.g. fig. 2.14). */
export function drawRateChart(
  canvas: HTMLCanvasElement,
  minutes: readonly { presses: number; phaseIndex: number }[],
  totalMinutes: number,
  colors: readonly string[],
): void {
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  let yMax = 20;
  for (const m of minutes) if (m.presses > yMax) yMax = m.presses;
  yMax = Math.ceil(yMax / 20) * 20;
  const n = Math.max(1, Math.ceil(totalMinutes));
  const bw = plotW / n;
  const y = (v: number) => PAD.top + plotH * (1 - v / yMax);

  ctx.strokeStyle = '#ece4d4';
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const step = yMax / 4;
  for (let v = 0; v <= yMax + 1e-9; v += step) {
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(v));
    ctx.lineTo(w - PAD.right, y(v));
    ctx.stroke();
    ctx.fillText(String(Math.round(v)), PAD.left - 4, y(v));
  }
  minutes.forEach((m, i) => {
    ctx.fillStyle = colors[m.phaseIndex % colors.length] as string;
    ctx.fillRect(PAD.left + i * bw + 0.5, y(m.presses), Math.max(1, bw - 1), y(0) - y(m.presses));
  });
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Minutos (presiones por minuto)', PAD.left + plotW / 2, h - 14);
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
  series: { label: string; color: string; values: (number | null)[] }[],
  xLabel: string,
  yMaxMin = 1,
  yFormat: (v: number) => string = (v) => String(Math.round(v)),
  opts: { minPoints?: number; xTicks?: string[] } = {},
): void {
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  let yMax = yMaxMin;
  let n = opts.minPoints ?? 10;
  for (const s of series) {
    n = Math.max(n, s.values.length);
    for (const v of s.values) if (v !== null && v > yMax) yMax = v;
  }
  const x = (i: number) => PAD.left + (plotW * (i + 0.5)) / n;
  const y = (v: number) => PAD.top + plotH * (1 - v / yMax);
  ctx.strokeStyle = '#ece4d4';
  ctx.fillStyle = '#5b5d78';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let k = 0; k <= 4; k++) {
    const v = (yMax * k) / 4;
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(v));
    ctx.lineTo(w - PAD.right, y(v));
    ctx.stroke();
    ctx.fillText(yFormat(v), PAD.left - 4, y(v));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(xLabel, PAD.left + plotW / 2, h - 14);
  opts.xTicks?.forEach((label, i) => ctx.fillText(label, x(i), h - PAD.bottom + 2));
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
}

/**
 * Scatter of one point per group with an optional fitted curve, e.g.
 * Herrnstein's hyperbola (fig. 7.11): reinforcers per hour (x) against
 * responses per minute (y).
 */
export function drawScatter(
  canvas: HTMLCanvasElement,
  points: { x: number; y: number; color: string; label: string }[],
  curve: ((x: number) => number) | null,
  xLabel: string,
  yLabel: string,
): void {
  const c = setupCanvas(canvas);
  if (!c) return;
  const { ctx, w, h } = c;
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const niceMax = (v: number) => {
    const step = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
    return Math.ceil(v / step) * step;
  };
  const xMax = niceMax(Math.max(10, ...points.map((p) => p.x)) * 1.05);
  const yRaw = Math.max(10, ...points.map((p) => p.y)) * 1.1;
  const yStep = 2 * 10 ** Math.floor(Math.log10(yRaw));
  const yMax = Math.ceil(yRaw / yStep) * yStep; // four round ticks
  const x = (v: number) => PAD.left + (plotW * v) / xMax;
  const y = (v: number) => PAD.top + plotH * (1 - v / yMax);
  ctx.strokeStyle = '#ece4d4';
  ctx.fillStyle = '#5b5d78';
  for (let k = 0; k <= 4; k++) {
    const vy = (yMax * k) / 4;
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(vy));
    ctx.lineTo(w - PAD.right, y(vy));
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(vy)), PAD.left - 4, y(vy));
    const vx = (xMax * k) / 4;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(String(Math.round(vx)), x(vx), h - PAD.bottom + 3);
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
  if (curve) {
    ctx.strokeStyle = '#5b5d78';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const vx = (xMax * i) / 100;
      const vy = Math.min(yMax, curve(vx));
      if (i === 0) ctx.moveTo(x(vx), y(vy));
      else ctx.lineTo(x(vx), y(vy));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  for (const p of points) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x(p.x), y(p.y), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(p.label, x(p.x) + 7, y(p.y) - 3);
  }
}
