import { describe, expect, it } from 'vitest';
import { Rng } from '../src/engine';

const take = (rng: Rng, n: number) => Array.from({ length: n }, () => rng.next());

describe('Rng', () => {
  it('produces the same sequence for the same seed', () => {
    expect(take(new Rng(42), 100)).toEqual(take(new Rng(42), 100));
  });

  it('produces different sequences for different seeds', () => {
    expect(take(new Rng(1), 10)).not.toEqual(take(new Rng(2), 10));
  });

  it('can be resumed exactly from a saved state', () => {
    const a = new Rng(7);
    take(a, 50);
    const b = Rng.fromState(a.getState());
    expect(take(b, 20)).toEqual(take(a, 20));
  });

  it('keeps values in range and is roughly uniform', () => {
    const rng = new Rng(123);
    const values = take(rng, 20_000);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    const mean = values.reduce((s, x) => s + x, 0) / values.length;
    expect(mean).toBeCloseTo(0.5, 1);
    for (let i = 0; i < 1000; i++) {
      const k = rng.int(3, 5);
      expect(k === 3 || k === 4 || k === 5).toBe(true);
    }
  });

  it('draws exponential values with the requested mean', () => {
    const rng = new Rng(99);
    const n = 20_000;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += rng.exponential(30);
    expect(sum / n).toBeGreaterThan(28.5);
    expect(sum / n).toBeLessThan(31.5);
  });

  it('shuffles into a permutation, deterministically', () => {
    const base = Array.from({ length: 20 }, (_, i) => i);
    const a = new Rng(5).shuffle([...base]);
    const b = new Rng(5).shuffle([...base]);
    expect(a).toEqual(b);
    expect([...a].sort((x, y) => x - y)).toEqual(base);
    expect(a).not.toEqual(base);
  });
});
