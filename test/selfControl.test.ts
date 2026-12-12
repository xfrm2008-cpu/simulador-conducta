import { describe, expect, it } from 'vitest';
import {
  DelayChoiceSession,
  delayChoiceTrialsTable,
  discountedValue,
  findTemplate,
  toCsv,
  validateDelayChoiceProtocol,
  type DelayChoiceProtocol,
  type DelayChoiceTrial,
} from '../src/engine';

function run(p: DelayChoiceProtocol, seed = 3): readonly DelayChoiceTrial[] {
  const s = new DelayChoiceSession(p, seed);
  while (!s.done) s.step();
  return s.trialLog;
}

const largeShare = (t: readonly DelayChoiceTrial[], phase: number) => {
  const free = t.filter((x) => x.phaseIndex === phase && !x.forced);
  return free.filter((x) => x.choice === 1).length / free.length;
};

const groups = () => findTemplate('autocontrol')!.groups.map((g) => g.protocol as DelayChoiceProtocol);

describe('impulsiveness and self-control (chapter 7, pp. 266-271)', () => {
  it('discounts value hyperbolically with delay', () => {
    expect(discountedValue({ magnitude: 3, delayS: 0 }, 1)).toBe(3);
    expect(discountedValue({ magnitude: 3, delayS: 2 }, 1)).toBeCloseTo(1, 10);
    // Ainslie-Rachlin reversal: 2 now beats 3 in 4 s, but 3 in 28 s beats 2 in 24 s.
    expect(discountedValue({ magnitude: 2, delayS: 0 }, 1)).toBeGreaterThan(discountedValue({ magnitude: 3, delayS: 4 }, 1));
    expect(discountedValue({ magnitude: 2, delayS: 24 }, 1)).toBeLessThan(discountedValue({ magnitude: 3, delayS: 28 }, 1));
  });

  it('the rat is impulsive when the choice comes just before the rewards and shows self-control when it comes long before', () => {
    for (const seed of [1, 2, 3]) {
      const t = run(groups()[0]!, seed);
      expect(largeShare(t, 0)).toBeLessThan(0.2);
      expect(largeShare(t, 4)).toBeGreaterThan(0.5);
      expect(largeShare(t, 4)).toBeGreaterThan(largeShare(t, 1) + 0.3);
    }
  });

  it('a bigger delayed reward increases self-control', () => {
    const [base, bigger] = groups();
    const a = run(base!);
    const b = run(bigger!);
    const mean = (t: readonly DelayChoiceTrial[]) => [0, 1, 2, 3, 4, 5].reduce((s, i) => s + largeShare(t, i), 0) / 6;
    expect(mean(b)).toBeGreaterThan(mean(a) + 0.1);
  });

  it('starts each block with forced trials on alternating levers', () => {
    const t = run(groups()[0]!);
    const first = t.filter((x) => x.phaseIndex === 2).slice(0, 4);
    expect(first.every((x) => x.forced)).toBe(true);
    expect(first.map((x) => x.choice)).toEqual([0, 1, 0, 1]);
    expect(t.filter((x) => x.phaseIndex === 2 && !x.forced)).toHaveLength(30);
  });

  it('is deterministic and validates its protocol', () => {
    const p = groups()[0]!;
    expect(run(p, 9)).toEqual(run(p, 9));
    const bad: DelayChoiceProtocol = structuredClone(p);
    bad.phases[0]!.options[0].delayS = -1;
    expect(() => validateDelayChoiceProtocol(bad)).toThrow();
    const noTrials: DelayChoiceProtocol = structuredClone(p);
    noTrials.phases[0]!.trials = 0;
    expect(() => validateDelayChoiceProtocol(noTrials)).toThrow();
  });

  it('exports one CSV row per trial', () => {
    const t = run(groups()[0]!);
    const table = delayChoiceTrialsTable(t);
    expect(table.rows).toHaveLength(6 * 34);
    expect(toCsv(table)).toContain('ensayo;fase;forzado;eleccion');
  });
});
