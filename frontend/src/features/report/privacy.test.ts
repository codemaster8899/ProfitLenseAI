import { describe, expect, it } from "vitest";

import { privateChoices, publicReport, shareMessage } from "@/features/report/privacy";
import type { ScenarioProjection } from "@/domain/preview/scenario";
import type { Analysis, BusinessProfile } from "@/types/analysis";

const profile = {
  business_name: "Ателье «Луна»",
  customers: { inactive_customers: "260" },
} as unknown as BusinessProfile;

const analysis = {
  opportunities: [{ title_key: "opportunities.aov_increase.title", limitations: ["needs_margin"] }],
} as unknown as Analysis;

const projection = {
  currentMonthlyRevenue: "1000000.00",
  incrementalGrossProfit: "60000.00",
  incrementalContribution: "60000.00",
  directMonthlySavings: "8000.00",
  growthRatio: "0.10",
  limitations: ["illustrative"],
} as unknown as ScenarioProjection;

describe("privacy-safe report", () => {
  it("hides the name, revenue, profit, and customers until they are chosen", () => {
    const hidden = publicReport(profile, analysis, projection, privateChoices);
    expect(hidden.name).toBeNull();
    expect(hidden.revenue).toBeNull();
    expect(hidden.grossProfit).toBeNull();
    expect(hidden.customers).toBeNull();
    expect(hidden.growth).toBeNull();
    expect(hidden.opportunityCount).toBe(1);
    const text = shareMessage(hidden, "https://example.test", null);
    expect(text).not.toContain("Луна");
    expect(text).not.toContain("1000000");
    expect(text).toContain("https://example.test");
  });

  it("includes only the fields the user turned on", () => {
    const shown = publicReport(profile, analysis, projection, {
      ...privateChoices,
      name: true,
      growth: true,
    });
    expect(shown.name).toBe("Ателье «Луна»");
    expect(shown.revenue).toBeNull();
    expect(shown.growth).toBe("0.10");
  });
});
