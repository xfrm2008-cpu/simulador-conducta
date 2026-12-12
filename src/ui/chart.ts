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
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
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
      const v = r.strengths[s.cue] ?? 0;
      if (v < yMin) yMin = v;
      if (v > yMax) yMax = v;
    }
  }
  yMin = Math.floor(yMin * 5) / 5;
  yMax = Math.ceil(yMax * 5) / 5;
  const n = Math.max(records.length, 10);
  const plotW = w - PAD.left - PAD.right;
  const plotH = h - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (plotW * i) / n;
  const y = (v: number) => PAD.top + plotH * (1 - (v - yMin) / (yMax - yMin));

  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#6f6656';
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
}

/**
 * Suppression ratio per CS trial (Bouton, 2016, fig. 3.6B): 0.5 = no
 * suppression, 0 = complete suppression. Trials without a ratio are skipped.
 */
export function drawSuppressionChart(canvas: HTMLCanvasElement, records: readonly TrialRecord[], color: string): void {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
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

  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#6f6656';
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
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '11px system-ui, sans-serif';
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
  ctx.fillStyle = '#6f6656';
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
  ctx.strokeStyle = '#8a5a35';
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
  ctx.fillStyle = '#6f6656';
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
  ctx.fillStyle = '#6f6656';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Minutos (presiones por minuto)', PAD.left + plotW / 2, h - 14);
}
