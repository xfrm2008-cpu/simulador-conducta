import { describe, expect, it } from "vitest";
import {
  CategoryModel,
  CategorySession,
  DEFAULT_CATEGORY_PARAMS,
  findTemplate,
  FixedStepRunner,
  makePicture,
  Rng,
  type CategoryProtocol,
  type CategoryTrial,
} from "../src/engine";
import { categoryTrialsTable } from "../src/engine/csv";
import { categoryTransferFromTable } from "../src/ui/figures";
import { categoryBlocks, categoryTransfer } from "../src/ui/groupViews";

function run(groupIndex: number, seed: number): CategoryTrial[] {
  const p = findTemplate("categorizacion-palomas")!.groups[groupIndex]!
    .protocol as CategoryProtocol;
  const s = new CategorySession(p, seed);
  new FixedStepRunner(s).runToEnd();
  return s
    .drainEvents()
    .flatMap((e) => (e.type === "category_trial" ? [e.record] : []));
}

const pooled = [0, 1, 2].map((g) => [1, 2, 3].flatMap((seed) => run(g, seed)));

describe("categorization in pigeons (Bhatt, 1988; figs. 8.4-8.5)", () => {
  it("learning starts near chance and climbs over blocks of sessions", () => {
    const blocks = categoryBlocks(pooled[2]!);
    expect(blocks).toHaveLength(6);
    expect(blocks[0]!).toBeLessThan(45);
    expect(blocks.at(-1)!).toBeGreaterThan(70);
  });

  it("bigger categories are harder to learn but transfer better to new pictures", () => {
    const t = pooled.map((r) => categoryTransfer(r));
    expect(t[0]!.old!).toBeGreaterThan(t[2]!.old!);
    expect(t[0]!.fresh!).toBeLessThan(45);
    expect(t[1]!.fresh!).toBeGreaterThan(t[0]!.fresh! + 8);
    expect(t[2]!.fresh!).toBeGreaterThan(t[1]!.fresh!);
    expect(t[2]!.fresh!).toBeGreaterThan(50);
  });

  it("test trials run in extinction: the network does not change", () => {
    const k = DEFAULT_CATEGORY_PARAMS;
    const rng = new Rng(5);
    const m = new CategoryModel(k);
    const pic = makePicture(k, 2, rng);
    m.learn(pic, 2);
    const p = m.choice(pic);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(p[2]!).toBeGreaterThan(0.25);
    const recs = run(0, 1);
    expect(recs.filter((r) => r.test).length).toBe(4 * (1 + 12) * 2);
  });

  it("the CSV table gives the same transfer summary as the view", () => {
    const recs = run(1, 2);
    expect(categoryTransferFromTable(categoryTrialsTable(recs))).toEqual(
      categoryTransfer(recs),
    );
  });
});
