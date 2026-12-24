import { describe, expect, it } from 'vitest';
import { PavlovianSession } from '../src/engine/pavlovianSession';
import { TEMPLATES } from '../src/engine/templates';
import type { PavlovianProtocol } from '../src/engine/protocol';

function runPavlovian(p: PavlovianProtocol, seed: number) {
  const s = new PavlovianSession(p, seed);
  while (!s.done) s.step();
  return s.trialLog;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('Drug tolerance (Siegel, 1975; fig. 2.12)', () => {
  const t = TEMPLATES.find((x) => x.id === 'tolerancia-morfina')!;
  const latencies = (g: number, phase: string) => {
    const xs: number[] = [];
    for (let seed = 1; seed <= 20; seed++)
      for (const r of runPavlovian(t.groups[g]!.protocol as PavlovianProtocol, seed)) if (r.phaseName === phase) xs.push(r.pawLickLatencyS!);
    return mean(xs);
  };
  it('tolerance develops over the injections', () => {
    const first: number[] = [];
    const last: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const log = runPavlovian(t.groups[0]!.protocol as PavlovianProtocol, seed);
      first.push(log[0]!.pawLickLatencyS!);
      last.push(log[7]!.pawLickLatencyS!);
    }
    expect(mean(first)).toBeGreaterThan(22);
    expect(mean(last)).toBeLessThan(15);
  });
  it('is lost in another room and shows a compensatory response with saline', () => {
    const same = latencies(0, 'Prueba: morfina en A');
    const other = latencies(1, 'Prueba: morfina en A');
    expect(same).toBeLessThan(15);
    expect(other).toBeGreaterThan(22);
    const salineSame = latencies(0, 'Prueba: salina en A');
    const salineOther = latencies(1, 'Prueba: salina en A');
    expect(salineSame).toBeLessThan(6);
    expect(salineOther).toBeGreaterThan(7.5);
  });
});

describe('Self-generated priming of the CS (Sunsay, Stetson & Bouton, 2004; fig. 4.11)', () => {
  const t = TEMPLATES.find((x) => x.id === 'autopreparacion-ec')!;
  const overBaseline = (g: number) => {
    const xs: number[] = [];
    for (let seed = 1; seed <= 12; seed++)
      for (const r of runPavlovian(t.groups[g]!.protocol as PavlovianProtocol, seed)) if (!r.label.includes('preparación')) xs.push(r.csEntries! - r.preCsEntries!);
    return mean(xs);
  };
  it('the same prime slows conditioning; a different prime changes little', () => {
    const control = overBaseline(0);
    const other = overBaseline(1);
    const same = overBaseline(2);
    expect(same).toBeLessThan(other - 0.5);
    expect(other).toBeLessThanOrEqual(control);
    expect(control - other).toBeLessThan(other - same);
  });
});

describe('Reconsolidation (Nader, Schafe & LeDoux, 2000; fig. 5.8)', () => {
  const t = TEMPLATES.find((x) => x.id === 'reconsolidacion')!;
  const freezing = (g: number) => {
    const xs: number[] = [];
    for (let seed = 1; seed <= 20; seed++)
      for (const r of runPavlovian(t.groups[g]!.protocol as PavlovianProtocol, seed)) if (r.phaseName === 'Día 3: prueba') xs.push(r.csFreezingPct!);
    return mean(xs);
  };
  it('anisomycin after reactivation impairs the memory; without reactivation it does not', () => {
    const vehicle = freezing(0);
    const aniso = freezing(1);
    const noReact = freezing(2);
    console.log('reconsolidation', vehicle.toFixed(0), aniso.toFixed(0), noReact.toFixed(0));
    expect(vehicle).toBeGreaterThan(55);
    expect(aniso).toBeLessThan(30);
    expect(noReact).toBeGreaterThan(55);
  });
});
