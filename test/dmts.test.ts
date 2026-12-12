import { describe, expect, it } from "vitest";
import {
  DEFAULT_DMTS_PARAMS,
  DmtsSession,
  findTemplate,
  normalCdf,
  retention,
  validateDmtsProtocol,
  type DmtsProtocol,
  type DmtsTrial,
} from "../src/engine";

function trials(id: string, group: number, seed = 1): DmtsTrial[] {
  const s = new DmtsSession(
    findTemplate(id)!.groups[group]!.protocol as DmtsProtocol,
    seed,
  );
  const out: DmtsTrial[] = [];
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents())
      if (e.type === "dmts_trial") out.push(e.record);
  }
  return out;
}

const pct = (xs: DmtsTrial[]) =>
  (100 * xs.filter((r) => r.correct).length) / xs.length;

describe("pigeons: delayed matching-to-sample (Bouton, 2016, fig. 8.21)", () => {
  it("normal CDF and the calibrated retention curves", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(retention(DEFAULT_DMTS_PARAMS, 15, 0)).toBeGreaterThan(0.9);
    expect(retention(DEFAULT_DMTS_PARAMS, 1, 0)).toBeGreaterThan(0.75);
    expect(retention(DEFAULT_DMTS_PARAMS, 1, 6)).toBeLessThan(0.6);
  });

  it("accuracy falls with the delay and rises with pecks to the sample", () => {
    const groups = [0, 1, 2].map((g) =>
      [1, 2, 3].flatMap((seed) => trials("igualacion-demorada", g, seed)),
    );
    for (const rs of groups)
      expect(pct(rs.filter((r) => r.delayS === 0))).toBeGreaterThan(
        pct(rs.filter((r) => r.delayS === 6)) + 12,
      );
    const at0 = groups.map((rs) => pct(rs.filter((r) => r.delayS === 0)));
    expect(at0[2]!).toBeGreaterThan(at0[0]! + 6);
    for (const rs of groups)
      expect(pct(rs.filter((r) => r.delayS === 6))).toBeLessThan(70);
  });

  it("proactive interference: worse after a different sample, less so with a long ITI", () => {
    const gap = (g: number) => {
      const rs = [1, 2, 3].flatMap((seed) =>
        trials("interferencia-proactiva", g, seed),
      );
      return (
        pct(rs.filter((r) => r.sameAsPrevious === true)) -
        pct(rs.filter((r) => r.sameAsPrevious === false))
      );
    };
    const short = gap(0);
    expect(short).toBeGreaterThan(10);
    expect(gap(1)).toBeLessThan(short - 8);
  });

  it("is deterministic and validates the protocol", () => {
    expect(trials("igualacion-demorada", 1, 4)).toEqual(
      trials("igualacion-demorada", 1, 4),
    );
    const p = findTemplate("igualacion-demorada")!.groups[0]!
      .protocol as DmtsProtocol;
    expect(() =>
      validateDmtsProtocol({
        ...p,
        phases: [{ ...p.phases[0]!, samplePecks: 0 }],
      }),
    ).toThrow();
    expect(() =>
      validateDmtsProtocol({
        ...p,
        phases: [{ ...p.phases[0]!, delaysS: [-1] }],
      }),
    ).toThrow();
  });
});
