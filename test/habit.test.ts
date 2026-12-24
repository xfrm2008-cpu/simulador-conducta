import { describe, expect, it } from "vitest";
import {
  actionValueFactor,
  ChoiceSession,
  findTemplate,
  habitShare,
  OperantSession,
  validateOperantProtocol,
  type ChoiceProtocol,
  type OperantProtocol,
} from "../src/engine";

const SEEDS = [1, 2, 3];

describe("habit share", () => {
  it("grows with training and keeps a devalued response strong only when large", () => {
    expect(habitShare(0)).toBe(0);
    expect(habitShare(50)).toBeLessThan(habitShare(500));
    expect(actionValueFactor(1, 50)).toBe(1);
    expect(actionValueFactor(0.1, 50)).toBeLessThan(0.3);
    expect(actionValueFactor(0.1, 550)).toBeGreaterThan(0.7);
  });
});

describe("reinforcer devaluation (fig. 10.17)", () => {
  it("in extinction the rat presses less the lever whose outcome was devalued", () => {
    const p = findTemplate("devaluacion-reforzador")?.groups[0]
      ?.protocol as ChoiceProtocol;
    const ratios: number[] = [];
    for (const seed of SEEDS) {
      const s = new ChoiceSession(p, seed);
      while (!s.done) s.step();
      const test = s.minuteLog.filter(
        (m) => m.phaseIndex === p.phases.length - 1,
      );
      const left = test.reduce((a, m) => a + m.pressesBySide[0], 0);
      const right = test.reduce((a, m) => a + m.pressesBySide[1], 0);
      // Every rat shows the effect; its size is a matter of the group mean.
      expect(left).toBeLessThan(0.9 * right);
      ratios.push(left / right);
    }
    const average = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    expect(average).toBeLessThan(0.55);
  });
});

describe("habits with overtraining (Holland, 2004; fig. 10.23)", () => {
  it("devaluation suppresses after brief training but hardly after extensive training", () => {
    const groups = findTemplate("sobreentrenamiento-habito")?.groups ?? [];
    const rate = (p: OperantProtocol) => {
      let sum = 0;
      for (const seed of SEEDS) {
        const s = new OperantSession(p, seed);
        while (!s.done) s.step();
        const test = s.minuteLog.filter(
          (m) => m.phaseIndex === p.phases.length - 1,
        );
        sum += test.reduce((a, m) => a + m.presses, 0) / test.length;
      }
      return sum / SEEDS.length;
    };
    const r = groups.map((g) => rate(g.protocol as OperantProtocol));
    // Order: 2 dev, 2 not, 5 dev, 5 not, 20 dev, 20 not.
    const ratio = (i: number) =>
      (r[2 * i] as number) / (r[2 * i + 1] as number);
    expect(ratio(0)).toBeLessThan(0.5);
    expect(ratio(1)).toBeLessThan(0.65);
    expect(ratio(2)).toBeGreaterThan(0.75);
  });

  it("rejects an outcome value outside 0..1", () => {
    const p = findTemplate("sobreentrenamiento-habito")?.groups[0]
      ?.protocol as OperantProtocol;
    expect(() =>
      validateOperantProtocol({
        ...p,
        phases: [
          {
            ...(p.phases[0] as OperantProtocol["phases"][number]),
            outcomeValue: 2,
          },
        ],
      }),
    ).toThrow(/valor del reforzador/);
  });
});
