import { showsAppointments } from "@/features/assessment/catalog";
import { dec, div, max, money, mul, sub, text } from "@/domain/preview/decimal";
import { phase1Line } from "@/domain/preview/scenario";
import type { Analysis, Baseline, BusinessProfile, Opportunity } from "@/types/analysis";

const GOALS: Record<string, string[]> = {
  aov_increase: ["increase_revenue", "increase_profit"],
  reactivation: ["increase_revenue", "improve_retention"],
  conversion: ["increase_revenue", "attract_customers"],
  appointment_recovery: ["increase_revenue", "increase_profit"],
  expense_reduction: ["increase_profit", "reduce_expenses"],
  automation: ["automate_operations", "reduce_expenses"],
  marketing_lower_cac: ["increase_profit", "reduce_expenses", "attract_customers"],
  marketing_higher_volume: ["increase_revenue", "attract_customers"],
  retention_subscription: ["improve_retention", "increase_revenue", "increase_profit"],
  retention_transactional: ["improve_retention", "increase_revenue", "increase_profit"],
  referrals: ["attract_customers", "increase_revenue"],
};

const CHALLENGES: Record<string, string[]> = {
  aov_increase: ["low_average_order"],
  reactivation: ["customers_rarely_return", "retention_difficulty"],
  conversion: ["low_conversion", "not_enough_new_customers"],
  appointment_recovery: ["cancellations_and_no_shows"],
  expense_reduction: ["high_operating_expenses"],
  automation: ["too_much_manual_work", "not_enough_time"],
  marketing_lower_cac: ["high_advertising_cost"],
  marketing_higher_volume: ["not_enough_new_customers"],
  retention_subscription: ["customers_rarely_return", "retention_difficulty"],
  retention_transactional: ["customers_rarely_return", "retention_difficulty"],
  referrals: ["not_enough_new_customers"],
};

const STRATEGIC = new Set(["retention", "automation", "referrals"]);
const PRACTICES = [
  "crm",
  "loyalty_program",
  "referral_program",
  "automated_reminders",
  "email_or_messenger_marketing",
  "upselling_or_cross_selling",
  "customer_feedback",
  "business_analytics",
  "ai_tools",
  "automated_workflows",
] as const;

type Card = {
  id: string;
  category: string;
  effort: string;
  structural: boolean;
  quantified: boolean;
  revenue: string | null;
  savings: string | null;
  capacity: string | null;
  overlapGroup: string | null;
  overlapPolicy: string | null;
};

export function localBaseline(financial: BusinessProfile["financial"]): Baseline {
  let revenue = present(financial.monthly_revenue);
  let transactions = present(financial.monthly_transactions);
  let average = present(financial.average_order_value);
  const hadRevenue = revenue !== null;
  const hadTransactions = transactions !== null;
  const hadAverage = average !== null;
  const derived: string[] = [];
  const notes: string[] = [];
  const known = [hadRevenue, hadTransactions, hadAverage].filter(Boolean).length;
  if (known === 2) {
    if (!hadRevenue && transactions && average) {
      revenue = text(money(mul(dec(transactions), dec(average))));
      derived.push("monthly_revenue");
      notes.push("derived_monthly_revenue", "rounded_derived_money");
    } else if (!hadAverage && revenue && transactions) {
      if (dec(transactions) === 0n) notes.push("cannot_derive_average_order_value");
      else {
        average = text(money(div(dec(revenue), dec(transactions))));
        derived.push("average_order_value");
        notes.push("derived_average_order_value", "rounded_derived_money");
      }
    } else if (!hadTransactions && revenue && average) {
      if (dec(average) === 0n) notes.push("cannot_derive_monthly_transactions");
      else {
        transactions = text(money(div(dec(revenue), dec(average))));
        derived.push("monthly_transactions");
        notes.push("derived_monthly_transactions", "rounded_derived_money");
      }
    }
  }
  const implied =
    transactions && average ? text(money(mul(dec(transactions), dec(average)))) : null;
  let discrepancy: Baseline["discrepancy"] = null;
  if (hadRevenue && hadTransactions && hadAverage && revenue && implied) {
    const gap = abs(sub(dec(revenue), dec(implied)));
    const floor = max(dec("1"), abs(mul(dec(revenue), dec("0.001"))));
    if (gap > floor) {
      discrepancy = {
        stated_monthly_revenue: revenue,
        implied_monthly_revenue: implied,
        difference: text(money(gap)),
      };
      notes.push("metric_discrepancy");
    }
  }
  const margin = present(financial.gross_margin);
  const variable = present(financial.average_variable_cost_per_transaction);
  let gross: string | null = null;
  if (revenue && margin) {
    if (variable) notes.push("variable_cost_ignored_when_margin_present");
    gross = text(money(mul(dec(revenue), dec(margin))));
  } else if (revenue && variable && transactions) {
    gross = text(money(sub(dec(revenue), mul(dec(variable), dec(transactions)))));
    notes.push("gross_profit_from_variable_cost");
  }
  const fixed = present(financial.monthly_fixed_operating_expenses);
  const marketing = present(financial.monthly_marketing_expenses);
  let operating: string | null = null;
  if (gross && (fixed || marketing)) {
    let total = dec(gross);
    if (fixed) {
      total = sub(total, dec(fixed));
      notes.push("operating_profit_includes_fixed");
    }
    if (marketing) {
      total = sub(total, dec(marketing));
      notes.push("operating_profit_includes_marketing");
    }
    operating = text(money(total));
  }
  return {
    monthly_revenue: published(revenue),
    monthly_transactions: published(transactions),
    average_order_value: published(average),
    revenue_source: hadRevenue
      ? "input"
      : derived.includes("monthly_revenue")
        ? "derived"
        : "missing",
    transactions_source: hadTransactions
      ? "input"
      : derived.includes("monthly_transactions")
        ? "derived"
        : "missing",
    aov_source: hadAverage
      ? "input"
      : derived.includes("average_order_value")
        ? "derived"
        : "missing",
    derived_fields: derived,
    annualized_revenue: revenue ? text(money(mul(dec(revenue), dec("12")))) : null,
    implied_monthly_revenue: implied,
    gross_profit: gross,
    operating_profit: operating,
    discrepancy,
    notes,
  };
}

