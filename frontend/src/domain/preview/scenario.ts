import type { BusinessProfile } from "@/types/analysis";

import { add, dec, div, max, min, money, mul, sub, text } from "./decimal";

export const SCENARIO_ENGINE = "phase2.v1";

const DEMAND = new Set([
  "reactivation",
  "conversion",
  "appointment_recovery",
  "marketing_higher_volume",
  "retention_transactional",
  "retention_subscription",
]);

const DEFAULTS = {
  aov_increase_ratio: "0.10",
  aov_coverage: "1",
  reactivation_rate: "0.15",
  purchases_per_reactivated_customer: "1",
  conversion_pp_increase: "0.01",
  appointment_recoverable_share: "0.50",
  expense_reduction_ratio: "0.05",
  automation_share: "0.30",
  marketing_efficiency_ratio: "0.10",
  churn_pp_reduction: "0.02",
  repeat_frequency_increase: "0.25",
};

export type PresetName = "conservative" | "balanced" | "ambitious";

export type Adjustments = {
  aov_increase_ratio: string;
  aov_coverage: string;
  reactivation_rate: string;
  purchases_per_reactivated_customer: string;
  conversion_pp_increase: string;
  appointment_recoverable_share: string;
  expense_reduction_ratio: string;
  automation_share: string;
  marketing_efficiency_ratio: string;
  churn_pp_reduction: string;
  repeat_frequency_increase: string;
  preset: PresetName;
  rampMonths: number;
  confirmDistinctGroups: boolean;
  capacityAppointments: string | null;
};

export type ScenarioLine = {
  opportunityId: string;
  additionalRevenue: string | null;
  directSavings: string | null;
  recoveredCapacity: string | null;
  included: boolean;
  exclusionReason: string | null;
};

export type ScenarioProjection = {
  engine: string;
  currentMonthlyRevenue: string | null;
  projectedMonthlyRevenue: string | null;
  additionalMonthlyRevenue: string | null;
  growthRatio: string | null;
  incrementalGrossProfit: string | null;
  incrementalContribution: string | null;
  directMonthlySavings: string | null;
  recoveredCapacity: string | null;
  annualizedRunRate: string | null;
  twelveMonthCumulativeAdditional: string | null;
  monthlyProjectedRevenue: Array<string | null>;
  lines: ScenarioLine[];
  combined: boolean;
  limitations: string[];
  preset: PresetName;
  rampMonths: number;
};

const SCALE = { conservative: "0.5", balanced: "1", ambitious: "1.5" } as const;

export function adjustmentsForPreset(
  name: PresetName,
  options: {
    rampMonths?: number;
    confirmDistinctGroups?: boolean;
    capacityAppointments?: string | null;
  } = {},
): Adjustments {
  const factor = dec(SCALE[name]);
  const cap = (value: string, limit = "1") => text(min(mul(dec(value), factor), dec(limit)), 4);
  const ramp = options.rampMonths ?? 0;
  return {
    aov_increase_ratio: cap(DEFAULTS.aov_increase_ratio),
    aov_coverage: DEFAULTS.aov_coverage,
    reactivation_rate: cap(DEFAULTS.reactivation_rate),
    purchases_per_reactivated_customer: DEFAULTS.purchases_per_reactivated_customer,
    conversion_pp_increase: cap(DEFAULTS.conversion_pp_increase),
    appointment_recoverable_share: cap(DEFAULTS.appointment_recoverable_share),
    expense_reduction_ratio: cap(DEFAULTS.expense_reduction_ratio),
    automation_share: cap(DEFAULTS.automation_share),
    marketing_efficiency_ratio: cap(DEFAULTS.marketing_efficiency_ratio, "0.9"),
    churn_pp_reduction: cap(DEFAULTS.churn_pp_reduction),
    repeat_frequency_increase: cap(DEFAULTS.repeat_frequency_increase),
    preset: name,
    rampMonths: ramp >= 0 && ramp <= 12 ? ramp : 0,
    confirmDistinctGroups: options.confirmDistinctGroups ?? false,
    capacityAppointments: options.capacityAppointments ?? null,
  };
}

function field(
  record: Record<string, string | null> | null | undefined,
  key: string,
): string | null {
  const value = record?.[key];
  return value == null || value === "" ? null : value;
}

