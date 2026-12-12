import { describe, expect, it } from 'vitest';
import { DEMAND_PRICES, findTemplate, OperantSession, validateOperantProtocol, type OperantProtocol } from '../src/engine';

/** Pellets eaten in each price session. */
function demand(protocol: OperantProtocol, seed: number): number[] {
  const s = new OperantSession(protocol, seed);
  while (!s.done) s.step();
  return DEMAND_PRICES.map((_, i) => s.minuteLog.filter((m) => m.phaseIndex === i).reduce((a, m) => a + m.reinforcers, 0));
}

const groups = () => findTemplate('curva-demanda')!.groups.map((g) => g.protocol as OperantProtocol);

describe('demand curves (chapter 7, pp. 272-274)', () => {
  it('in a closed economy the rat stops eating near satiation when food is cheap', () => {
    const food = demand(groups()[0]!, 1);
    expect(food[0]!).toBeGreaterThan(50);
    expect(food[0]!).toBeLessThan(90);
  });

  it('consumption falls as the price rises', () => {
    for (const p of groups()) {
      const q = demand(p, 2);
      expect(q[5]!).toBeLessThan(q[3]!);
      expect(q[3]!).toBeLessThanOrEqual(q[0]!);
    }
  });

  it('demand for food when hungry is inelastic; demand for a luxury is elastic', () => {
    for (const seed of [1, 2, 3]) {
      const [food, luxury] = groups().map((p) => demand(p, seed));
      // From RF 1 to RF 30, food consumption keeps most of its level...
      expect(food![3]! / food![0]!).toBeGreaterThan(0.6);
      // ...while the luxury loses more than half.
      expect(luxury![3]! / luxury![0]!).toBeLessThan(0.5);
    }
  });

  it('validates satiation', () => {
    const bad: OperantProtocol = structuredClone(groups()[0]!);
    bad.phases[0]!.satiation = -5;
    expect(() => validateOperantProtocol(bad)).toThrow();
  });
});
