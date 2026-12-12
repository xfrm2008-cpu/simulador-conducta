import { describe, expect, it } from "vitest";
import { QUESTIONS } from "../src/content/questions";
import { TEMPLATES } from "../src/engine/templates";

describe("review questions", () => {
  it("every book experiment has its three questions", () => {
    for (const t of TEMPLATES) {
      const q = QUESTIONS[t.id];
      expect(q, t.id).toBeDefined();
      for (const text of [q!.predict, q!.reflect, q!.tryIt]) {
        expect(text.length, t.id).toBeGreaterThan(20);
        expect(text.length, t.id).toBeLessThan(400);
      }
    }
  });

  it("has no entries for experiments that do not exist", () => {
    const ids = new Set(TEMPLATES.map((t) => t.id));
    for (const id of Object.keys(QUESTIONS)) expect(ids.has(id), id).toBe(true);
  });
});
