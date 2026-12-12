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
