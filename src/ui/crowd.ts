/**
 * Averages of a group of animals. The view of a group is run once per animal
 * with its plots recorded (plots.ts), and equal plots are averaged: line by
 * line, point by point and bar by bar. That gives the mean of the animals'
 * own values, as in the figures of the book, not a single animal's data with
 * the trials pooled.
 */
import { summarize, type TrialRecord } from '../engine';
import { drawBars } from './bars';
import { drawDistributionChart, drawLines, drawRateChart, drawScatter, drawStrengthChart, drawSuppressionChart } from './chart';
import type { BarRow, LineSeries, Plot, RateMinute, ScatterPoint } from './plots';

type Of<K extends Plot['kind']> = Extract<Plot, { kind: K }>;

/**
 * A point needs data from most animals: while the simulation runs some are a
 * trial ahead, and a mean of those few would jump.
 */
const enough = (n: number, total: number) => n >= Math.max(1, Math.ceil(total * 0.6));

/** Pairs items across animals by label, and by order among equal labels. */
function keyed<T extends { label: string }>(items: readonly T[]): Map<string, T> {
  const seen = new Map<string, number>();
  return new Map(
    items.map((x) => {
      const k = seen.get(x.label) ?? 0;
      seen.set(x.label, k + 1);
      return [`${x.label}#${k}`, x];
    }),
  );
}

/** Items of all the animals with the same key; the keys of `base` first. */
function matched<T extends { label: string }>(base: readonly T[], all: readonly (readonly T[])[]): { model: T; each: (T | undefined)[] }[] {
  const maps = all.map(keyed);
  const models = keyed(base);
  for (const m of maps) for (const [k, v] of m) if (!models.has(k)) models.set(k, v);
  return [...models].map(([k, model]) => ({ model, each: maps.map((m) => m.get(k)) }));
}

/**
 * Mean ± SEM of each position of several rows of numbers. A position that is
 * empty for lack of data (some animals are still to reach it) is left out; an
 * undefined value (null inside the row, e.g. a ratio 0/0) only drops that animal.
 */
export function meanLine(rows: readonly (readonly (number | null)[])[]): { values: (number | null)[]; sem: (number | null)[] } {
  const n = Math.max(0, ...rows.map((r) => r.length));
  const values: (number | null)[] = [];
  const sem: (number | null)[] = [];
  for (let i = 0; i < n; i++) {
    if (!enough(rows.filter((r) => i < r.length).length, rows.length)) break;
    const s = summarize(rows.map((r) => r[i]));
    values.push(s ? s.mean : null);
    sem.push(s ? s.sem : null);
  }
  return { values, sem };
}

const averageSeries = (base: readonly LineSeries[], all: readonly (readonly LineSeries[])[]): LineSeries[] =>
  matched(base, all).map(({ model, each }) => {
    const animals = each.map((s) => s?.values ?? []);
    return { label: model.label, color: model.color, ...meanLine(animals), animals };
  });

/** True if every animal got the same type of trial at each position (they do unless the order is random). */
function sameTrials(all: readonly (readonly TrialRecord[])[]): boolean {
  const longest = all.reduce((a, b) => (b.length > a.length ? b : a), []);
  return all.every((rs) => rs.every((r, i) => r.label === longest[i]?.label));
}

/** Trial records with the mean strengths of the group, and their standard errors. */
function averageRecords(all: readonly (readonly TrialRecord[])[], cues: readonly string[]) {
  const longest = all.reduce((a, b) => (b.length > a.length ? b : a), []);
  const same = sameTrials(all);
  const records: TrialRecord[] = [];
  const strengths: Record<string, number>[] = [];
  const ratios: (number | undefined)[] = [];
  for (let i = 0; i < longest.length; i++) {
    const at = all.flatMap((rs) => (rs[i] ? [rs[i] as TrialRecord] : []));
    if (!enough(at.length, all.length)) break;
    const model = longest[i] as TrialRecord;
    const v: Record<string, number> = {};
    const e: Record<string, number> = {};
    const sem: Record<string, number> = {};
    for (const c of cues) {
      const s = summarize(at.map((r) => r.strengths[c]));
      if (s) {
        v[c] = s.mean;
        sem[c] = s.sem;
      }
      const x = summarize(at.map((r) => r.excitation?.[c]));
      if (x) e[c] = x.mean;
    }
    const ratio = summarize(at.map((r) => r.suppressionRatio));
    records.push({
      ...model,
      strengths: v,
      ...(model.excitation ? { excitation: e } : {}),
      ...(model.suppressionRatio === undefined ? {} : { suppressionRatio: ratio ? ratio.mean : null }),
      // With a random order the animals got different trials at this position: no marks under the plot.
      ...(same ? {} : { cues: [], us: false }),
    });
    strengths.push(sem);
    ratios.push(ratio?.sem);
  }
  return { records, strengths, ratios };
}

/** Colours of the lines by type of trial, when a group's trials come in random order. */
const TYPE_COLORS = ['#251777', '#f07800', '#5b6ee8', '#b23a7a', '#1f9e8a'];

/** Suppression ratio by type of trial: the k-th trial of each type of every animal. */
function ratiosByType(all: readonly (readonly TrialRecord[])[]): LineSeries[] {
  const perAnimal = all.map((rs) => {
    const by = new Map<string, (number | null)[]>();
    for (const r of rs) {
      if (r.suppressionRatio === undefined || r.cues.length === 0) continue;
      const key = `${r.cues.join('')}${r.us ? '+' : '−'}`;
      by.set(key, [...(by.get(key) ?? []), r.suppressionRatio]);
    }
    return [...by].map(([label, values]): LineSeries => ({ label, color: '', values }));
  });
  const order = perAnimal.reduce((a, b) => (b.length > a.length ? b : a), []);
  const sorted = [...order].sort((a, b) => a.label.localeCompare(b.label));
  return averageSeries(sorted, perAnimal).map((s, i) => ({ ...s, color: TYPE_COLORS[i % TYPE_COLORS.length] as string }));
}

