/**
 * The simulated data against the figures of Bouton (2016). The figures are
 * group means read off the page, so the tests ask for similar values (a
 * tolerance), not equal ones, and check that a single animal, which is what
 * the user sees, already shows the main effect.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_DRINK_PARAMS,
  findTemplate,
  HabituationSession,
  type DrinkRecord,
  type HabituationProtocol,
  type HabituationTrial,
  type TrialRecord,
} from "../src/engine";
import { createSession, groupSeed } from "../src/worker/simulationHost";

const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function runGroup<R>(id: string, group: number, seed: number): R[] {
  const p = findTemplate(id)!.groups[group]!.protocol;
  const s = createSession(p, groupSeed(seed, group));
  while (!s.done) s.step();
  return (s.drainEvents() as { type: string; record?: R }[]).flatMap((e) =>
    e.record ? [e.record] : [],
  );
}

/** Percentage of responses per block, one row per seed. */
function startle(id: string, group: number, seeds = SEEDS): number[][] {
  const p = findTemplate(id)!.groups[group]!.protocol as HabituationProtocol;
  return seeds.map((seed) => {
    const s = new HabituationSession(p, groupSeed(seed, group));
    while (!s.done) s.step();
    const blocks = new Map<number, HabituationTrial[]>();
    for (const t of s.trialLog)
      blocks.set(t.block, [...(blocks.get(t.block) ?? []), t]);
    return [...blocks.values()].map(
      (b) => 100 * mean(b.map((t) => (t.responded ? 1 : 0))),
    );
  });
}
const column = (rows: number[][], i: number) => mean(rows.map((r) => r[i]!));

/** Mean suppression ratio of the last phase, per seed. */
function testRatios(id: string, group: number, seeds = SEEDS): number[] {
  return seeds.map((seed) => {
    const rs = runGroup<TrialRecord>(id, group, seed);
    const last = rs.at(-1)!.phaseIndex;
    return mean(
      rs
        .filter((r) => r.phaseIndex === last && r.suppressionRatio != null)
        .map((r) => r.suppressionRatio!),
    );
  });
}
const near = (x: number, book: number, tolerance: number) =>
  expect(Math.abs(x - book), `${x.toFixed(2)} vs ${book}`).toBeLessThan(
    tolerance,
  );

describe("habituation (chapter 2)", () => {
  it("fig. 2.3C: startle falls within a session and recovers after an hour", () => {
    const rows = startle("habituacion-sobresalto", 0);
    const book = [48, 39, 33, 34, 32, 30, 26, 29, 28, 27];
    book.forEach((b, i) => near(column(rows, i), b, 9));
    near(column(rows, 10), 45, 10);
    near(column(rows, 19), 12, 10);
    // Every single rat shows the recovery and the faster second decline.
    for (const r of rows) {
      expect(mean(r.slice(10, 12))).toBeGreaterThan(mean(r.slice(8, 10)));
      expect(mean(r.slice(15, 20))).toBeLessThan(mean(r.slice(5, 10)));
    }
  });

  it("fig. 2.3B: orienting falls over days, without a flat or erratic line", () => {
    const rows = startle("habituacion-orientacion", 0);
    near(column(rows, 0), 44, 10);
    near(mean([15, 16, 17].map((i) => column(rows, i))), 14, 7);
    for (const r of rows)
      expect(mean(r.slice(0, 5))).toBeGreaterThan(mean(r.slice(13)) + 8);
  });

  it("practice 2.3: a new tone and a flash bring the response back in most single rats", () => {
    const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
    const [same, tone, flash] = [0, 1, 2].map((g) =>
      startle("habituacion-especificidad", g, seeds).map((r) => r.at(-1)!),
    );
    const higher = (xs: number[]) =>
      mean(xs.map((x, i) => (x > same![i]! ? 1 : 0)));
    expect(higher(tone!)).toBeGreaterThan(0.85);
    expect(higher(flash!)).toBeGreaterThan(0.7);
    expect(mean(tone!)).toBeGreaterThan(mean(same!) + 12);
    expect(mean(flash!)).toBeGreaterThan(mean(same!) + 7);
  });
});

