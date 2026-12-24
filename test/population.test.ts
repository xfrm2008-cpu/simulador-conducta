import { describe, expect, it } from 'vitest';
import { findTemplate, GROUP_SIZE, individualize, individualTraits, mergeGroupTables, subjectProtocol, subjectSeed, summarize, TEMPLATES, TRAIT_CV, TYPICAL, validateAnyProtocol, type EconomyDay, type TrialRecord } from '../src/engine';
import { averagePlot, meanLine } from '../src/ui/crowd';
import { record, recorded, type Plot } from '../src/ui/plots';
import type { FromWorker, RunUpdate } from '../src/worker/messages';
import { createSession, groupSeed, SimulationHost } from '../src/worker/simulationHost';

type Update = Extract<FromWorker, { type: 'update' }>;
const runsOf = (id: string) => findTemplate(id)!.groups.map((g) => ({ name: g.name, protocol: g.protocol }));
const updates = (msgs: FromWorker[]) => msgs.filter((m): m is Update => m.type === 'update');

/** Runs the queued group work, as the worker's timer does. */
function settle(host: SimulationHost, msgs: FromWorker[]) {
  for (let i = 0; i < 5000 && msgs.at(-1)?.type === 'busy'; i++) host.tick(33);
}

/** Everything received from each animal: [group][animal]. */
function byAnimal(msgs: FromWorker[], groups: number, subjects: number): RunUpdate['newTrials'][][] {
  const out = Array.from({ length: groups }, () => Array.from({ length: subjects }, () => [] as RunUpdate['newTrials']));
  for (const m of updates(msgs)) {
    m.runs.forEach((r, g) => out[g]![m.watched[g]!]!.push(...r.newTrials));
    for (const o of m.others) out[o.run]![o.subject]!.push(...o.update.newTrials);
  }
  return out;
}

describe('individual differences', () => {
  it('traits have mean 1, the documented spread and are reproducible', () => {
    const all = Array.from({ length: 4000 }, (_, i) => individualTraits(subjectSeed(1, i)));
    for (const key of ['learning', 'activity'] as const) {
      const s = summarize(all.map((t) => t[key]))!;
      expect(s.mean).toBeCloseTo(1, 1);
      expect(s.sem * Math.sqrt(s.n)).toBeCloseTo(TRAIT_CV, 1);
    }
    expect(individualTraits(7)).toEqual(individualTraits(7));
  });

  it('every template stays valid for every animal, and a typical animal is the protocol itself', () => {
    for (const t of TEMPLATES)
      for (const g of t.groups) {
        const before = JSON.stringify(g.protocol);
        for (const [learning, activity] of [[0.65, 1.45], [1.45, 0.65]] as const) validateAnyProtocol(individualize(g.protocol, { learning, activity }));
        const same = individualize(g.protocol, TYPICAL) as unknown as Record<string, unknown>;
        expect(Object.keys(same)).toEqual(Object.keys(g.protocol));
        expect(JSON.stringify(g.protocol)).toBe(before);
      }
  });

  it.each(['adquisicion-extincion', 'sustitutos-complementos'])('%s: varying the animals leaves the group mean in place', (id) => {
    const p = findTemplate(id)?.groups[0]?.protocol ?? TEMPLATES[0]!.groups[0]!.protocol;
    const run = (vary: boolean) =>
      Array.from({ length: GROUP_SIZE }, (_, k) => {
        const seed = subjectSeed(groupSeed(1, 0), k + 1);
        const s = createSession(vary ? subjectProtocol(p, k + 1, seed) : p, seed);
        while (!s.done) s.step();
        const xs = (s.drainEvents() as { type: string; record?: Partial<TrialRecord & EconomyDay> }[]).flatMap((e) => (e.record ? [e.record.units?.[0] ?? e.record.prediction ?? 0] : []));
        return xs.reduce((a, b) => a + b, 0) / xs.length;
      });
    const varied = summarize(run(true))!;
    expect(varied.sem).toBeGreaterThan(0);
    expect(Math.abs(varied.mean / summarize(run(false))!.mean - 1)).toBeLessThan(0.06);
  });
});

