import { describe, expect, it } from 'vitest';
import { RescorlaWagner } from '../src/engine';

const repeat = (n: number, fn: () => void) => {
  for (let i = 0; i < n; i++) fn();
};

describe('Rescorla-Wagner model (Bouton, 2016, ch. 4)', () => {
  it('follows the closed-form learning curve V_n = λ(1 − (1 − αβ)^n)', () => {
    const rw = new RescorlaWagner({ alpha: { T: 0.3 }, betaReinforced: 0.5 });
    for (let n = 1; n <= 30; n++) {
      rw.trial({ cues: ['T'], lambda: 1 });
      expect(rw.strength('T')).toBeCloseTo(1 - (1 - 0.15) ** n, 12);
    }
  });

  it('gives negatively accelerated increments (Figure 4.1)', () => {
    const rw = new RescorlaWagner({ alpha: { T: 0.3 } });
    const deltas = Array.from({ length: 10 }, () => rw.trial({ cues: ['T'], lambda: 1 }).deltas.T ?? 0);
    for (let i = 1; i < deltas.length; i++) expect(deltas[i]).toBeLessThan(deltas[i - 1] as number);
  });

  it('sets the asymptote with λ and the rate with α (Figure 4.2)', () => {
    const small = new RescorlaWagner({ alpha: { T: 0.3 } });
    const big = new RescorlaWagner({ alpha: { T: 0.3 } });
    const salient = new RescorlaWagner({ alpha: { T: 0.8 } });
    repeat(200, () => {
      small.trial({ cues: ['T'], lambda: 0.5 });
      big.trial({ cues: ['T'], lambda: 1 });
    });
    expect(small.strength('T')).toBeCloseTo(0.5, 6);
    expect(big.strength('T')).toBeCloseTo(1, 6);
    const dull = new RescorlaWagner({ alpha: { T: 0.3 } });
    repeat(3, () => {
      dull.trial({ cues: ['T'], lambda: 1 });
      salient.trial({ cues: ['T'], lambda: 1 });
    });
    expect(salient.strength('T')).toBeGreaterThan(dull.strength('T'));
  });

  it('extinguishes toward 0 when λ = 0 (Figure 4.3)', () => {
    const rw = new RescorlaWagner();
    repeat(50, () => rw.trial({ cues: ['T'], lambda: 1 }));
    repeat(100, () => rw.trial({ cues: ['T'], lambda: 0 }));
    expect(rw.strength('T')).toBeCloseTo(0, 4);
  });

  it('uses β for reinforced vs. non-reinforced trials separately', () => {
    const rw = new RescorlaWagner({ alpha: { T: 1 }, betaReinforced: 0.5, betaNonreinforced: 0.1 });
    rw.trial({ cues: ['T'], lambda: 1 });
    expect(rw.strength('T')).toBeCloseTo(0.5);
    rw.trial({ cues: ['T'], lambda: 0 });
    expect(rw.strength('T')).toBeCloseTo(0.45);
  });

  it('predicts blocking: a pretrained cue blocks learning to an added cue', () => {
    const blocked = new RescorlaWagner();
    repeat(60, () => blocked.trial({ cues: ['N'], lambda: 1 }));
    repeat(8, () => blocked.trial({ cues: ['L', 'N'], lambda: 1 }));
    const control = new RescorlaWagner();
    repeat(8, () => control.trial({ cues: ['L', 'N'], lambda: 1 }));
    expect(blocked.strength('L')).toBeLessThan(0.01);
    expect(control.strength('L')).toBeGreaterThan(0.3);
  });

  it('computes all deltas from the same ΣV (simultaneous update)', () => {
    const rw = new RescorlaWagner({ alpha: { A: 0.5, B: 0.5 }, betaReinforced: 1 });
    const { deltas } = rw.trial({ cues: ['A', 'B'], lambda: 1 });
    expect(deltas.A).toBeCloseTo(0.5);
    expect(deltas.B).toBeCloseTo(0.5);
  });

  it('predicts overshadowing: the more salient cue takes more of λ', () => {
    const rw = new RescorlaWagner({ alpha: { L: 0.2, N: 0.5 } });
    repeat(100, () => rw.trial({ cues: ['L', 'N'], lambda: 1 }));
    expect(rw.strength('N')).toBeGreaterThan(rw.strength('L'));
    expect(rw.predict(['L', 'N'])).toBeCloseTo(1, 4);
    expect(rw.strength('L')).toBeCloseTo(0.2 / 0.7, 4);
  });

  it('produces conditioned inhibition with L+ / LN− training (Figure 4.4)', () => {
    const rw = new RescorlaWagner();
    repeat(30, () => rw.trial({ cues: ['L'], lambda: 1 }));
    repeat(200, () => {
      rw.trial({ cues: ['L'], lambda: 1 });
      rw.trial({ cues: ['L', 'N'], lambda: 0 });
    });
    expect(rw.strength('N')).toBeLessThan(-0.9);
    expect(rw.predict(['L', 'N'])).toBeCloseTo(0, 1);
  });

  it('predicts overexpectation: reinforced compound of two excitors loses strength (Figure 4.5)', () => {
    const rw = new RescorlaWagner();
    repeat(100, () => {
      rw.trial({ cues: ['L'], lambda: 1 });
      rw.trial({ cues: ['N'], lambda: 1 });
    });
    const before = rw.strength('L');
    repeat(50, () => rw.trial({ cues: ['L', 'N'], lambda: 1 }));
    expect(before).toBeCloseTo(1, 3);
    expect(rw.strength('L')).toBeCloseTo(0.5, 2);
    expect(rw.strength('N')).toBeCloseTo(0.5, 2);
  });

  it('predicts that non-reinforcing an inhibitor alone does not extinguish it (p. 128 problem)', () => {
    const rw = new RescorlaWagner();
    rw.setStrength('X', -0.5);
    repeat(50, () => rw.trial({ cues: ['X'], lambda: 0 }));
    // RW says inhibition is lost (V moves toward 0); real data say it is not.
    // This documents a known failure of the model, not a desired property.
    expect(rw.strength('X')).toBeGreaterThan(-0.01);
  });

  it('ignores duplicated cues and rejects invalid parameters', () => {
    const rw = new RescorlaWagner({ alpha: { T: 1 }, betaReinforced: 1 });
    rw.trial({ cues: ['T', 'T'], lambda: 1 });
    expect(rw.strength('T')).toBe(1);
    expect(() => new RescorlaWagner({ defaultAlpha: 1.5 })).toThrow();
    expect(() => new RescorlaWagner({ betaReinforced: -0.1 })).toThrow();
    expect(() => rw.trial({ cues: ['T'], lambda: -1 })).toThrow();
  });
});
