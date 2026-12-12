import { describe, expect, it } from 'vitest';
import {
  CER_BASELINE,
  fearFromStrength,
  findTemplate,
  PavlovianSession,
  RatBehavior,
  Rng,
  suppressionRatio,
  TICK_MS,
  validateAnyProtocol, validateProtocol,
  type PavlovianProtocol,
  type TrialRecord,
} from '../src/engine';

function run(protocol: PavlovianProtocol, seed: number): PavlovianSession {
  const s = new PavlovianSession(protocol, seed);
  while (!s.done) s.step();
  return s;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const ratios = (log: readonly TrialRecord[]) => log.map((r) => r.suppressionRatio ?? 0.5);

const cer = findTemplate('supresion-condicionada')!;
const paired = (cer.groups[0]!.protocol as PavlovianProtocol);
const control = (cer.groups[1]!.protocol as PavlovianProtocol);

describe('suppression ratio', () => {
  it('follows CS / (pre-CS + CS) (Bouton, 2016, p. 87)', () => {
    expect(suppressionRatio(10, 10)).toBe(0.5);
    expect(suppressionRatio(10, 0)).toBe(0);
    expect(suppressionRatio(10, 5)).toBeCloseTo(1 / 3);
    expect(suppressionRatio(0, 0)).toBeNull();
  });

  it('fear is ΣV scaled by the gain and clamped to [0, 1]', () => {
    expect(fearFromStrength(0.4, 1)).toBeCloseTo(0.4);
    expect(fearFromStrength(0.4, 2)).toBeCloseTo(0.8);
    expect(fearFromStrength(1.6, 1)).toBe(1);
    expect(fearFromStrength(-0.5, 1)).toBe(0);
  });
});

describe('RatBehavior', () => {
  it('presses at about the configured rate when not afraid', () => {
    const rat = new RatBehavior({ ...CER_BASELINE, viMeanS: 1e9 }, new Rng(7));
    const ticks = (60 * 60 * 1000) / TICK_MS; // one simulated hour
    for (let t = 1; t <= ticks; t++) rat.step(t, { fear: 0, shock: false });
    const perMin = rat.pressTicks.length / 60;
    expect(perMin).toBeGreaterThan(CER_BASELINE.pressRatePerMin * 0.9);
    expect(perMin).toBeLessThan(CER_BASELINE.pressRatePerMin * 1.1);
  });

  it('VI schedule delivers about one pellet per mean interval plus eating time', () => {
    const rat = new RatBehavior(CER_BASELINE, new Rng(3));
    const ticks = (2 * 60 * 60 * 1000) / TICK_MS;
    for (let t = 1; t <= ticks; t++) rat.step(t, { fear: 0, shock: false });
    // 7200 s / (60 s VI + 3 s eating + a few seconds until the next press) ≈ 110.
    expect(rat.pellets).toBeGreaterThan(90);
    expect(rat.pellets).toBeLessThan(125);
  });

  it('complete fear stops pressing; the shock stops pressing and shows a startle', () => {
    const rat = new RatBehavior(CER_BASELINE, new Rng(1));
    for (let t = 1; t <= 2000; t++) rat.step(t, { fear: 1, shock: false });
    expect(rat.pressTicks.length).toBe(0);
    expect(rat.activity(2000)).toBe('freeze');
    rat.step(2001, { fear: 0, shock: true });
    expect(rat.activity(2001)).toBe('shock');
  });

  it('a protocol without baseline never presses but still freezes', () => {
    const { baseline: _omit, ...noBaseline } = paired;
    const s = run(noBaseline, 5);
    expect(s.pressTicks.length).toBe(0);
    const log = s.trialLog;
    expect(log[0]!.suppressionRatio).toBeUndefined();
    expect(log[11]!.csFreezingPct!).toBeGreaterThan(70);
  });
});

describe('conditioned suppression template (Bouton, 2016, pp. 86-87, fig. 3.6)', () => {
  it('is valid and has a baseline', () => {
    for (const g of cer.groups) {
      validateAnyProtocol(g.protocol);
      expect((g.protocol as PavlovianProtocol).baseline).toBeDefined();
    }
  });

  it('paired group: ratio starts near 0.5, drops near 0 within 12 trials and recovers in extinction', () => {
    const blocks = { first: [] as number[], late: [] as number[], extEnd: [] as number[] };
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = ratios(run(paired, seed).trialLog);
      blocks.first.push(r[0]!);
      blocks.late.push(mean(r.slice(8, 12)));
      blocks.extEnd.push(mean(r.slice(20, 24)));
    }
    expect(mean(blocks.first)).toBeGreaterThan(0.4);
    expect(mean(blocks.late)).toBeLessThan(0.15);
    expect(mean(blocks.extEnd)).toBeGreaterThan(0.35);
  });

  it('control group (tone without shock) stays near 0.5', () => {
    const all: number[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) all.push(...ratios(run(control, seed).trialLog));
    expect(mean(all)).toBeGreaterThan(0.42);
    expect(mean(all)).toBeLessThan(0.58);
  });

  it('pre-CS and CS counts are recorded on every CS trial', () => {
    for (const r of run(paired, 9).trialLog) {
      expect(Number.isInteger(r.preCsPresses)).toBe(true);
      expect(Number.isInteger(r.csPresses)).toBe(true);
    }
  });

  it('behaviour is reproducible and does not change the associative learning', () => {
    const a = run(paired, 42);
    const b = run(paired, 42);
    expect(a.trialLog).toEqual(b.trialLog);
    expect(a.pressTicks).toEqual(b.pressTicks);
    const { baseline: _omit, ...noBaseline } = paired;
    const c = run(noBaseline, 42);
    expect(c.trialLog.map((r) => r.strengths)).toEqual(a.trialLog.map((r) => r.strengths));
  });

  it('snapshots report the rat activity', () => {
    const s = new PavlovianSession(paired, 1);
    const seen = new Set<string>();
    while (!s.done) {
      s.step();
      seen.add(s.snapshot().rat.activity);
    }
    for (const a of ['explore', 'press', 'eat', 'freeze', 'shock']) expect(seen.has(a)).toBe(true);
  });

  it('rejects invalid baseline parameters', () => {
    expect(() => validateProtocol({ ...paired, baseline: { ...CER_BASELINE, viMeanS: 0 } })).toThrow(/IV/);
    expect(() => validateProtocol({ ...paired, baseline: { ...CER_BASELINE, pressRatePerMin: -1 } })).toThrow();
  });
});
