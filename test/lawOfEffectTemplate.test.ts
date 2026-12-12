import { describe, expect, it } from 'vitest';
import { findTemplate, OperantSession, type OperantProtocol } from '../src/engine';

describe('law of effect template (Bouton, 2016, pp. 51-52, fig. 2.6)', () => {
  it('a naive rat starts near the operant level and presses much faster by the end', () => {
    const p = findTemplate('ley-del-efecto')!.groups[0]!.protocol as OperantProtocol;
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = new OperantSession(p, seed);
      while (!s.done) s.step();
      const m = s.minuteLog.map((r) => r.presses);
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      // Acquisition on CRF takes a few minutes; eating time caps the rate near 15/min.
      expect(m[0]! + m[1]!).toBeLessThan(0.6 * 2 * mean(m.slice(-10)));
      expect(s.minuteLog[0]!.strength).toBeLessThan(0.3);
      expect(s.minuteLog.at(-1)!.strength).toBeGreaterThan(s.minuteLog[0]!.strength);
    }
  });
});
