import { describe, expect, it } from 'vitest';
import { findTemplate, PavlovianSession, SOPModel, validateProtocol, type PavlovianProtocol } from '../src/engine';

function finalV(id: string, seed = 1): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of findTemplate(id)!.groups) {
    const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
    while (!s.done) s.step();
    out[g.name] = s.trialLog.at(-1)!.strengths['T']!;
  }
  return out;
}

const setup = { alpha: { T: 0.3, L: 0.3 }, betaReinforced: 0.5, betaNonreinforced: 0.5, contextAlpha: null };
const delay = { csOn: 0, csOff: 10.5, usOn: 10, usOff: 10.5, itiS: 120 };

describe("Wagner's SOP model (chapter 4, pp. 144-148)", () => {
  it('learns a negatively accelerated curve with delay pairings', () => {
    const m = new SOPModel(setup);
    const v: number[] = [];
    for (let i = 0; i < 20; i++) {
      m.trialTimed(['T'], delay, 'A');
      v.push(m.snapshot()['T']!);
    }
    expect(v[0]!).toBeGreaterThan(0);
    expect(v[4]! - v[0]!).toBeGreaterThan(v[19]! - v[15]!);
    expect(v[19]!).toBeLessThanOrEqual(1);
  });

  it('conditioning gets weaker as the trace interval grows (fig. 2.16)', () => {
    const v = finalV('intervalo-huella');
    expect(v['Huella de 10 s']!).toBeLessThan(v['Demora (sin huella)']!);
    expect(v['Huella de 30 s']!).toBeLessThan(v['Huella de 10 s']! / 2);
    expect(v['Huella de 30 s']!).toBeGreaterThanOrEqual(-0.01);
  });

  it('backward pairings make the CS an inhibitor, unless the gap is tiny or very long (p. 147)', () => {
    const v = finalV('sop-hacia-atras');
    expect(v['Tono justo después del choque']!).toBeGreaterThan(0.2);
    expect(v['Tono 10 s después']!).toBeLessThan(-0.05);
    expect(Math.abs(v['Tono 5 min después']!)).toBeLessThan(0.02);
  });

  it('delay beats trace beats backward (fig. 3.9)', () => {
    const v = finalV('arreglos-temporales');
    expect(v['Demora']!).toBeGreaterThan(v['Huella (10 s)']!);
    expect(v['Huella (10 s)']!).toBeGreaterThan(0);
    expect(v['Hacia atrás (10 s)']!).toBeLessThan(0);
  });

  it('an expected US is already in A2: a pretrained cue blocks a new one', () => {
    const blocked = new SOPModel(setup);
    for (let i = 0; i < 30; i++) blocked.trialTimed(['L'], delay, 'A');
    const control = new SOPModel(setup);
    for (let i = 0; i < 10; i++) {
      blocked.trialTimed(['L', 'T'], delay, 'A');
      control.trialTimed(['L', 'T'], delay, 'A');
    }
    expect(blocked.snapshot()['T']!).toBeLessThan(0.6 * control.snapshot()['T']!);
  });

  it('is deterministic and rejects incompatible combinations', () => {
    const p = findTemplate('intervalo-huella')!.groups[1]!.protocol as PavlovianProtocol;
    const a = new PavlovianSession(p, 4);
    const b = new PavlovianSession(p, 4);
    while (!a.done) a.step();
    while (!b.done) b.step();
    expect(b.trialLog).toEqual(a.trialLog);
    expect(() => validateProtocol({ ...p, attention: { model: 'pearce-hall', rate: 0.1 } })).toThrow();
    expect(() => validateProtocol({ ...p, context: { enabled: true, alpha: 0.1 } })).toThrow();
  });
});
