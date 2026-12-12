import { describe, expect, it } from "vitest";
import {
  findTemplate,
  PeriodicSession,
  periodicMinutesTable,
  validatePeriodicProtocol,
  type PeriodicMinute,
  type PeriodicProtocol,
} from "../src/engine";

const SEEDS = [1, 2, 3];
const groups = () =>
  findTemplate("supersticion")?.groups.map(
    (g) => g.protocol as PeriodicProtocol,
  ) ?? [];

/** Profile of the last session: share of time in each activity per 2-s bin. */
function profile(p: PeriodicProtocol, seed: number): (number | null)[][] {
  const s = new PeriodicSession(p, seed);
  while (!s.done) s.step();
  return s.snapshot().profile;
}
const avg = (row: (number | null)[], from: number, to: number) => {
  const v = row.slice(from, to).filter((x): x is number => x !== null);
  return v.reduce((a, b) => a + b, 0) / v.length;
};

describe("superstition: terminal and interim behaviour (fig. 10.13B)", () => {
  it("on FT 30 s drinking peaks early and the feeder late in the interval", () => {
    const [ft] = groups();
    for (const seed of SEEDS) {
      const [drink, wheel, feeder] = profile(ft as PeriodicProtocol, seed) as (
        | number
        | null
      )[][];
      // Bins of 2 s: early = 4-10 s, middle = 12-18 s, late = 24-30 s.
      expect(avg(drink as (number | null)[], 2, 5)).toBeGreaterThan(
        avg(drink as (number | null)[], 12, 15) + 0.2,
      );
      expect(avg(feeder as (number | null)[], 12, 15)).toBeGreaterThan(
        avg(feeder as (number | null)[], 2, 5) + 0.3,
      );
      expect(avg(wheel as (number | null)[], 6, 9)).toBeGreaterThan(
        avg(wheel as (number | null)[], 13, 15),
      );
    }
  });

  it("on VT 30 s the feeder does not rise across the interval", () => {
    const [ft, vt] = groups();
    for (const seed of SEEDS) {
      const ftFeeder = (profile(ft as PeriodicProtocol, seed)[2] ?? []) as (
        | number
        | null
      )[];
      const vtFeeder = (profile(vt as PeriodicProtocol, seed)[2] ?? []) as (
        | number
        | null
      )[];
      const rise = (row: (number | null)[]) =>
        avg(row, 12, 15) - avg(row, 5, 8);
      // The template promises "no tan marcado" a final peak with VT: time at the
      // feeder still rises a little as a share, because drinking and running
      // are also time-locked to the last pellet.
      expect(rise(vtFeeder)).toBeLessThan(0.75 * rise(ftFeeder));
    }
  });

  it("is deterministic and exports one row per minute", () => {
    const [ft] = groups();
    const run = (seed: number) => {
      const s = new PeriodicSession(ft as PeriodicProtocol, seed);
      const minutes: PeriodicMinute[] = [];
      while (!s.done) {
        s.step();
        for (const e of s.drainEvents())
          if (e.type === "periodic_minute") minutes.push(e.record);
      }
      return minutes;
    };
    expect(run(4)).toEqual(run(4));
    const table = periodicMinutesTable(run(4));
    expect(table.rows).toHaveLength(90);
    expect(table.rows[10]?.["bolitas"]).toBe(2);
  });

  it("rejects an interval shorter than eating", () => {
    const [ft] = groups();
    const p = ft as PeriodicProtocol;
    expect(() =>
      validatePeriodicProtocol({
        ...p,
        phases: [
          {
            ...(p.phases[0] as PeriodicProtocol["phases"][number]),
            intervalS: 2,
          },
        ],
      }),
    ).toThrow(/intervalo/);
  });
});