export function phase1Line(
  profile: BusinessProfile,
  id: string,
  transactions: string | null,
  average: string | null,
): ScenarioLine | null {
  const adjustments = adjustmentsForPreset("balanced", {});
  const margin = field(profile.financial, "gross_margin");
  return one(profile, id, adjustments, transactions, average, average, margin, false);
}

export function projectScenario(
  profile: BusinessProfile,
  selected: string[],
  adjustments: Adjustments,
): ScenarioProjection {
  const revenue = field(profile.financial, "monthly_revenue");
  const transactions = field(profile.financial, "monthly_transactions");
  const average = field(profile.financial, "average_order_value");
  const margin = field(profile.financial, "gross_margin");
  const lines = buildLines(profile, selected, adjustments, transactions, average, margin);
  const includedRevenue = lines.filter((line) => line.included && line.additionalRevenue);
  const includedSavings = lines.filter((line) => line.included && line.directSavings);
  const includedCapacity = lines.filter((line) => line.included && line.recoveredCapacity);
  const additional = sumMoney(includedRevenue.map((line) => line.additionalRevenue!));
  const savings = sumMoney(includedSavings.map((line) => line.directSavings!));
  const capacity = sumMoney(includedCapacity.map((line) => line.recoveredCapacity!));
  const combined = additional !== null || savings !== null || capacity !== null;
  let projected: string | null = null;
  let growth: string | null = null;
  if (combined && revenue && additional) {
    projected = text(money(add(dec(revenue), dec(additional))));
    if (dec(revenue) > 0n) {
      growth = text(quant4(div(dec(additional), dec(revenue))), 4);
    }
  } else if (combined && revenue && !additional) {
    projected = text(money(dec(revenue)));
    growth = "0.0000";
  }
  let gross: string | null = null;
  let contribution: string | null = null;
  const limitations = ["scenario_is_not_a_forecast", "revenue_is_not_profit"];
  if (adjustments.confirmDistinctGroups) limitations.push("distinct_groups_confirmed_by_user");
  if (lines.some((line) => line.exclusionReason)) limitations.push("some_levers_excluded");
  if (combined && additional && margin) {
    gross = text(money(mul(dec(additional), dec(margin))));
    const campaign = campaignCost(profile, selected, lines);
    const reactivationIncluded = lines.some(
      (line) => line.opportunityId === "reactivation" && line.included,
    );
    if (campaign === null && selected.includes("reactivation") && reactivationIncluded) {
      contribution = null;
      limitations.push("campaign_cost_unknown");
    } else if (campaign === null) {
      contribution = gross;
    } else {
      contribution = text(money(sub(dec(gross), dec(campaign))));
    }
  }
  const annualized = projected ? text(money(mul(dec(projected), dec("12")))) : null;
  const ramp = rampSeries(projected, additional, adjustments.rampMonths);
  return {
    engine: SCENARIO_ENGINE,
    currentMonthlyRevenue: revenue ? text(money(dec(revenue))) : null,
    projectedMonthlyRevenue: combined ? projected : null,
    additionalMonthlyRevenue: combined ? additional : null,
    growthRatio: combined ? growth : null,
    incrementalGrossProfit: combined ? gross : null,
    incrementalContribution: combined ? contribution : null,
    directMonthlySavings: combined ? savings : null,
    recoveredCapacity: combined ? capacity : null,
    annualizedRunRate: combined ? annualized : null,
    twelveMonthCumulativeAdditional: combined ? ramp.cumulative : null,
    monthlyProjectedRevenue: combined ? ramp.months : Array.from({ length: 12 }, () => null),
    lines,
    combined,
    limitations,
    preset: adjustments.preset,
    rampMonths: adjustments.rampMonths,
  };
}

function quant4(value: bigint): bigint {
  const unit = 10n ** 8n;
  const quotient = value / unit;
  const remainder = value % unit;
  const rounded = remainder * 2n >= unit ? quotient + 1n : quotient;
  return rounded * unit;
}

function sumMoney(values: string[]): string | null {
  if (values.length === 0) return null;
  return text(money(values.reduce((total, value) => add(total, dec(value)), 0n)));
}

function campaignCost(
  profile: BusinessProfile,
  selected: string[],
  lines: ScenarioLine[],
): string | null {
  const included = lines.some((line) => line.opportunityId === "reactivation" && line.included);
  if (!selected.includes("reactivation") || !included) return "0";
  const inactive = field(profile.customers, "inactive_customers");
  const cost = field(profile.customers, "reactivation_cost_per_inactive_customer");
  if (!inactive || !cost) return null;
  return text(mul(dec(inactive), dec(cost)), 2);
}

