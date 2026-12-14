import { describe, expect, it } from "vitest";

import type { BusinessProfile } from "@/types/analysis";

import { adjustmentsForPreset, projectScenario } from "./scenario";

const practices = {
  crm: false,
  loyalty_program: false,
  referral_program: false,
  automated_reminders: false,
  email_or_messenger_marketing: false,
  upselling_or_cross_selling: false,
  customer_feedback: false,
  business_analytics: false,
  ai_tools: false,
  automated_workflows: false,
};

function business(patch: Partial<BusinessProfile> = {}): BusinessProfile {
  return {
    id: "profile-1",
    business_name: "Test",
    industry: "retail",
    business_model: "product",
    employee_count: "solo",
    currency: "RUB",
    business_goal: "increase_revenue",
    financial: {},
    customers: {},
    appointments: null,
    subscription: null,
    operations: {},
    challenges: [],
    existing_practices: practices,
    description: null,
    fictional: false,
    created_at: "2026-01-15T09:00:00Z",
    updated_at: "2026-01-15T09:00:00Z",
    ...patch,
  };
}

const salon = business({
  industry: "beauty_salon",
  financial: {
    monthly_revenue: "1000000",
    average_order_value: "2500",
    monthly_transactions: "400",
    gross_margin: "0.60",
    monthly_marketing_expenses: "80000",
  },
  customers: { inactive_customers: "260", returning_customer_rate: "0.35" },
  appointments: { monthly_scheduled_appointments: "450", no_show_rate: "0.08" },
});

describe("combined scenarios", () => {
  it("prices extra purchases at the lifted ticket", () => {
    const result = projectScenario(
      salon,
      ["aov_increase", "reactivation"],
      adjustmentsForPreset("balanced", { confirmDistinctGroups: true }),
    );
    const reactivation = result.lines.find((line) => line.opportunityId === "reactivation");
    expect(reactivation?.additionalRevenue).toBe("107250.00");
    expect(result.additionalMonthlyRevenue).toBe("207250.00");
    expect(result.incrementalContribution).toBeNull();
  });

  it("keeps a single ticket lift and annualizes the steady month", () => {
    const result = projectScenario(salon, ["aov_increase"], adjustmentsForPreset("balanced"));
    expect(result.additionalMonthlyRevenue).toBe("100000.00");
    expect(result.projectedMonthlyRevenue).toBe("1100000.00");
    expect(result.incrementalGrossProfit).toBe("60000.00");
    expect(result.annualizedRunRate).toBe("13200000.00");
  });

  it("does not add overlapping demand until the user confirms", () => {
    const result = projectScenario(
      salon,
      ["aov_increase", "reactivation", "appointment_recovery"],
      adjustmentsForPreset("balanced"),
    );
    expect(result.additionalMonthlyRevenue).toBe("100000.00");
    expect(
      result.lines.some((line) => line.exclusionReason === "demand_groups_not_confirmed"),
    ).toBe(true);
  });

  it("caps recovered appointments", () => {
    const result = projectScenario(
      salon,
      ["appointment_recovery"],
      adjustmentsForPreset("balanced", { capacityAppointments: "9" }),
    );
    expect(result.lines[0]?.additionalRevenue).toBe("22500.00");
  });

  it("ramps without changing the annualized run rate", () => {
    const result = projectScenario(
      salon,
      ["aov_increase"],
      adjustmentsForPreset("balanced", { rampMonths: 3 }),
    );
    expect(result.monthlyProjectedRevenue[0]).toBe("1033333.33");
    expect(result.monthlyProjectedRevenue[2]).toBe("1100000.00");
    expect(result.annualizedRunRate).toBe("13200000.00");
    expect(result.twelveMonthCumulativeAdditional).toBe("1100000.00");
  });

  it("leaves profit empty when the margin is unknown", () => {
    const result = projectScenario(
      business({
        financial: {
          monthly_revenue: "100000",
          average_order_value: "100",
          monthly_transactions: "1000",
        },
      }),
      ["aov_increase"],
      adjustmentsForPreset("conservative"),
    );
    expect(result.additionalMonthlyRevenue).toBe("5000.00");
    expect(result.incrementalGrossProfit).toBeNull();
  });
});
