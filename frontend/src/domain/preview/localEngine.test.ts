import { describe, expect, it } from "vitest";

import demos from "@/features/demo/demo_profiles.json";
import { localAnalysis, localBaseline } from "@/domain/preview/localEngine";
import type { BusinessProfile } from "@/types/analysis";

const profiles = demos.profiles as unknown as BusinessProfile[];

function amount(profileId: string, opportunityId: string): string | null {
  const profile = profiles.find((item) => item.id === profileId);
  if (!profile) throw new Error(profileId);
  const card = localAnalysis(profile).opportunities.find((item) => item.id === opportunityId);
  return card?.estimated_additional_revenue ?? card?.estimated_direct_cost_savings ?? null;
}

describe("browser financial engine", () => {
  it("derives a missing average order the same way as the API", () => {
    const baseline = localBaseline({
      monthly_revenue: "1000000",
      monthly_transactions: "400",
      average_order_value: null,
      gross_margin: null,
      monthly_fixed_operating_expenses: null,
      monthly_marketing_expenses: null,
      average_variable_cost_per_transaction: null,
      aov_eligible_coverage: null,
    });
    expect(baseline.average_order_value).toBe("2500.00");
    expect(baseline.aov_source).toBe("derived");
  });

  it("matches the published demo figures", () => {
    const beauty = localAnalysis(profiles[0]);
    expect(beauty.baseline.monthly_revenue).toBe("1000000.00");
    expect(beauty.baseline.gross_profit).toBe("600000.00");
    expect(beauty.baseline.operating_profit).toBe("520000.00");
    expect(amount("demo-beauty", "aov_increase")).toBe("100000.00");
    expect(amount("demo-beauty", "reactivation")).toBe("97500.00");
    expect(amount("demo-beauty", "appointment_recovery")).toBe("45000.00");
    expect(amount("demo-beauty", "marketing_lower_cac")).toBe("8000.00");
    expect(beauty.opportunities.some((item) => item.id === "retention_subscription")).toBe(false);
    expect(amount("demo-coffee", "aov_increase")).toBe("120000.00");
    expect(amount("demo-coffee", "marketing_lower_cac")).toBe("4000.00");
    expect(amount("demo-ecommerce", "aov_increase")).toBe("240000.00");
    expect(amount("demo-ecommerce", "reactivation")).toBe("540000.00");
    expect(amount("demo-ecommerce", "conversion")).toBe("600000.00");
    expect(amount("demo-ecommerce", "marketing_higher_volume")).toBe("266666.67");
    expect(amount("demo-ecommerce", "marketing_lower_cac")).toBe("20000.00");
  });
});