describe('groups in the worker', () => {
  const runs = runsOf('bloqueo-supresion');
  const load = (msgs: FromWorker[], subjects: number) => {
    const host = new SimulationHost((m) => msgs.push(m));
    host.handle({ type: 'load', runs, seed: 5, subjects });
    return host;
  };

  it('animal 1 is the single-subject animal and the others differ', () => {
    const one: FromWorker[] = [];
    load(one, 1).handle({ type: 'runToEnd' });
    const many: FromWorker[] = [];
    const host = load(many, 4);
    host.handle({ type: 'runToEnd' });
    settle(host, many);
    const a = byAnimal(one, runs.length, 1);
    const b = byAnimal(many, runs.length, 4);
    runs.forEach((_, g) => {
      expect(b[g]![0]).toEqual(a[g]![0]);
      expect(new Set(b[g]!.map((x) => JSON.stringify(x))).size).toBe(4);
    });
    expect(updates(many).at(-1)!.done).toBe(true);
  });

  it('playing, changing the animal in the box and resuming give the same data as running to the end', () => {
    const ref: FromWorker[] = [];
    const a = load(ref, 3);
    a.handle({ type: 'runToEnd' });
    settle(a, ref);

    const played: FromWorker[] = [];
    const b = load(played, 3);
    b.handle({ type: 'play', speed: 100 });
    for (let i = 0; i < 30; i++) b.tick(100);
    b.handle({ type: 'watch', run: 1, subject: 2 });
    b.handle({ type: 'pause' });
    const saved = updates(played).at(-1)!.progress;
    expect(saved.steps).toHaveLength(runs.length * 3);
    b.handle({ type: 'play', speed: 100 });
    for (let i = 0; i < 10_000 && b.playing; i++) b.tick(200);
    expect(byAnimal(played, runs.length, 3)).toEqual(byAnimal(ref, runs.length, 3));

    const resumed: FromWorker[] = [];
    const c = new SimulationHost((m) => resumed.push(m));
    c.handle({ type: 'load', runs, seed: 5, subjects: 3, resume: saved });
    settle(c, resumed);
    expect(updates(resumed).at(-1)!.progress.steps).toEqual(saved.steps);
    c.handle({ type: 'runToEnd' });
    settle(c, resumed);
    expect(byAnimal(resumed, runs.length, 3)).toEqual(byAnimal(ref, runs.length, 3));
  });

  it('hand shaping: the student trains animal 1 and the automatic trainer the rest', () => {
    const p = runsOf('moldeamiento')[0]!.protocol as { trainer: string };
    expect(subjectProtocol(p as never, 0, 1)).toBe(p);
    expect((subjectProtocol(p as never, 1, 1) as { trainer: string }).trainer).toBe('auto');
  });
});

describe('averages of a group', () => {
  const target = {} as HTMLElement;
  const lines = (...series: [string, (number | null)[]][]): Plot => ({ kind: 'lines', target, series: series.map(([label, values]) => ({ label, color: label, values })), xLabel: '', yMaxMin: 1, yFormat: String, opts: {} });

  it('mean and standard error, leaving out missing values', () => {
    expect(summarize([1, 2, 3, null])).toEqual({ mean: 2, sem: Math.sqrt(1 / 3), n: 3 });
    expect(summarize([null, undefined, Number.NaN])).toBeNull();
    // The last point has data from one animal of three: not shown yet.
    expect(meanLine([[1, 4], [3, null, 9], [2, 6]]).values).toEqual([2, 5]);
  });

  it('pairs lines by name, not by position', () => {
    const avg = averagePlot(lines(['A', [0]], ['B', [10]]), [lines(['A', [0]], ['B', [10]]), lines(['B', [20]], ['A', [2]])]);
    if (avg.kind !== 'lines') throw new Error('lines expected');
    expect(avg.series.map((s) => [s.label, s.values[0]])).toEqual([['A', 1], ['B', 15]]);
  });

  it('suppression ratios in random order are averaged by type of trial', () => {
    const trial = (cue: string, ratio: number) => ({ label: `${cue}+`, cues: [cue], us: true, suppressionRatio: ratio, strengths: {}, phaseIndex: 0 }) as unknown as TrialRecord;
    const plot = (...records: TrialRecord[]): Plot => ({ kind: 'suppression', target, records, color: '', series: [] });
    const all = [plot(trial('L', 0.4), trial('T', 0)), plot(trial('T', 0.2), trial('L', 0.2))];
    const avg = averagePlot(all[0]!, all);
    if (avg.kind !== 'lines') throw new Error('lines expected');
    expect(avg.series.map((s) => [s.label, Number(s.values[0]!.toFixed(3))])).toEqual([['L+', 0.3], ['T+', 0.1]]);
  });

  it('records plots only while asked to', () => {
    const p = lines(['A', [1]]);
    expect(recorded(p)).toBe(false);
    expect(record(() => void recorded(p))).toEqual([p]);
  });

  it('the CSV tells the animals apart', () => {
    const table = { columns: ['x'], rows: [{ x: 1 }] };
    expect(mergeGroupTables([{ name: 'G', animal: 1, table }, { name: 'G', animal: 2, table }])).toEqual({ columns: ['grupo', 'animal', 'x'], rows: [{ grupo: 'G', animal: 1, x: 1 }, { grupo: 'G', animal: 2, x: 1 }] });
  });
});
