import type { Opportunity } from "@/types/analysis";

export type ChartRow = {
  id: string;
  labelKey: string;
  amount: string;
  kind: "revenue" | "savings" | "capacity";
  overlapGroup: string | null;
};

export function chartRows(opportunities: Opportunity[]): ChartRow[] {
  const rows: ChartRow[] = [];
  for (const opportunity of opportunities) {
    if (!opportunity.quantified) continue;
    if (opportunity.estimated_additional_revenue) {
      rows.push({
        id: `${opportunity.id}:revenue`,
        labelKey: opportunity.title_key,
        amount: opportunity.estimated_additional_revenue,
        kind: "revenue",
        overlapGroup: opportunity.overlap_group,
      });
    }
    if (opportunity.estimated_direct_cost_savings) {
      rows.push({
        id: `${opportunity.id}:savings`,
        labelKey: opportunity.title_key,
        amount: opportunity.estimated_direct_cost_savings,
        kind: "savings",
        overlapGroup: opportunity.overlap_group,
      });
    }
    if (opportunity.recovered_capacity_value) {
      rows.push({
        id: `${opportunity.id}:capacity`,
        labelKey: opportunity.title_key,
        amount: opportunity.recovered_capacity_value,
        kind: "capacity",
        overlapGroup: opportunity.overlap_group,
      });
    }
  }
  return rows;
}

export function hasMutuallyExclusivePair(opportunities: Opportunity[]): boolean {
  const groups = new Map<string, number>();
  for (const opportunity of opportunities) {
    if (opportunity.overlap_policy !== "mutually_exclusive" || !opportunity.overlap_group) continue;
    groups.set(opportunity.overlap_group, (groups.get(opportunity.overlap_group) ?? 0) + 1);
  }
  return [...groups.values()].some((count) => count > 1);
}