export function localAnalysis(profile: BusinessProfile): Analysis {
  const baseline = localBaseline(profile.financial);
  const cards = buildCards(profile, baseline).filter((card) => visible(card, profile));
  const scored = cards
    .map((card) => score(card, profile, baseline.monthly_revenue))
    .sort((left, right) => right.priority - left.priority || left.id.localeCompare(right.id));
  const completeness = complete(profile, baseline);
  const yes = PRACTICES.filter((name) => profile.existing_practices[name]).length;
  const quantified = scored.some((card) => card.quantified);
  const ratio = Number(completeness.ratio);
  const status = !baseline.monthly_revenue
    ? "insufficient_data"
    : quantified && ratio >= 0.75 && !baseline.discrepancy
      ? "complete"
      : "partial";
  return {
    id: crypto.randomUUID(),
    business_profile_id: profile.id,
    baseline,
    opportunities: scored,
    data_completeness: completeness,
    assessment_score: {
      score: Math.round((yes / PRACTICES.length) * 100),
      yes_count: yes,
      answered: PRACTICES.length,
      basis: "practices",
      explanation: "practices_not_financial_health",
    },
    status,
    combination_policy: {
      do_not_sum_revenue: true,
      mutually_exclusive: [["marketing_lower_cac", "marketing_higher_volume"]],
      compatible_savings: ["expense_reduction", "marketing_lower_cac"],
      note: "separate_until_phase_2",
    },
    narrative_source: "rules",
    engine_version: "phase1.v1",
    created_at: new Date().toISOString(),
  };
}

function buildCards(profile: BusinessProfile, baseline: Baseline): Card[] {
  const ids = [
    "aov_increase",
    "reactivation",
    "conversion",
    "appointment_recovery",
    "expense_reduction",
    "automation",
    "marketing_lower_cac",
    "marketing_higher_volume",
    "retention_subscription",
    "retention_transactional",
    "referrals",
  ];
  return ids.map((id) => cardFor(id, profile, baseline));
}

function cardFor(id: string, profile: BusinessProfile, baseline: Baseline): Card {
  const category = categoryFor(id);
  if (id === "appointment_recovery" && !appointmentRelevant(profile)) return hidden(id, category);
  if (id === "retention_subscription" && !subscriptionRelevant(profile))
    return hidden(id, category);
  if (id === "referrals" && profile.existing_practices.referral_program)
    return hidden(id, category);
  const line = phase1Line(profile, id, baseline.monthly_transactions, baseline.average_order_value);
  const quantified = Boolean(
    line && (line.additionalRevenue || line.directSavings || line.recoveredCapacity),
  );
  if (
    id === "automation" &&
    !quantified &&
    profile.existing_practices.automated_workflows &&
    !profile.challenges.some(
      (item) => item === "too_much_manual_work" || item === "not_enough_time",
    ) &&
    profile.business_goal !== "automate_operations"
  ) {
    return hidden(id, category);
  }
  const revenue = quantified ? (line?.additionalRevenue ?? null) : null;
  return {
    id,
    category,
    effort: effortFor(id, profile),
    structural: structuralFor(id, profile),
    quantified,
    revenue,
    savings: quantified ? (line?.directSavings ?? null) : null,
    capacity: quantified ? (line?.recoveredCapacity ?? null) : null,
    overlapGroup: quantified
      ? overlap(id)
      : id.startsWith("marketing_")
        ? "marketing_efficiency"
        : null,
    overlapPolicy: id.startsWith("marketing_")
      ? "mutually_exclusive"
      : quantified
        ? "separate"
        : null,
  };
}

