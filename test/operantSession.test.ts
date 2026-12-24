import { describe, expect, it } from 'vitest';
import {
  type OperantSnapshot,
  DEFAULT_OPERANT_PARAMS,
  findTemplate,
  OperantSession,
  TICK_MS,
  validateOperantProtocol,
  type OperantPhaseDef,
  type OperantProtocol,
  type ScheduleDef,
} from '../src/engine';
import type { FromWorker } from '../src/worker/messages';
import { SimulationHost } from '../src/worker/simulationHost';

const TPS = 1000 / TICK_MS; // ticks per second

function proto(phases: OperantPhaseDef[], params: Partial<OperantProtocol['params']> = {}): OperantProtocol {
  return { version: 1, kind: 'operant', name: 't', params: { ...DEFAULT_OPERANT_PARAMS, ...params }, phases };
}
const single = (schedule: ScheduleDef, durationS = 1800) => proto([{ name: 'S', schedule, durationS }]);

function run(p: OperantProtocol, seed = 1): OperantSession {
  const s = new OperantSession(p, seed);
  while (!s.done) s.step();
  return s;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Presses binned by fraction of the inter-reinforcer interval (after eating). */
function withinIntervalProfile(s: OperantSession, intervalS: number, bins = 4): number[] {
  const out = new Array<number>(bins).fill(0);
  const eat = DEFAULT_OPERANT_PARAMS.eatDurationS * TPS;
  let r = 0;
  for (const t of s.pressTicks) {
    while (r + 1 < s.reinforcerTicks.length && (s.reinforcerTicks[r + 1] as number) < t) r++;
    const last = s.reinforcerTicks[r];
    if (last === undefined || last >= t) continue;
    const since = (t - last) / (intervalS * TPS);
    const b = Math.floor(since * bins);
    if (b < bins && t - last > eat) out[b]!++;
  }
  return out;
}

describe('OperantSession', () => {
  it('is deterministic for a given seed and differs across seeds', () => {
    const p = single({ type: 'VR', value: 20 }, 600);
    expect(run(p, 3).pressTicks).toEqual(run(p, 3).pressTicks);
    expect(run(p, 3).pressTicks).not.toEqual(run(p, 4).pressTicks);
  });

  it('ratio schedules sustain higher rates than interval schedules (Bouton, 2016, p. 259)', () => {
    for (const seed of [1, 2, 3]) {
      const rate = (s: ScheduleDef) => run(single(s), seed).pressTicks.length / 30;
      const ratio = Math.min(rate({ type: 'FR', value: 30 }), rate({ type: 'VR', value: 30 }));
      const interval = Math.max(rate({ type: 'FI', value: 60 }), rate({ type: 'VI', value: 60 }));
      expect(ratio).toBeGreaterThan(interval);
    }
  });

  it('FR: the post-reinforcement pause grows with the ratio (p. 258)', () => {
    const pause = (ratio: number) => {
      const s = run(single({ type: 'FR', value: ratio }));
      const eat = DEFAULT_OPERANT_PARAMS.eatDurationS * TPS;
      const gaps: number[] = [];
      for (const r of s.reinforcerTicks) {
        const next = s.pressTicks.find((t) => t > r);
        if (next !== undefined) gaps.push((next - r - eat) / TPS);
      }
      return mean(gaps);
    };
    expect(pause(60)).toBeGreaterThan(2 * pause(10));
  });

  it('FI: responding accelerates through the interval (scallop, p. 259)', () => {
    const p = withinIntervalProfile(run(single({ type: 'FI', value: 60 }, 3600)), 60);
    expect(p[3]!).toBeGreaterThan(2 * p[0]!);
  });

  it('VI: responding is steady through the interval', () => {
    const p = withinIntervalProfile(run(single({ type: 'VI', value: 60 }, 3600)), 60);
    expect(p[1]! / p[0]!).toBeGreaterThan(0.5);
    expect(p[1]! / p[0]!).toBeLessThan(2);
  });

  it('law of effect: a naive rat on CRF starts near the operant level and speeds up (pp. 51-52)', () => {
    const s = run(single({ type: 'CRF' }), 1);
    const p = proto([{ name: 'CRF', schedule: { type: 'CRF' }, durationS: 1800 }], { initialStrength: 0.03 });
    const naive = run(p, 1).minuteLog;
    expect(naive[0]!.presses).toBeLessThan(8);
    expect(mean(naive.slice(20).map((m) => m.presses))).toBeGreaterThan(10);
    expect(naive.at(-1)!.strength).toBeGreaterThan(0.8);
    expect(s.minuteLog[0]!.presses).toBeGreaterThan(naive[0]!.presses);
  });

  it('extinction: initial burst, then decline toward the operant level (pp. 64-66, fig. 2.14)', () => {
    const t = findTemplate('extincion-operante')!;
    for (const seed of [1, 2, 3, 4]) {
      const log = run(t.groups[0]!.protocol as OperantProtocol, seed).minuteLog;
      const training = log.filter((m) => m.phaseIndex === 0);
      const ext = log.filter((m) => m.phaseIndex === 1);
      const base = mean(training.slice(-5).map((m) => m.presses));
      expect(Math.max(...ext.slice(0, 4).map((m) => m.presses))).toBeGreaterThan(base);
      expect(mean(ext.slice(-5).map((m) => m.presses))).toBeLessThan(0.35 * base);
      expect(ext.at(-1)!.strength).toBeLessThan(0.3);
    }
  });

  it('VI training does not erode response strength much', () => {
    const s = run(single({ type: 'VI', value: 60 }), 2);
    expect(s.snapshot().strength).toBeGreaterThan(0.6);
  });

  it('records one row per minute and phase boundaries', () => {
    const s = run(proto([
      { name: 'A', schedule: { type: 'FR', value: 5 }, durationS: 120 },
      { name: 'B', schedule: { type: 'EXT' }, durationS: 90 },
    ]));
    expect(s.minuteLog.map((m) => m.phaseIndex)).toEqual([0, 0, 1, 1]);
    expect(s.minuteLog.reduce((a, m) => a + m.presses, 0)).toBe(s.pressTicks.length);
    expect(s.minuteLog.reduce((a, m) => a + m.reinforcers, 0)).toBe(s.reinforcerTicks.length);
  });

  it('rejects invalid protocols with Spanish messages', () => {
    expect(() => validateOperantProtocol(single({ type: 'FR', value: 0 }))).toThrow(/entero/);
    expect(() => validateOperantProtocol(single({ type: 'VI', value: -1 }))).toThrow(/intervalo/);
    expect(() => validateOperantProtocol(single({ type: 'CRF' }, 0))).toThrow(/duración/);
  });

  it('runs in the worker host and streams presses and reinforcers', () => {
    const t = findTemplate('programas-reforzamiento')!;
    const messages: FromWorker[] = [];
    const host = new SimulationHost((m) => messages.push(m));
    host.handle({ type: 'load', runs: t.groups.map((g) => ({ name: g.name, protocol: g.protocol })), seed: 1 });
    host.handle({ type: 'runToEnd' });
    const updates = messages.filter((m) => m.type === 'update');
    const presses = updates.reduce((a, m) => a + m.runs[0]!.newPresses.length, 0);
    const reinforcers = updates.reduce((a, m) => a + m.runs[0]!.newReinforcers.length, 0);
    const last = updates.at(-1)!.runs[0]!.snapshot as OperantSnapshot;
    expect(presses).toBe(last.rat.presses);
    expect(reinforcers).toBe(last.rat.pellets);
    expect(updates.reduce((a, m) => a + m.runs[0]!.newMinutes.length, 0)).toBe(30);
  });
});
