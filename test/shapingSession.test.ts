import { describe, expect, it } from 'vitest';
import {
  type ShapingSnapshot,
  DEFAULT_SHAPING_PARAMS,
  secondsToTicks,
  findTemplate,
  OperantSession,
  ShapingSession,
  validateShapingProtocol,
  type OperantProtocol,
  type ShapingProtocol,
} from '../src/engine';
import type { FromWorker } from '../src/worker/messages';
import { SimulationHost } from '../src/worker/simulationHost';

const proto = (trainer: ShapingProtocol['trainer'], durationS = 1200): ShapingProtocol => ({
  version: 1,
  kind: 'shaping',
  name: 't',
  durationS,
  trainer,
  params: DEFAULT_SHAPING_PARAMS,
});

function run(p: ShapingProtocol, seed: number): ShapingSession {
  const s = new ShapingSession(p, seed);
  while (!s.done) s.step();
  return s;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => sum(xs) / xs.length;

describe('shaping by successive approximations (Bouton, 2016, pp. 52-54)', () => {
  it('the automatic trainer shapes lever pressing; without reinforcement there is almost none', () => {
    for (const seed of [1, 2, 3, 4]) {
      const shaped = run(proto('auto'), seed);
      const control = run(proto('none'), seed);
      expect(shaped.pressTicks.length).toBeGreaterThan(100);
      expect(control.pressTicks.length).toBeLessThan(15);
      expect(shaped.snapshot().criterion).toBe(5);
      expect(shaped.autoCrf).toBe(true);
    }
  });

  it('reinforcement shifts the distribution of behaviour toward the lever (fig. 2.7)', () => {
    const s = run(proto('auto'), 7);
    const first = s.minuteLog[0]!.bouts;
    const last = s.minuteLog.at(-1)!.bouts;
    const meanClass = (b: number[]) => sum(b.map((n, i) => n * i)) / sum(b);
    expect(meanClass(last)).toBeGreaterThan(meanClass(first) + 2);
  });

  it('a pellet strengthens the behaviour being performed and its neighbours (induction)', () => {
    const s = new ShapingSession(proto('manual', 600), 3);
    // Wait until the rat has been near the lever (class 1) for longer than the
    // grace period in which a pellet still counts for the previous bout.
    const settled = secondsToTicks(DEFAULT_SHAPING_PARAMS.graceS) + 1;
    let inClass = 0;
    let guard = 0;
    while (inClass < settled && guard++ < 100000) {
      s.step();
      inClass = s.snapshot().behavior === 'near' ? inClass + 1 : 0;
    }
    const before = s.distribution();
    s.deliverPellet();
    s.step();
    const after = s.distribution();
    expect(after[1]!).toBeGreaterThan(before[1]!);
    // The neighbour gains on the unrelated behaviour, although all shares add up to 1.
    expect(after[2]! / after[0]!).toBeGreaterThan(before[2]! / before[0]!);
    expect(after[0]!).toBeLessThan(before[0]!);
    expect(s.snapshot().rat.activity).toBe('eat');
  });

  it('reinforcing only the far-away behaviour does not produce lever pressing', () => {
    const s = new ShapingSession(proto('manual', 1200), 5);
    while (!s.done) {
      s.step();
      const snap = s.snapshot();
      if (snap.behavior === 'far' && snap.rat.activity !== 'eat') s.deliverPellet();
    }
    const auto = run(proto('auto'), 5);
    expect(s.pressTicks.length).toBeLessThan(auto.pressTicks.length / 5);
  });

  it('is deterministic for a given seed', () => {
    expect(run(proto('auto', 300), 9).pressTicks).toEqual(run(proto('auto', 300), 9).pressTicks);
  });

  it('validates its parameters', () => {
    expect(() => validateShapingProtocol({ ...proto('auto'), durationS: 0 })).toThrow(/duración/);
    expect(() =>
      validateShapingProtocol({ ...proto('auto'), params: { ...DEFAULT_SHAPING_PARAMS, initialWeights: [1, 2] } }),
    ).toThrow(/fuerzas/);
  });

  it('the worker host delivers manual pellets, even while paused', () => {
    const t = findTemplate('moldeamiento')!;
    const messages: FromWorker[] = [];
    const host = new SimulationHost((m) => messages.push(m));
    host.handle({ type: 'load', runs: t.groups.map((g) => ({ name: g.name, protocol: g.protocol })), seed: 1 });
    host.handle({ type: 'reinforce', run: 0 });
    const last = messages.filter((m) => m.type === 'update').at(-1)!;
    expect((last.runs[0]!.snapshot as ShapingSnapshot).rat.pellets).toBe(1);
    expect((last.runs[1]!.snapshot as ShapingSnapshot).rat.pellets).toBe(0);
  });
});

describe('discriminative stimulus: multiple schedule light VI / dark EXT (Bouton, 2016, pp. 252-254, fig. 7.5)', () => {
  const p = findTemplate('discriminacion-luz')!.groups[0]!.protocol as OperantProtocol;

  it('responding comes under the control of the light', () => {
    for (const seed of [1, 2, 3]) {
      const s = new OperantSession(p, seed);
      while (!s.done) s.step();
      const mult = s.minuteLog.filter((m) => m.component !== undefined);
      const on = mult.filter((m) => m.stimulus === 'L').map((m) => m.presses);
      const off = mult.filter((m) => m.stimulus === null).map((m) => m.presses);
      const early = mean(on.slice(0, 3)) / (mean(on.slice(0, 3)) + mean(off.slice(0, 3)));
      const late = mean(on.slice(-5)) / (mean(on.slice(-5)) + mean(off.slice(-5)));
      expect(early).toBeLessThan(0.65);
      expect(late).toBeGreaterThan(0.8);
    }
  });

  it('the light is on only during the VI component', () => {
    const s = new OperantSession(p, 1);
    const seen = new Set<string>();
    while (!s.done) {
      s.step();
      const snap = s.snapshot();
      seen.add(`${snap.activeCues.join('')}|${snap.schedule}`);
    }
    expect(seen).toEqual(new Set(['|IV 30 s', 'L|IV 30 s', '|Extinción']));
  });
});
