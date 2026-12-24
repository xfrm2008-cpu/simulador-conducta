import { describe, expect, it } from 'vitest';
import { findTemplate, PavlovianSession, type PavlovianProtocol, type TrialRecord } from '../src/engine';

/** Trial log of every group of a template, with a fixed seed. */
function run(id: string, seed = 2024): Record<string, readonly TrialRecord[]> {
  const t = findTemplate(id);
  if (!t) throw new Error(`missing template ${id}`);
  const out: Record<string, readonly TrialRecord[]> = {};
  for (const g of t.groups) {
    const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
    while (!s.done) s.step();
    out[g.name] = s.trialLog;
  }
  return out;
}

const finalV = (log: readonly TrialRecord[], cue: string) => log.at(-1)!.strengths[cue] ?? 0;
const testPrediction = (log: readonly TrialRecord[], label: string) => log.find((r) => r.phaseName === 'Prueba' && r.label === label)!.prediction;

describe('more Pavlovian templates (chapters 2-4)', () => {
  it('US magnitude sets the asymptote λ', () => {
    const v = Object.values(run('magnitud-ei')).map((log) => finalV(log, 'T'));
    expect(v[0]).toBeCloseTo(0.5, 1);
    expect(v[1]).toBeCloseTo(1, 1);
    expect(v[2]).toBeCloseTo(1.5, 1);
  });

  it('CS intensity changes the speed of learning, not its limit', () => {
    const [soft, loud] = Object.values(run('intensidad-ec'));
    expect(soft![4]!.strengths.T!).toBeLessThan(loud![4]!.strengths.T! / 2);
    expect(finalV(loud!, 'T')).toBeGreaterThan(0.95);
    expect(finalV(soft!, 'T')).toBeGreaterThan(0.7);
  });

  it('a stronger US in phase 2 unblocks the added light', () => {
    const [blocking, unblocking, strong] = Object.values(run('desbloqueo'));
    expect(finalV(blocking!, 'L')).toBeLessThan(0.1);
    expect(finalV(unblocking!, 'L')).toBeGreaterThan(0.35);
    // The strong shock alone is not enough: it has to be surprising (fig. 3.16).
    expect(finalV(strong!, 'L')).toBeLessThan(0.1);
  });

  it('X is conditioned less when a more valid predictor is present', () => {
    for (const seed of [1, 2, 3]) {
      const [correlated, uncorrelated] = Object.values(run('validez-relativa', seed));
      expect(finalV(correlated!, 'X')).toBeLessThan(finalV(uncorrelated!, 'X') - 0.1);
      expect(finalV(correlated!, 'A')).toBeGreaterThan(0.5);
      expect(finalV(correlated!, 'B')).toBeLessThan(0);
    }
  });

  it('the inhibitor passes the summation test and the neutral tone does not', () => {
    const log = run('prueba-sumacion')['Grupo único']!;
    const l = testPrediction(log, 'L−');
    expect(testPrediction(log, 'LN−')).toBeLessThan(l / 2);
    expect(testPrediction(log, 'LT−')).toBeCloseTo(l, 5);
  });

  it('an inhibitor is retarded when paired with the US', () => {
    const [inhibitor, control] = Object.values(run('prueba-retardo'));
    const retard = (log: readonly TrialRecord[]) => log.filter((r) => r.phaseName.startsWith('Retardo')).map((r) => r.strengths.N!);
    const a = retard(inhibitor!);
    const b = retard(control!);
    expect(a[0]!).toBeLessThan(0);
    for (let i = 0; i < 6; i++) expect(a[i]!).toBeLessThan(b[i]!);
  });

  it('US preexposure conditions the context, which then blocks the tone', () => {
    const [pre, control] = Object.values(run('preexposicion-ei'));
    expect(finalV(pre!, 'T')).toBeLessThan(finalV(control!, 'T') / 2);
    const endPhase1 = pre!.filter((r) => r.phaseIndex === 0).at(-1)!;
    expect(Object.entries(endPhase1.strengths).find(([k]) => k !== 'T')![1]).toBeGreaterThan(0.8);
  });

  it('only the paired group conditions the tone; explicitly unpaired makes it inhibitory', () => {
    const g = run('controles-pseudocondicionamiento');
    expect(finalV(g['Emparejado']!, 'T')).toBeGreaterThan(0.6);
    expect(finalV(g['No emparejado explícito']!, 'T')).toBeLessThan(-0.2);
    expect(finalV(g['Solo EC']!, 'T')).toBeCloseTo(0, 5);
    expect(finalV(g['Solo EI']!, 'T')).toBeCloseTo(0, 5);
  });
});