describe("conditioned suppression (chapters 3 to 5)", () => {
  it("fig. 3.6: suppression is almost complete after a few trials", () => {
    const rows = SEEDS.map((seed) =>
      runGroup<TrialRecord>("supresion-condicionada", 0, seed)
        .slice(0, 12)
        .map((r) => r.suppressionRatio ?? 0),
    );
    const block = (b: number) =>
      mean(rows.flatMap((r) => [r[2 * b]!, r[2 * b + 1]!]));
    near(block(0), 0.43, 0.08);
    near(block(1), 0.13, 0.08);
    near(block(4), 0.04, 0.08);
  });

  it.each([
    ["bloqueo-supresion", [0.45, 0.05]],
    ["desbloqueo", [0.45, 0.14, 0.36]],
    ["revaluacion-ei", [0.14, 0.025]],
  ] as const)("%s: test ratios like the book's", (id, book) => {
    book.forEach((b, g) => near(mean(testRatios(id, g)), b, 0.15));
  });

  it("fig. 4.8: after weak shocks, conditioning with the strong shock is slower", () => {
    const strong = (g: number) =>
      mean(
        SEEDS.map((seed) =>
          mean(
            runGroup<TrialRecord>("hall-pearce", g, seed)
              .filter((r) => r.phaseIndex === 1)
              .slice(2, 6)
              .map((r) => r.suppressionRatio ?? 0),
          ),
        ),
      );
    expect(strong(0)).toBeGreaterThan(strong(1) + 0.1);
  });

  it("fig. 5.5: only extinction in the other box is followed by renewal", () => {
    near(mean(testRatios("renovacion-aba", 0)), 0.45, 0.06);
    near(mean(testRatios("renovacion-aba", 1)), 0.2, 0.15);
    near(mean(testRatios("renovacion-aba", 2)), 0.05, 0.06);
  });
});

describe("taste aversion (figs. 2.16C, 2.19 and 6.1)", () => {
  const share = (r: DrinkRecord) =>
    r.licksPerMin / DEFAULT_DRINK_PARAMS.baseLicksPerMin;

  it("delay of illness", () => {
    const book = [0.04, 0.06, 0.1, 0.54, 0.74];
    book.forEach((b, i) =>
      near(
        share(runGroup<DrinkRecord>("aversion-demora", i + 1, 1).at(-1)!),
        b,
        0.17,
      ),
    );
  });

  it("extinction and spontaneous recovery after one trial", () => {
    const rows = [0, 1].map((g) =>
      runGroup<DrinkRecord>("aversion-un-ensayo", g, 1).map(share),
    );
    // Consumption over the 12 ml of an animal without aversion.
    [0.1, 0.42, 0.67].forEach((b, i) => near(rows[0]![1 + i]!, b, 0.1));
    [0.87, 0.94, 0.92].forEach((b, i) => near(rows[0]![4 + i]!, b, 0.12));
    [0.61, 0.78, 0.96].forEach((b, i) => near(rows[1]![4 + i]!, b, 0.15));
  });
});

describe("percentage of trials with a CR (figs. 3.17 and 4.18)", () => {
  const cr = (id: string, group: number, type: string) =>
    mean(
      Array.from({ length: 30 }, (_, i) => i + 1).flatMap((seed) =>
        runGroup<TrialRecord>(id, group, seed)
          .filter((r) => r.phaseIndex === 1 && r.label === type)
          .map((r) => r.csFreezingPct!),
      ),
    );
  it("relative validity: 22 and 81 %", () => {
    near(cr("validez-relativa", 0, "X−"), 22, 10);
    near(cr("validez-relativa", 1, "X−"), 81, 10);
  });
  it("adding and removing stimuli with replaced elements", () => {
    const types = ["A−", "AB−", "ABC−"];
    [80, 67, 53].forEach((b, i) =>
      near(cr("agregar-quitar-estimulos", 2, types[i]!), b, 10),
    );
    [17, 47, 88].forEach((b, i) =>
      near(cr("agregar-quitar-estimulos", 3, types[i]!), b, 10),
    );
  });
});
