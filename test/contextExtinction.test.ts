import { describe, expect, it } from 'vitest';
import {
  CONTEXT_CUE,
  DEFAULT_RETRIEVAL_PARAMS,
  findTemplate,
  PavlovianSession,
  RetrievalModel,
  RWModel,
  type PavlovianProtocol,
  type TrialRecord,
} from '../src/engine';

const setup = { alpha: { T: 0.3, N: 0.3 }, betaReinforced: 0.5, betaNonreinforced: 0.5, contextAlpha: null };

function train(m: RetrievalModel | RWModel, cues: string[], lambda: number, n: number, box = 'A') {
  for (let i = 0; i < n; i++) m.trial(cues, lambda, box);
}

function run(id: string, seed = 11): Record<string, readonly TrialRecord[]> {
  const out: Record<string, readonly TrialRecord[]> = {};
  for (const g of findTemplate(id)!.groups) {
    const s = new PavlovianSession(g.protocol as PavlovianProtocol, seed);
    while (!s.done) s.step();
    out[g.name] = s.trialLog;
  }
  return out;
}

const testValue = (log: readonly TrialRecord[]) => log.find((r) => r.phaseName === 'Prueba')!.prediction;

describe('retrieval model of extinction (Bouton)', () => {
  it('behaves like Rescorla-Wagner during acquisition and within-context extinction', () => {
    const rw = new RWModel(setup);
    const rm = new RetrievalModel(setup, DEFAULT_RETRIEVAL_PARAMS);
    for (const m of [rw, rm]) {
      train(m, ['T'], 1, 15);
      train(m, ['T'], 0, 15);
    }
    expect(rm.predict(['T'], 'A')).toBeCloseTo(rw.predict(['T'], 'A'), 2);
  });

  it('keeps the original learning after extinction', () => {
    const rm = new RetrievalModel(setup, DEFAULT_RETRIEVAL_PARAMS);
    train(rm, ['T'], 1, 20);
    const e = rm.excitation().T!;
    train(rm, ['T'], 0, 20);
    expect(rm.predict(['T'], 'A')).toBeLessThan(0.1);
    expect(rm.excitation().T).toBe(e);
  });

  it('renews responding outside the extinction box and recovers it with time', () => {
    const rm = new RetrievalModel(setup, DEFAULT_RETRIEVAL_PARAMS);
    train(rm, ['T'], 1, 20);
    train(rm, ['T'], 0, 20, 'B');
    const inB = rm.predict(['T'], 'B');
    const inA = rm.predict(['T'], 'A');
    expect(inA).toBeGreaterThan(inB + 0.3);
    rm.rest(8);
    expect(rm.predict(['T'], 'B')).toBeGreaterThan(inB + 0.3);
  });

  it('does not extinguish an inhibitor presented alone (unlike RW)', () => {
    const rm = new RetrievalModel(setup, DEFAULT_RETRIEVAL_PARAMS);
    const rw = new RWModel(setup);
    for (const m of [rm, rw]) {
      train(m, ['T'], 1, 15);
      for (let i = 0; i < 30; i++) {
        m.trial(['T'], 1, 'A');
        m.trial(['T', 'N'], 0, 'A');
      }
    }
    const before = rm.predict(['N'], 'A');
    expect(before).toBeLessThan(-0.3);
    train(rm, ['N'], 0, 20);
    train(rw, ['N'], 0, 20);
    expect(rm.predict(['N'], 'A')).toBeCloseTo(before, 5);
    expect(rw.predict(['N'], 'A')).toBeGreaterThan(-0.1);
  });

  it('never makes a box inhibitory', () => {
    const rm = new RetrievalModel({ ...setup, contextAlpha: 0.2 }, DEFAULT_RETRIEVAL_PARAMS);
    train(rm, ['T'], 1, 10);
    train(rm, ['T'], 0, 30, 'B');
    expect(rm.snapshot('B')[CONTEXT_CUE]).toBe(0);
  });
});

