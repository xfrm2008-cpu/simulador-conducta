import { describe, expect, it } from "vitest";
import {
  bisectionCurve,
  findTemplate,
  peakCurve,
  timingTrialsTable,
  TimingSession,
  validateTimingProtocol,
  type TimingProtocol,
  type TimingTrial,
} from "../src/engine";

function run(id: string, group: number, seed = 1): TimingTrial[] {
  const p = findTemplate(id)!.groups[group]!.protocol as TimingProtocol;
  const s = new TimingSession(p, seed);
  const out: TimingTrial[] = [];
  while (!s.done) {
    s.step();
    for (const e of s.drainEvents())
      if (e.type === "timing_trial") out.push(e.record);
  }
  return out;
}

/** Peak time and spread (time between half-maximum points) of a smoothed curve, in s. */
function peakStats(rates: number[], binS: number) {
  const smooth = rates.map((_, i) => {
    const w = rates.slice(Math.max(0, i - 1), i + 2);
    return w.reduce((a, b) => a + b, 0) / w.length;
  });
  const max = Math.max(...smooth);
  const peak = smooth.indexOf(max);
  let lo = peak;
  while (lo > 0 && smooth[lo - 1]! > max / 2) lo--;
  let hi = peak;
  while (hi < smooth.length - 1 && smooth[hi + 1]! > max / 2) hi++;
  return { peakS: (peak + 0.5) * binS, spreadS: (hi - lo + 1) * binS };
}

describe("peak procedure (Bouton, 2016, fig. 8.28)", () => {
  it("responding peaks near the reinforced time and the spread grows with the interval (scalar property)", () => {
    const stats = [0, 1].map((g) => {
      const c = peakCurve(run("procedimiento-pico", g))!;
      return { ...peakStats(c.rates, c.binS), intervalS: c.intervalS };
    });
    for (const s of stats) {
      expect(s.peakS / s.intervalS).toBeGreaterThan(0.8);
      expect(s.peakS / s.intervalS).toBeLessThan(1.3);
    }
    const [short, long] = stats as [(typeof stats)[0], (typeof stats)[0]];
    expect(long.spreadS).toBeGreaterThan(short.spreadS * 1.4);
    // Relative spread is about the same: the curves superpose.
    expect(long.spreadS / long.intervalS).toBeCloseTo(
      short.spreadS / short.intervalS,
      0,
    );
  });

  it("reinforced trials end with food after T; empty trials never give food", () => {
    const trials = run("procedimiento-pico", 0);
    expect(trials.filter((t) => t.probe).every((t) => !t.reinforced)).toBe(
      true,
    );
    expect(
      trials.filter((t) => !t.probe && t.reinforced).length,
    ).toBeGreaterThan(100);
    const table = timingTrialsTable(trials);
    expect(table.columns).toContain("proporcion_intervalo");
  });

  it("is deterministic for a seed", () => {
    expect(run("procedimiento-pico", 0, 5)).toEqual(
      run("procedimiento-pico", 0, 5),
    );
  });
});

describe("temporal bisection (Church & Deluty, 1977)", () => {
  it("the point of indifference is near the geometric mean, and the curves superpose on a relative scale", () => {
    for (const [g, short] of [
      [0, 2],
      [1, 4],
    ] as const) {
      const curve = bisectionCurve(run("biseccion-temporal", g));
      expect(curve[0]!.long).toBeLessThan(0.15);
      expect(curve.at(-1)!.long).toBeGreaterThan(0.85);
      // Interpolate the 50 % point.
      let pse = NaN;
      for (let i = 1; i < curve.length; i++) {
        const a = curve[i - 1]!;
        const b = curve[i]!;
        if (a.long < 0.5 && b.long >= 0.5)
          pse =
            a.durationS +
            ((0.5 - a.long) / (b.long - a.long)) * (b.durationS - a.durationS);
      }
      const geometric = 2 * short;
      const arithmetic = 2.5 * short;
      expect(Math.abs(pse - geometric)).toBeLessThan(
        Math.abs(pse - arithmetic),
      );
    }
  });

  it("validates the durations", () => {
    const p = structuredClone(
      findTemplate("biseccion-temporal")!.groups[0]!.protocol,
    ) as TimingProtocol;
    const ph = p.phases[0]!;
    if (ph.task === "bisection") ph.longS = 1;
    expect(() => validateTimingProtocol(p)).toThrow(/larga/);
  });
});