function buildLines(
  profile: BusinessProfile,
  selected: string[],
  adjustments: Adjustments,
  transactions: string | null,
  average: string | null,
  margin: string | null,
): ScenarioLine[] {
  const chosen = [...new Set(selected)];
  let excludedVolume = false;
  if (chosen.includes("marketing_lower_cac") && chosen.includes("marketing_higher_volume")) {
    chosen.splice(chosen.indexOf("marketing_higher_volume"), 1);
    excludedVolume = true;
  }
  if (chosen.includes("conversion") && chosen.includes("marketing_higher_volume")) {
    chosen.splice(chosen.indexOf("marketing_higher_volume"), 1);
    excludedVolume = true;
  }
  const demand = chosen.filter((id) => DEMAND.has(id));
  const needsConfirm = demand.length > 1 && !adjustments.confirmDistinctGroups;
  const lift = chosen.includes("aov_increase");
  const priced =
    average === null
      ? null
      : lift
        ? text(
            mul(
              dec(average),
              add(
                dec("1"),
                mul(dec(adjustments.aov_coverage), dec(adjustments.aov_increase_ratio)),
              ),
            ),
            8,
          )
        : average;
  const lines: ScenarioLine[] = [];
  if (excludedVolume) {
    lines.push(blank("marketing_higher_volume", "shared_or_exclusive_marketing"));
  }
  for (const id of chosen) {
    const line = one(profile, id, adjustments, transactions, average, priced, margin, lift);
    if (!line) {
      lines.push(blank(id, "missing_inputs"));
      continue;
    }
    if (needsConfirm && DEMAND.has(id)) {
      lines.push({ ...line, included: false, exclusionReason: "demand_groups_not_confirmed" });
      continue;
    }
    lines.push(line);
  }
  return lines;
}

function blank(opportunityId: string, exclusionReason: string): ScenarioLine {
  return {
    opportunityId,
    additionalRevenue: null,
    directSavings: null,
    recoveredCapacity: null,
    included: false,
    exclusionReason,
  };
}

function revenueLine(opportunityId: string, amount: bigint): ScenarioLine {
  return {
    opportunityId,
    additionalRevenue: text(money(amount)),
    directSavings: null,
    recoveredCapacity: null,
    included: true,
    exclusionReason: null,
  };
}

