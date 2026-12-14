import type { ScenarioProjection } from "@/domain/preview/scenario";
import type { Analysis, BusinessProfile } from "@/types/analysis";

export type ShareChoices = {
  name: boolean;
  revenue: boolean;
  profit: boolean;
  customers: boolean;
  growth: boolean;
};

export const privateChoices: ShareChoices = {
  name: false,
  revenue: false,
  profit: false,
  customers: false,
  growth: false,
};

export type PublicReport = {
  name: string | null;
  revenue: string | null;
  grossProfit: string | null;
  contribution: string | null;
  savings: string | null;
  customers: string | null;
  growth: string | null;
  opportunityCount: number;
  assumptions: string[];
  limitations: string[];
  steps: string[];
};

export function publicReport(
  profile: BusinessProfile,
  analysis: Analysis,
  projection: ScenarioProjection,
  choices: ShareChoices,
): PublicReport {
  return {
    name: choices.name ? profile.business_name : null,
    revenue: choices.revenue ? projection.currentMonthlyRevenue : null,
    grossProfit: choices.profit ? projection.incrementalGrossProfit : null,
    contribution: choices.profit ? projection.incrementalContribution : null,
    savings: choices.profit ? projection.directMonthlySavings : null,
    customers: choices.customers ? (profile.customers.inactive_customers ?? null) : null,
    growth: choices.growth ? projection.growthRatio : null,
    opportunityCount: analysis.opportunities.length,
    assumptions: projection.limitations,
    limitations: analysis.opportunities.flatMap((item) => item.limitations).slice(0, 4),
    steps: analysis.opportunities.slice(0, 3).map((item) => item.title_key),
  };
}

export function shareMessage(
  report: PublicReport,
  url: string,
  growthLabel: string | null,
): string {
  const count = String(report.opportunityCount);
  const lines = [
    `Я нашёл ${count} точек роста своего бизнеса с ProfitLens AI.`,
    "А какой потенциал роста есть у вашего бизнеса?",
  ];
  if (report.growth && growthLabel) lines.push(growthLabel);
  lines.push(url);
  return lines.join("\n");
}