/** Average of the same plot of every animal; `base` (the animal in the box) gives colours and labels. */
export function averagePlot(base: Plot, all: readonly Plot[]): Plot {
  switch (base.kind) {
    case 'lines': {
      const size = (p: Of<'lines'>) => p.opts.phases?.length ?? p.opts.xTicks?.length ?? 0;
      const longest = (all as Of<'lines'>[]).reduce((a, b) => (size(b) > size(a) ? b : a), base);
      // With named points (delays, durations) only animals that have met the same ones can be averaged.
      const ticks = (p: Of<'lines'>) => (p.opts.xTicks ?? []).join('|');
      const each = (all as Of<'lines'>[]).filter((p) => ticks(p) === ticks(longest));
      const { onDraw } = base.opts;
      return { ...base, series: averageSeries(base.series, each.map((p) => p.series)), opts: { ...longest.opts, ...(onDraw ? { onDraw } : {}) } };
    }
    case 'strength': {
      const animals = (all as Of<'strength'>[]).map((p) => p.records);
      const m = averageRecords(animals, base.series.map((s) => s.cue));
      return { ...base, records: m.records, spread: m.strengths, animals };
    }
    case 'suppression': {
      const records = (all as Of<'suppression'>[]).map((p) => p.records);
      if (!sameTrials(records)) {
        return { kind: 'lines', target: base.target, series: ratiosByType(records), xLabel: 'Ensayos de cada tipo', yMaxMin: 0.6, yFormat: (v) => v.toFixed(2), opts: { names: true } };
      }
      const m = averageRecords(records, []);
      return { ...base, records: m.records, spread: m.ratios, animals: records };
    }
    case 'rate': {
      const each = (all as Of<'rate'>[]).map((p) => p.minutes);
      const longest = each.reduce((a, b) => (b.length > a.length ? b : a), []);
      const { values, sem } = meanLine(each.map((ms) => ms.map((m) => m.presses)));
      const minutes = values.map((v, i): RateMinute => ({ ...(longest[i] as RateMinute), presses: v ?? 0, sem: sem[i] ?? 0 }));
      return { ...base, minutes };
    }
    case 'distribution': {
      const each = all as Of<'distribution'>[];
      return { ...base, current: base.current.map((_, i) => summarize(each.map((p) => p.current[i]))?.mean ?? 0), criterion: null };
    }
    case 'scatter': {
      const points = matched(base.points, (all as Of<'scatter'>[]).map((p) => p.points)).flatMap(({ model, each }): ScatterPoint[] => {
        const animals = each.flatMap((p) => (p ? [{ x: p.x, y: p.y }] : []));
        if (!enough(animals.length, all.length)) return [];
        return [{ ...model, x: summarize(animals.map((p) => p.x))!.mean, y: summarize(animals.map((p) => p.y))!.mean, animals }];
      });
      return { ...base, points };
    }
    case 'bars': {
      const rows = matched(base.rows, (all as Of<'bars'>[]).map((p) => p.rows)).flatMap(({ model, each }): BarRow[] => {
        if (!enough(each.filter(Boolean).length, all.length)) return [];
        const animals = each.flatMap((r) => (r && r.value !== null ? [r.value] : []));
        const s = summarize(animals);
        return [{ ...model, value: s ? s.mean : null, sem: s?.sem ?? 0, animals }];
      });
      // The largest scale any animal needs: no mark is cut, and boxes that share a scale keep sharing it.
      const top = Math.max(...(all as Of<'bars'>[]).map((p) => p.opts.max(p.rows)));
      return { ...base, rows, opts: { ...base.opts, max: () => top } };
    }
    case 'single':
      return base;
  }
}

/** Average plots of a group from the plots recorded for each animal. */
export function averagePlots(perAnimal: readonly (readonly Plot[])[], shown: number): Plot[] {
  const byTarget = perAnimal.map((plots) => new Map(plots.map((p) => [p.target, p])));
  const targets = new Map((perAnimal[shown] ?? []).map((p) => [p.target, p]));
  // Something this animal has no data for yet, but others do.
  for (const m of byTarget) for (const [t, p] of m) if (!targets.has(t)) targets.set(t, p);
  return [...targets].flatMap(([t, base]) => {
    const all = byTarget.flatMap((m) => {
      const p = m.get(t);
      return p ? [p] : [];
    });
    if (base.kind !== 'single' && !enough(all.length, perAnimal.length)) return [];
    return [averagePlot(base, all)];
  });
}

export function drawPlot(p: Plot): void {
  const canvas = p.target as HTMLCanvasElement;
  switch (p.kind) {
    case 'lines':
      return drawLines(canvas, p.series, p.xLabel, p.yMaxMin, p.yFormat, p.opts);
    case 'strength':
      return drawStrengthChart(canvas, p.records, p.series, p.spread, p.animals);
    case 'suppression':
      return drawSuppressionChart(canvas, p.records, p.color, p.series, p.spread, p.animals);
    case 'rate':
      return drawRateChart(canvas, p.minutes, p.totalMinutes, p.colors);
    case 'distribution':
      return drawDistributionChart(canvas, p.current, p.initial, p.labels, p.color, p.criterion);
    case 'scatter':
      return drawScatter(canvas, p.points, p.curve, p.xLabel, p.yLabel, p.opts);
    case 'bars':
      return drawBars(p.target, p.rows, p.opts);
    case 'single':
      return p.draw();
  }
}