function one(
  profile: BusinessProfile,
  id: string,
  adjustments: Adjustments,
  transactions: string | null,
  average: string | null,
  priced: string | null,
  margin: string | null,
  lift: boolean,
): ScenarioLine | null {
  const financial = profile.financial;
  const customers = profile.customers;
  const order = lift && priced ? priced : average;
  if (id === "aov_increase") {
    if (!transactions || !average) return null;
    return revenueLine(
      id,
      mul(
        mul(mul(dec(transactions), dec(adjustments.aov_coverage)), dec(average)),
        dec(adjustments.aov_increase_ratio),
      ),
    );
  }
  if (id === "reactivation") {
    const inactive = field(customers, "inactive_customers");
    if (!inactive || !order) return null;
    const buyers = mul(dec(inactive), dec(adjustments.reactivation_rate));
    return revenueLine(
      id,
      mul(mul(buyers, dec(adjustments.purchases_per_reactivated_customer)), dec(order)),
    );
  }
  if (id === "conversion") {
    const leads = field(customers, "monthly_leads");
    const rate = field(customers, "lead_to_customer_conversion_rate");
    if (!leads || !rate || !order) return null;
    const next = min(dec("1"), add(dec(rate), dec(adjustments.conversion_pp_increase)));
    const extra = mul(dec(leads), sub(next, dec(rate)));
    return revenueLine(id, mul(extra, dec(order)));
  }
  if (id === "appointment_recovery") {
    const appointments = profile.appointments;
    const scheduled = field(appointments, "monthly_scheduled_appointments");
    const noShow = field(appointments, "no_show_rate");
    if (!scheduled || !noShow) return null;
    const own = field(appointments, "average_appointment_value");
    let visit = own ?? average;
    if (!visit) return null;
    if (lift && !own && priced) visit = priced;
    if (lift && own) {
      visit = text(
        mul(
          dec(own),
          add(dec("1"), mul(dec(adjustments.aov_coverage), dec(adjustments.aov_increase_ratio))),
        ),
        8,
      );
    }
    const noShows = mul(dec(scheduled), dec(noShow));
    const refill = field(appointments, "missed_appointment_refill_rate");
    const open = refill ? mul(noShows, sub(dec("1"), dec(refill))) : noShows;
    const recovered = mul(open, dec(adjustments.appointment_recoverable_share));
    let revenue = mul(recovered, dec(visit));
    if (adjustments.capacityAppointments && recovered > dec(adjustments.capacityAppointments)) {
      revenue = mul(revenue, div(dec(adjustments.capacityAppointments), recovered));
    }
    return revenueLine(id, revenue);
  }
  if (id === "expense_reduction") {
    const fixed = field(financial, "monthly_fixed_operating_expenses");
    if (!fixed) return null;
    return {
      opportunityId: id,
      additionalRevenue: null,
      directSavings: text(money(mul(dec(fixed), dec(adjustments.expense_reduction_ratio)))),
      recoveredCapacity: null,
      included: true,
      exclusionReason: null,
    };
  }
  if (id === "automation") {
    const employees = field(profile.operations, "manual_task_employees");
    const hours = field(profile.operations, "monthly_hours_per_employee");
    const hourly = field(profile.operations, "hourly_employee_cost");
    if (!employees || !hours || !hourly) return null;
    const saved = mul(mul(dec(employees), dec(hours)), dec(adjustments.automation_share));
    return {
      opportunityId: id,
      additionalRevenue: null,
      directSavings: null,
      recoveredCapacity: text(money(mul(saved, dec(hourly)))),
      included: true,
      exclusionReason: null,
    };
  }
  if (id === "marketing_lower_cac") {
    const spend = field(financial, "monthly_marketing_expenses");
    if (!spend) return null;
    return {
      opportunityId: id,
      additionalRevenue: null,
      directSavings: text(money(mul(dec(spend), dec(adjustments.marketing_efficiency_ratio)))),
      recoveredCapacity: null,
      included: true,
      exclusionReason: null,
    };
  }
  if (id === "marketing_higher_volume") {
    const acquired = acquiredCustomers(profile);
    if (!acquired || !order) return null;
    const ratio = dec(adjustments.marketing_efficiency_ratio);
    if (ratio >= dec("1")) return null;
    const extra = mul(dec(acquired), sub(div(dec("1"), sub(dec("1"), ratio)), dec("1")));
    return revenueLine(id, mul(extra, dec(order)));
  }
  if (id === "retention_subscription") {
    const mrr = field(profile.subscription, "monthly_recurring_revenue");
    const churn = field(profile.subscription, "monthly_churn_rate");
    if (!mrr || !churn) return null;
    const improved = max(0n, sub(dec(churn), dec(adjustments.churn_pp_reduction)));
    return revenueLine(id, mul(dec(mrr), sub(dec(churn), improved)));
  }
  if (id === "retention_transactional") {
    const eligible = field(customers, "monthly_active_customers");
    const frequency = field(customers, "repeat_purchase_frequency");
    if (!eligible || !frequency || !order) return null;
    return revenueLine(
      id,
      mul(
        mul(mul(dec(eligible), dec(frequency)), dec(adjustments.repeat_frequency_increase)),
        dec(order),
      ),
    );
  }
  void margin;
  return null;
}

function acquiredCustomers(profile: BusinessProfile): string | null {
  const leads = field(profile.customers, "monthly_leads");
  const rate = field(profile.customers, "lead_to_customer_conversion_rate");
  if (leads && rate) return text(mul(dec(leads), dec(rate)), 8);
  const spend = field(profile.financial, "monthly_marketing_expenses");
  const cac = field(profile.customers, "customer_acquisition_cost");
  if (spend && cac && dec(cac) > 0n) return text(div(dec(spend), dec(cac)), 8);
  return null;
}

function rampSeries(projected: string | null, additional: string | null, rampMonths: number) {
  if (!projected || !additional)
    return { months: Array.from({ length: 12 }, () => null), cumulative: null };
  const current = sub(dec(projected), dec(additional));
  let cumulative = 0n;
  const months: string[] = [];
  for (let index = 1; index <= 12; index += 1) {
    const fraction =
      rampMonths <= 0 ? dec("1") : min(dec("1"), div(dec(String(index)), dec(String(rampMonths))));
    const monthAdditional = mul(dec(additional), fraction);
    cumulative = add(cumulative, monthAdditional);
    months.push(text(money(add(current, monthAdditional))));
  }
  return { months, cumulative: text(money(cumulative)) };
}
