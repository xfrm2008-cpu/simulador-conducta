import { describe, expect, it } from "vitest";
import {
  ChoiceSession,
  findTemplate,
  OperantSession,
  PitSession,
  pitSummary,
  validateOperantProtocol,
  validatePitProtocol,
  type ChoiceProtocol,
  type OperantProtocol,
  type PitProtocol,
  type PitTrial,
} from "../src/engine";

/** Presses per minute in the last (test) phase of an operant group. */
function testRate(id: string, group: string, seed = 1): number {
  const p = findTemplate(id)!.groups.find((g) => g.name === group)!
    .protocol as OperantProtocol;
  const s = new OperantSession(p, seed);
  while (!s.done) s.step();
  const before =
    p.phases.slice(0, -1).reduce((a, ph) => a + ph.durationS, 0) * 20;
  return (
    s.pressTicks.filter((t) => t > before).length /
    (p.phases.at(-1)!.durationS / 60)
  );
}

const mean = (f: (seed: number) => number) =>
  [1, 2, 3].reduce((a, s) => a + f(s), 0) / 3;

describe("incentive learning (Balleine, 1992; fig. 9.4)", () => {
  it("more hunger raises responding only after eating the pellets while hungry", () => {
    const r = (g: string) =>
      mean((seed) => testRate("aprendizaje-incentivo", g, seed));
    const noLow = r("Sin exposición previa · prueba con hambre baja");
    const noHigh = r("Sin exposición previa · prueba con hambre alta");
    const yesLow = r("Comió bolitas con hambre alta · prueba con hambre baja");
    const yesHigh = r("Comió bolitas con hambre alta · prueba con hambre alta");
    expect(noHigh).toBeCloseTo(noLow, 0);
    expect(yesHigh).toBeGreaterThan(yesLow * 1.6);
  });

  it("less hunger lowers responding only after eating the pellets while sated", () => {
    const r = (g: string) =>
      mean((seed) => testRate("aprendizaje-incentivo-saciedad", g, seed));
    expect(r("Sin exposición previa · prueba con hambre baja")).toBeCloseTo(
      r("Sin exposición previa · prueba con hambre alta"),
      0,
    );
    expect(
      r("Comió bolitas con hambre baja · prueba con hambre baja"),
    ).toBeLessThan(
      0.65 * r("Comió bolitas con hambre baja · prueba con hambre alta"),
    );
  });

  it("free pellets need a retracted lever (extinction)", () => {
    const p = structuredClone(
      findTemplate("aprendizaje-incentivo")!.groups[2]!.protocol,
    ) as OperantProtocol;
    p.phases[0]!.schedule = { type: "VI", value: 30 };
    expect(() => validateOperantProtocol(p)).toThrow(/retirada/);
  });
});

describe("devaluation needs retasting (Balleine, Garner & Dickinson, 1995; fig. 10.19)", () => {
  it("the rat prefers the response whose outcome was retasted under ondansetron", () => {
    const g = findTemplate("ondansetron-devaluacion")!.groups[0]!;
    const sides: [number, number] = [0, 0];
    // A modest effect in the book too (about 3.6 and 2.9 responses per minute
    // at the start of the test), so it is asked of the group mean.
    for (let seed = 1; seed <= 20; seed++) {
      const s = new ChoiceSession(g.protocol as ChoiceProtocol, seed);
      let phase = 0;
      while (!s.done) {
        s.step();
        for (const e of s.drainEvents()) {
          if (e.type === "phase_start") phase = e.phaseIndex;
          if (e.type === "minute" && phase === 1 && "pressesBySide" in e.record) {
            sides[0] += e.record.pressesBySide[0];
            sides[1] += e.record.pressesBySide[1];
          }
        }
      }
    }
    expect(sides[0]).toBeGreaterThan(sides[1] * 1.2);
  });
});

describe("Pavlovian-instrumental transfer (Corbit, Janak & Balleine, 2007; fig. 9.16)", () => {
  function summary(group: number, seeds = [1, 2, 3, 4, 5, 6]) {
    const totals = { baseline: 0, same: 0, different: 0, general: 0 };
    for (const seed of seeds) {
      const s = new PitSession(
        findTemplate("pit-especifico-general")!.groups[group]!
          .protocol as PitProtocol,
        seed,
      );
      const trials: PitTrial[] = [];
      while (!s.done) {
        s.step();
        for (const e of s.drainEvents())
          if (e.type === "pit_trial") trials.push(e.record);
      }
      const r = pitSummary(trials)!;
      for (const k of Object.keys(totals) as (keyof typeof totals)[])
        totals[k] += r[k] / seeds.length;
    }
    return totals;
  }

  it("hungry: specific and general transfer, none to the different outcome", () => {
    const r = summary(0);
    expect(r.same).toBeGreaterThan(r.baseline * 1.4);
    expect(r.general).toBeGreaterThan(r.baseline * 1.3);
    expect(Math.abs(r.different - r.baseline)).toBeLessThan(0.25 * r.baseline);
  });

  it("sated: general transfer disappears but specific transfer remains", () => {
    const r = summary(1);
    expect(r.same).toBeGreaterThan(r.baseline * 1.4);
    expect(r.general).toBeLessThan(r.baseline * 1.3);
    const hungry = summary(0);
    expect(hungry.general / hungry.baseline - r.general / r.baseline).toBeGreaterThan(0.4);
  });

  it("validates the cues", () => {
    const p = structuredClone(
      findTemplate("pit-especifico-general")!.groups[0]!.protocol,
    ) as PitProtocol;
    p.cues[0]!.outcome = 7;
    expect(() => validatePitProtocol(p)).toThrow(/resultado/);
  });
});
