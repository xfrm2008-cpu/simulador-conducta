import html from "../index.html?raw";
import { describe, expect, it } from "vitest";
import { availableTab, tabAfterEnd, VIEW_TABS } from "../src/ui/viewTabs";

describe("view tabs", () => {
  it("opens on the box and has a button for every tab", () => {
    expect(html).toContain('id="groups" class="groups" data-tab="caja"');
    for (const t of VIEW_TABS) expect(html).toContain(`data-tab="${t}"`);
  });

  it("falls back to the box when there is no group comparison", () => {
    expect(availableTab("comparacion", false)).toBe("caja");
    expect(availableTab("comparacion", true)).toBe("comparacion");
    expect(availableTab("graficas", false)).toBe("graficas");
  });

  it("shows the results after running to the end", () => {
    expect(tabAfterEnd(true)).toBe("comparacion");
    expect(tabAfterEnd(false)).toBe("graficas");
  });
});
