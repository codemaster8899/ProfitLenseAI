import { describe, expect, it } from "vitest";

import { percentToRatio, ratioToPercent } from "@/lib/numbers";

describe("percent conversion", () => {
  it("turns percents into ratios without binary float noise", () => {
    expect(percentToRatio("")).toBeNull();
    expect(percentToRatio("0")).toBe("0");
    expect(percentToRatio("60")).toBe("0.6");
    expect(percentToRatio("8")).toBe("0.08");
    expect(percentToRatio("8,5")).toBe("0.085");
    expect(percentToRatio("100")).toBe("1");
  });

  it("turns stored ratios back into percent strings", () => {
    expect(ratioToPercent(null)).toBe("");
    expect(ratioToPercent("0.60")).toBe("60");
    expect(ratioToPercent("0.08")).toBe("8");
    expect(ratioToPercent("0.085")).toBe("8.5");
    expect(ratioToPercent("0.35")).toBe("35");
    expect(ratioToPercent("1")).toBe("100");
    expect(ratioToPercent("0")).toBe("0");
  });
});
