import { describe, expect, it } from "vitest";
import {
  findTemplate,
  PavlovianSession,
  validateProtocol,
  type PavlovianProtocol,
  type TrialRecord,
} from "../src/engine";

function keyTrials(id: string, group: number, seed = 1): TrialRecord[] {
  const s = new PavlovianSession(
    findTemplate(id)!.groups[group]!.protocol as PavlovianProtocol,
    seed,
  );
  while (!s.done) s.step();
  return s.trialLog.filter((r) => r.cues.length > 0);
}

const pecksPerS = (rs: TrialRecord[]) =>
  rs.reduce((a, r) => a + (r.csPecks ?? 0), 0) / rs.length / 8;
const near = (rs: TrialRecord[], pre = false) =>
  rs.reduce(
    (a, r) => a + ((pre ? r.preCsNearKeyPct : r.csNearKeyPct) ?? 0),
    0,
  ) / rs.length;

describe("pigeons: autoshaping and sign tracking (Bouton, 2016, figs. 2.13 and 3.7)", () => {
  it("autoshaping: almost no pecking in the first 20 trials, close to 1 peck/s at the end", () => {
    const rs = keyTrials("automoldeamiento", 0);
    expect(pecksPerS(rs.slice(0, 20))).toBeLessThan(0.1);
    expect(pecksPerS(rs.slice(-60))).toBeGreaterThan(0.7);
    expect(pecksPerS(rs.slice(-60))).toBeLessThan(1.2);
  });

  it("a random relation between key and grain produces no pecking", () => {
    expect(pecksPerS(keyTrials("automoldeamiento", 1).slice(-60))).toBeLessThan(
      0.05,
    );
  });

  it("positive key: approach; negative key: withdrawal; random: little change", () => {
    const [pos, neg, rnd] = [0, 1, 2].map((g) =>
      keyTrials("seguimiento-senales", g).slice(-40),
    );
    expect(near(pos!)).toBeGreaterThan(near(pos!, true) + 30);
    expect(near(neg!)).toBeLessThan(near(neg!, true) - 10);
    expect(Math.abs(near(rnd!) - near(rnd!, true))).toBeLessThan(
      near(pos!) - near(pos!, true),
    );
    expect(pecksPerS(neg!)).toBe(0);
  });

  it("is deterministic with a seed and validates its parameters", () => {
    expect(keyTrials("seguimiento-senales", 0, 5)).toEqual(
      keyTrials("seguimiento-senales", 0, 5),
    );
    const p = findTemplate("automoldeamiento")!.groups[0]!
      .protocol as PavlovianProtocol;
    expect(() =>
      validateProtocol({
        ...p,
        signTracking: { ...p.signTracking!, peckThreshold: 1 },
      }),
    ).toThrow();
  });
});
