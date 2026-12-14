import { describe, expect, it } from "vitest";

import { chartRows } from "@/features/dashboard/chartRows";
import type { Opportunity } from "@/types/analysis";

function opportunity(patch: Partial<Opportunity> & Pick<Opportunity, "id">): Opportunity {
  return {
    category: "marketing",
    title_key: `opportunities.${patch.id}.title`,
    description_key: `opportunities.${patch.id}.description`,
    applicability: "applicable",
    quantified: true,
    effort: "medium",
    priority: 1,
    priority_labels: [],
    relevance_reasons: [],
    required_inputs: [],
    available_inputs: [],
    missing_inputs: [],
    calculation_method: "rules",
    assumptions: [],
    steps: [],
    limitations: [],
    estimated_additional_revenue: null,
    estimated_direct_cost_savings: null,
    estimated_incremental_contribution: null,
    recovered_capacity_value: null,
    overlap_group: null,
    overlap_policy: null,
    ...patch,
  };
}

describe("chart rows", () => {
  it("keeps mutually exclusive marketing estimates on separate rows and adds no total", () => {
    const rows = chartRows([
      opportunity({
        id: "marketing_lower_cac",
        estimated_direct_cost_savings: "8000.00",
        overlap_group: "marketing_efficiency",
        overlap_policy: "mutually_exclusive",
      }),
      opportunity({
        id: "marketing_higher_volume",
        estimated_additional_revenue: "200000.00",
        overlap_group: "marketing_efficiency",
        overlap_policy: "mutually_exclusive",
      }),
    ]);
    expect(rows.map((row) => row.amount)).toEqual(["8000.00", "200000.00"]);
    expect(rows.some((row) => row.id.includes("total"))).toBe(false);
  });
});
