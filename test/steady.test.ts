import { describe, expect, it } from "vitest";
import { Pacer, Reactivity, Rng, Thresholds } from "../src/engine";

const sd = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe("steady responding (the animal shared by every experiment)", () => {
  it("keeps the rate it is given, with half the scatter of a Poisson stream", () => {
    const counts = Array.from({ length: 400 }, (_, seed) => {
      const pacer = new Pacer(new Rng(seed));
      let n = 0;
      // 16 responses expected, in small steps.
      for (let i = 0; i < 1600; i++) if (pacer.advance(0.01)) n++;
      return n;
    });
    expect(mean(counts)).toBeGreaterThan(15.5);
    expect(mean(counts)).toBeLessThan(16.5);
    expect(sd(counts)).toBeLessThan(2.6); // Poisson: 4
    expect(sd(counts)).toBeGreaterThan(1.2); // but not a clock
  });

  it("does not respond while nothing is expected", () => {
    const pacer = new Pacer(new Rng(1));
    for (let i = 0; i < 100; i++) expect(pacer.advance(0)).toBe(false);
  });

  it("keeps the probability it is given, with less scatter than coin tosses", () => {
    for (const p of [0.1, 0.4, 0.8]) {
      const blocks = Array.from({ length: 500 }, (_, seed) => {
        const t = new Thresholds(new Rng(seed));
        return mean(Array.from({ length: 10 }, () => (t.passes(p) ? 1 : 0)));
      });
      expect(Math.abs(mean(blocks) - p)).toBeLessThan(0.02);
      expect(sd(blocks)).toBeLessThan(0.75 * Math.sqrt((p * (1 - p)) / 10));
      expect(sd(blocks)).toBeGreaterThan(0.02);
    }
  });

  it("drifts slowly around 1", () => {
    const r = new Reactivity(new Rng(5));
    const xs = Array.from({ length: 5000 }, () => r.next());
    expect(mean(xs)).toBeGreaterThan(0.95);
    expect(mean(xs)).toBeLessThan(1.06);
    expect(sd(xs)).toBeGreaterThan(0.08);
    expect(sd(xs)).toBeLessThan(0.18);
  });
});
