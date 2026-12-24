import { describe, expect, it } from "vitest";
import {
  DEFAULT_DRINK_PARAMS,
  DrinkSession,
  findTemplate,
  relevance,
  traceLeft,
  validateDrinkProtocol,
  type DrinkProtocol,
  type DrinkRecord,
} from "../src/engine";

function records(id: string, group: number, seed = 1): DrinkRecord[] {
  const s = new DrinkSession(
    findTemplate(id)!.groups[group]!.protocol as DrinkProtocol,
    seed,
  );
  const out: DrinkRecord[] = [];
  let guard = 0;
  while (!s.done && guard++ < 1e7) {
    s.step();
    for (const e of s.drainEvents())
      if (e.type === "drink_record") out.push(e.record);
  }
  return out;
}

const testRate = (rs: DrinkRecord[], cue: string): number => {
  const last = rs.at(-1)!.phaseIndex;
  const xs = rs.filter((r) => r.phaseIndex === last && r.cues.join() === cue);
  return xs.reduce((a, r) => a + r.licksPerMin, 0) / xs.length;
};

describe("water bottle and taste aversion (Bouton, 2016, ch. 2 and 6)", () => {
  it("preparedness: illness conditions the taste, shock the light and click (fig. 2.19)", () => {
    const ill = records("garcia-koelling", 0);
    const shock = records("garcia-koelling", 1);
    expect(testRate(ill, "S")).toBeLessThan(testRate(ill, "AV") * 0.6);
    expect(testRate(shock, "AV")).toBeLessThan(testRate(shock, "S") * 0.4);
  });

  it("one trial is enough, extinction restores drinking, and the aversion recovers after 28 days (fig. 6.1)", () => {
    const near = records("aversion-un-ensayo", 0);
    const far = records("aversion-un-ensayo", 1);
    const ext = near.filter((r) => r.phaseIndex === 1);
    expect(ext[0]!.licksPerMin).toBeLessThan(
      DEFAULT_DRINK_PARAMS.baseLicksPerMin * 0.3,
    );
    expect(ext.at(-1)!.licksPerMin).toBeGreaterThan(ext[0]!.licksPerMin);
    const firstTest = (rs: DrinkRecord[]) =>
      rs.find((r) => r.phaseIndex === 2)!.licksPerMin;
    expect(firstTest(far)).toBeLessThan(firstTest(near) * 0.8);
  });

  it("a taste aversion forms with hours of delay, and fades as the delay grows (fig. 2.16C)", () => {
    const rates = [0, 1, 2, 3, 4, 5].map(
      (g) => records("aversion-demora", g).at(-1)!.licksPerMin,
    );
    const [control, h1, h3, h6, h12, h24] = rates as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(h1).toBeLessThan(control * 0.3);
    expect(h3).toBeLessThan(control * 0.3);
    expect(h6).toBeLessThan(h12);
    expect(h12).toBeLessThan(h24);
    expect(h24).toBeGreaterThan(control * 0.8);
  });

  it("the trace of a shock fades in seconds, that of illness in hours", () => {
    expect(traceLeft(DEFAULT_DRINK_PARAMS, "shock", 60)).toBeLessThan(0.01);
    expect(
      traceLeft(DEFAULT_DRINK_PARAMS, "illness", 3 * 3600),
    ).toBeGreaterThan(0.9);
    expect(relevance(DEFAULT_DRINK_PARAMS, "taste", "illness")).toBe(1);
    expect(relevance(DEFAULT_DRINK_PARAMS, "taste", "shock")).toBeLessThan(0.5);
  });

  it("is deterministic with a seed", () => {
    expect(records("garcia-koelling", 0, 7)).toEqual(
      records("garcia-koelling", 0, 7),
    );
  });

  it("rejects invalid protocols", () => {
    const base = findTemplate("garcia-koelling")!.groups[0]!
      .protocol as DrinkProtocol;
    expect(() => validateDrinkProtocol({ ...base, phases: [] })).toThrow();
    expect(() =>
      validateDrinkProtocol({
        ...base,
        phases: [
          { name: "x", trials: 1, drinks: [{ cues: ["Z"], durationS: 60 }] },
        ],
      }),
    ).toThrow();
    expect(() =>
      validateDrinkProtocol({
        ...base,
        phases: [
          {
            name: "x",
            trials: 1,
            drinks: [{ cues: ["S"], durationS: 60 }],
            delayS: -1,
          },
        ],
      }),
    ).toThrow();
  });
});
