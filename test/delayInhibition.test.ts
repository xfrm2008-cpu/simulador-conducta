import { describe, expect, it } from "vitest";
import {
  CS_PARTS,
  findTemplate,
  PavlovianSession,
  validateProtocol,
  type PavlovianProtocol,
  type TrialRecord,
} from "../src/engine";

function run(group: number, seed = 1): TrialRecord[] {
  const s = new PavlovianSession(
    findTemplate("inhibicion-demora")!.groups[group]!
      .protocol as PavlovianProtocol,
    seed,
  );
  while (!s.done) s.step();
  return [...s.trialLog];
}

function partMeans(rs: TrialRecord[]): number[] {
  return Array.from({ length: CS_PARTS }, (_, k) => {
    const v = rs
      .map((r) => r.csPartRatios?.[k])
      .filter((x): x is number => typeof x === "number");
    return v.reduce((a, b) => a + b, 0) / v.length;
  });
}

describe("inhibition of delay (Bouton, 2016, fig. 8.29A)", () => {
  it("after training, suppression is weak early in the CS and strong at the end", () => {
    for (const g of [0, 3]) {
      const late = partMeans(run(g).slice(-10));
      expect(late[0]!).toBeGreaterThan(0.33);
      expect(late[4]!).toBeLessThan(0.12);
    }
  });

  it("early in training, suppression is spread over the whole CS", () => {
    const rs = run(1).slice(2, 6);
    const m = partMeans(rs);
    expect(m[0]! - m[4]!).toBeLessThan(0.25);
    expect(m[0]!).toBeLessThan(0.38);
  });

  it("curves for different CS lengths superpose in relative time (scalar property)", () => {
    const curves = [0, 1, 2, 3].map((g) =>
      partMeans([1, 2, 3].flatMap((seed) => run(g, seed).slice(-10))),
    );
    for (let k = 0; k < CS_PARTS; k++) {
      const v = curves.map((c) => c[k]!);
      expect(Math.max(...v) - Math.min(...v)).toBeLessThan(0.12);
    }
  });

  it("leaves protocols without the option unchanged and rejects bad values", () => {
    const p = findTemplate("inhibicion-demora")!.groups[0]!
      .protocol as PavlovianProtocol;
    const { delayTiming: _omit, ...plain } = p;
    const s = new PavlovianSession(plain, 1);
    while (!s.done) s.step();
    expect(s.trialLog.every((r) => r.csPartRatios === undefined)).toBe(true);
    expect(() =>
      validateProtocol({
        ...p,
        delayTiming: { startFraction: 1.2, cv: 0.3, learningRate: 0.1 },
      }),
    ).toThrow();
    expect(() =>
      validateProtocol({
        ...plain,
        baseline: undefined,
        delayTiming: p.delayTiming,
      }),
    ).toThrow();
  });
});
