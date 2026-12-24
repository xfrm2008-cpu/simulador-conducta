/** Horizontal bars with a label and a value, used by the test results of most experiments. */
import { recorded, type BarOptions, type BarRow } from './plots';

function span(className: string, text?: string): HTMLSpanElement {
  const e = document.createElement('span');
  e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function drawBars(box: HTMLElement, rows: BarRow[], opts: BarOptions): void {
  if (recorded({ kind: 'bars', target: box, rows, opts })) return;
  box.innerHTML = '';
  if (rows.length === 0) {
    box.textContent = opts.empty ?? '';
    return;
  }
  const max = opts.max(rows) || 1;
  const pct = (v: number) => Math.min(100, Math.max(0, (100 * v) / max));
  const group = rows.some((r) => r.animals);
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = `test-row${opts.narrow ? '' : ' wide'}${group ? ' with-animals' : ''}`;
    if (r.title) row.title = r.title;
    const track = span('test-track');
    const bar = span('test-bar');
    bar.style.width = `${pct(r.value ?? 0)}%`;
    if (r.color) bar.style.background = r.color;
    if (r.opacity !== undefined) bar.style.opacity = String(r.opacity);
    track.append(bar);
    if (opts.restColor && r.value !== null) {
      track.style.background = opts.restColor;
      bar.style.borderRadius = '0';
    }
    let shown: HTMLElement = track;
    if (r.animals && r.value !== null) {
      // The track clips its bar, so the marks go on a layer above it.
      shown = span('test-plot');
      shown.append(track);
      for (const v of r.animals) {
        const dot = span('test-dot');
        dot.style.left = `${pct(v)}%`;
        shown.append(dot);
      }
      const error = span('test-error');
      const from = pct(r.value - (r.sem ?? 0));
      error.style.left = `${from}%`;
      error.style.width = `${pct(r.value + (r.sem ?? 0)) - from}%`;
      shown.append(error);
    }
    const value = r.value === null ? '—' : opts.format(r.value);
    row.append(span('test-label', r.label), shown, span('test-value', r.animals && r.value !== null ? `${value} ± ${opts.format(r.sem ?? 0)}` : value));
    box.append(row);
  }
}
