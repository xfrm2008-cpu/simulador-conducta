import html from "../index.html?raw";
import { describe, expect, it } from "vitest";
import { TOUR_STEPS } from "../src/ui/tourSteps";

describe("first-visit guide", () => {
  it("starts with a welcome card and ends on the button that reopens it", () => {
    expect(TOUR_STEPS[0]!.target).toBeNull();
    expect(TOUR_STEPS.at(-1)!.target).toBe("#tour-open");
  });

  it("every step has a title and a short text", () => {
    for (const s of TOUR_STEPS) {
      expect(s.title.length).toBeGreaterThan(3);
      expect(s.text.length).toBeGreaterThan(20);
      expect(s.text.length).toBeLessThan(320);
    }
  });

  it("points to elements that exist in the page or are built by the app", () => {
    const built = [
      ".toc-lab",
      "#groups .group:not(.figure)",
      "#groups .figure",
    ];
    for (const s of TOUR_STEPS) {
      if (!s.target || built.includes(s.target)) continue;
      const m = /^#([\w-]+)$|^\.([\w-]+)$/.exec(s.target);
      expect(m, s.target).not.toBeNull();
      expect(html).toContain(m![1] ? `id="${m![1]}"` : `class="${m![2]}"`);
    }
  });
});