function score(card: Card, profile: BusinessProfile, revenue: string | null): Opportunity {
  let points = card.quantified ? 40 : -15;
  points += card.effort === "low" ? 25 : card.effort === "medium" ? 15 : 5;
  const reasons: string[] = [];
  if (GOALS[card.id]?.includes(profile.business_goal)) {
    points += 20;
    reasons.push("goal_match");
  }
  if (profile.challenges.some((item) => CHALLENGES[card.id]?.includes(item))) {
    points += 15;
    reasons.push("challenge_match");
  }
  if (practiceGap(card.id, profile)) {
    points += 10;
    reasons.push("practice_gap");
  }
  if (card.structural) reasons.push("structural");
  if (card.id === "retention_transactional" && profile.customers.returning_customer_rate) {
    reasons.push("returning_rate_present");
  }
  const impact = card.revenue ?? card.savings;
  if (impact && revenue && dec(revenue) > 0n) {
    const ratio = div(dec(impact), dec(revenue));
    if (ratio >= dec("0.05")) points += 20;
    else if (ratio >= dec("0.02")) points += 10;
  }
  const labels: string[] = [];
  if (card.effort === "low" && card.quantified) labels.push("quick_result");
  if (impact && revenue && dec(revenue) > 0n && div(dec(impact), dec(revenue)) >= dec("0.05")) {
    labels.push("high_potential");
  }
  if (!card.quantified) labels.push("needs_data");
  if (
    (card.effort === "high" || STRATEGIC.has(card.category)) &&
    !labels.includes("quick_result")
  ) {
    labels.push("strategic");
  }
  const margin = present(profile.financial.gross_margin);
  const contribution =
    card.revenue && margin && card.id !== "reactivation"
      ? text(money(mul(dec(card.revenue), dec(margin))))
      : null;
  return {
    id: card.id,
    category: card.category,
    title_key: `opportunities.${card.id}.title`,
    description_key: `opportunities.${card.id}.description`,
    applicability: "applicable",
    quantified: card.quantified,
    effort: card.effort,
    priority: points,
    priority_labels: labels,
    relevance_reasons: reasons,
    required_inputs: [],
    available_inputs: [],
    missing_inputs: [],
    calculation_method: card.id,
    assumptions: [],
    steps: [],
    limitations: card.quantified ? ["illustrative_assumption"] : [],
    estimated_additional_revenue: card.revenue,
    estimated_direct_cost_savings: card.savings,
    estimated_incremental_contribution: contribution,
    recovered_capacity_value: card.capacity,
    overlap_group: card.overlapGroup,
    overlap_policy: card.overlapPolicy,
  };
}

function visible(card: Card, profile: BusinessProfile): boolean {
  if (card.id.endsWith("-hidden")) return false;
  if (card.quantified || card.structural) return true;
  if (GOALS[card.id]?.includes(profile.business_goal)) return true;
  if (profile.challenges.some((item) => CHALLENGES[card.id]?.includes(item))) return true;
  return (
    card.id === "retention_transactional" && Boolean(profile.customers.returning_customer_rate)
  );
}

function hidden(id: string, category: string): Card {
  return {
    id: `${id}-hidden`,
    category,
    effort: "medium",
    structural: false,
    quantified: false,
    revenue: null,
    savings: null,
    capacity: null,
    overlapGroup: null,
    overlapPolicy: null,
  };
}

function appointmentRelevant(profile: BusinessProfile): boolean {
  if (showsAppointments(profile.industry)) return true;
  const appointments = profile.appointments;
  if (!appointments) return false;
  return Object.values(appointments).some((value) => value != null && value !== "");
}

function subscriptionRelevant(profile: BusinessProfile): boolean {
  if (profile.business_model === "subscription" || profile.business_model === "mixed") return true;
  if (profile.industry === "subscription_business") return true;
  const subscription = profile.subscription;
  if (!subscription) return false;
  return Object.values(subscription).some((value) => value != null && value !== "");
}

function effortFor(id: string, profile: BusinessProfile): string {
  if (id === "aov_increase") return "low";
  if (id === "reactivation") return profile.existing_practices.crm ? "medium" : "high";
  if (id === "appointment_recovery") {
    return profile.existing_practices.automated_reminders ? "medium" : "low";
  }
  if (id === "expense_reduction" || id === "automation" || id === "retention_transactional")
    return "high";
  if (id === "retention_subscription") return "high";
  return "medium";
}