describe('chapter 5 templates', () => {
  it('ABA renewal (Bouton & King, 1983): Ext-B renews, less than no extinction', () => {
    const g = run('renovacion-aba');
    const extA = testValue(g['Ext-A']!);
    const extB = testValue(g['Ext-B']!);
    const ne = testValue(g['NE (sin extinción)']!);
    expect(extA).toBeLessThan(0.1);
    expect(extB).toBeGreaterThan(0.4);
    expect(extB).toBeLessThan(ne);
    // Same rate of extinction in A and B.
    const extinction = (log: readonly TrialRecord[]) => log.filter((r) => r.phaseName === 'Extinción').map((r) => r.prediction);
    expect(extinction(g['Ext-A']!)).toEqual(extinction(g['Ext-B']!));
    // The behavioural measure follows: more suppression (lower ratio) in Ext-B at test.
    const ratio = (log: readonly TrialRecord[]) => {
      const t = log.filter((r) => r.phaseName === 'Prueba');
      return t.reduce((a, r) => a + (r.suppressionRatio ?? 0.5), 0) / t.length;
    };
    expect(ratio(g['Ext-B']!)).toBeLessThan(ratio(g['Ext-A']!) - 0.1);
  });

  it('renewal also happens in AAB and ABC, strongest in ABA, not in AAA', () => {
    const g = run('renovacion-variantes');
    expect(testValue(g.AAA!)).toBeLessThan(0.1);
    for (const d of ['AAB', 'ABC']) expect(testValue(g[d]!)).toBeGreaterThan(0.25);
    expect(testValue(g.ABA!)).toBeGreaterThan(testValue(g.AAB!));
  });

  it('spontaneous recovery grows with the retention interval; RW shows none', () => {
    const v = Object.values(run('recuperacion-espontanea')).map(testValue);
    expect(v[0]!).toBeLessThan(0.1);
    expect(v[1]!).toBeGreaterThan(v[0]!);
    expect(v[2]!).toBeGreaterThan(v[1]! + 0.2);
    expect(v[3]!).toBeLessThan(0.1);
  });

  it('reinstatement needs the shocks in the test box', () => {
    const g = run('restablecimiento');
    expect(testValue(g['Choques en la caja A']!)).toBeGreaterThan(0.25);
    expect(testValue(g['Choques en la caja B']!)).toBeLessThan(0.1);
    expect(testValue(g['Sin choques']!)).toBeLessThan(0.1);
  });

  it('reacquisition is faster than learning about a new CS', () => {
    const g = run('readquisicion-rapida');
    const re = g['Readquisición del tono']!.filter((r) => r.phaseName === 'Readquisición').map((r) => r.strengths.T!);
    const fresh = g['Control: luz nueva']!.filter((r) => r.phaseName === 'Readquisición').map((r) => r.strengths.L!);
    for (let i = 0; i < 5; i++) expect(re[i]!).toBeGreaterThan(fresh[i]! + 0.1);
  });

  it('the chapter 5 fear experiments are measured with the suppression ratio', () => {
    const ratio = (log: readonly TrialRecord[]) => {
      const t = log.filter((r) => r.phaseName === 'Prueba');
      return t.reduce((a, r) => a + (r.suppressionRatio ?? 0.5), 0) / t.length;
    };
    for (const id of ['recuperacion-espontanea', 'readquisicion-rapida']) {
      for (const g of findTemplate(id)!.groups) expect((g.protocol as PavlovianProtocol).baseline, `${id}: ${g.name}`).toBeDefined();
    }
    const sr = Object.values(run('recuperacion-espontanea')).map(ratio);
    // Immediate test: little suppression; after 8 days: clearly more (lower ratio); RW: none.
    expect(sr[0]!).toBeGreaterThan(0.35);
    expect(sr[2]!).toBeLessThan(sr[0]! - 0.05);
    expect(sr[3]!).toBeGreaterThan(0.35);
  });
});