function structuralFor(id: string, profile: BusinessProfile): boolean {
  if (id === "appointment_recovery" || id === "retention_subscription" || id === "referrals")
    return true;
  if (id === "automation") return !profile.existing_practices.automated_workflows;
  return false;
}

function overlap(id: string): string | null {
  if (id === "marketing_lower_cac" || id === "marketing_higher_volume")
    return "marketing_efficiency";
  if (id === "expense_reduction") return "savings";
  if (
    id === "aov_increase" ||
    id === "reactivation" ||
    id === "conversion" ||
    id === "appointment_recovery" ||
    id === "retention_subscription" ||
    id === "retention_transactional"
  ) {
    return "revenue";
  }
  return null;
}

function practiceGap(id: string, profile: BusinessProfile): boolean {
  const practices = profile.existing_practices;
  const gaps: Record<string, boolean> = {
    aov_increase: !practices.upselling_or_cross_selling,
    reactivation: !practices.crm,
    appointment_recovery: !practices.automated_reminders,
    retention_subscription: !practices.loyalty_program,
    retention_transactional: !practices.loyalty_program,
    automation: !practices.automated_workflows,
    referrals: !practices.referral_program,
    conversion: !practices.business_analytics,
    marketing_lower_cac: !practices.business_analytics,
    marketing_higher_volume: !practices.business_analytics,
  };
  return gaps[id] ?? false;
}

function complete(profile: BusinessProfile, baseline: Baseline) {
  const financial = profile.financial;
  const customers = profile.customers;
  const rows: Array<[string, boolean]> = [
    ["financial.monthly_revenue", baseline.monthly_revenue !== null],
    ["financial.average_order_value", baseline.average_order_value !== null],
    ["financial.monthly_transactions", baseline.monthly_transactions !== null],
    ["financial.gross_margin", present(financial.gross_margin) !== null],
    [
      "financial.monthly_fixed_operating_expenses",
      present(financial.monthly_fixed_operating_expenses) !== null,
    ],
    [
      "financial.monthly_marketing_expenses",
      present(financial.monthly_marketing_expenses) !== null,
    ],
    [
      "financial.average_variable_cost_per_transaction",
      present(financial.average_variable_cost_per_transaction) !== null,
    ],
    ["customers.monthly_active_customers", present(customers.monthly_active_customers) !== null],
    ["customers.returning_customer_rate", present(customers.returning_customer_rate) !== null],
    ["customers.inactive_customers", present(customers.inactive_customers) !== null],
    ["customers.monthly_leads", present(customers.monthly_leads) !== null],
    [
      "customers.lead_to_customer_conversion_rate",
      present(customers.lead_to_customer_conversion_rate) !== null,
    ],
    ["customers.customer_acquisition_cost", present(customers.customer_acquisition_cost) !== null],
    ...PRACTICES.map((name) => [`practices.${name}`, true] as [string, boolean]),
  ];
  if (appointmentRelevant(profile)) {
    const appointments = profile.appointments;
    rows.push(
      [
        "appointments.monthly_scheduled_appointments",
        present(appointments?.monthly_scheduled_appointments) !== null,
      ],
      [
        "appointments.average_appointment_value",
        present(appointments?.average_appointment_value) !== null,
      ],
      ["appointments.no_show_rate", present(appointments?.no_show_rate) !== null],
      [
        "appointments.missed_appointment_refill_rate",
        present(appointments?.missed_appointment_refill_rate) !== null,
      ],
    );
  }
  const filled = rows.filter(([, ok]) => ok).length;
  const ratio = (filled / rows.length).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return {
    ratio: ratio.includes(".") ? ratio : `${ratio}.0`,
    filled,
    applicable: rows.length,
    missing_fields: rows.filter(([, ok]) => !ok).map(([name]) => name),
  };
}

function categoryFor(id: string): string {
  const categories: Record<string, string> = {
    aov_increase: "average_order_value",
    reactivation: "reactivation",
    conversion: "conversion",
    appointment_recovery: "appointment_optimization",
    expense_reduction: "operational_efficiency",
    automation: "automation",
    marketing_lower_cac: "marketing",
    marketing_higher_volume: "customer_acquisition",
    retention_subscription: "retention",
    retention_transactional: "retention",
    referrals: "referrals",
  };
  return categories[id] ?? id;
}

function present(value: string | null | undefined): string | null {
  return value == null || value === "" ? null : value;
}

function published(value: string | null): string | null {
  return value == null ? null : text(money(dec(value)));
}

function abs(value: bigint): bigint {
  return value < 0n ? -value : value;
}
