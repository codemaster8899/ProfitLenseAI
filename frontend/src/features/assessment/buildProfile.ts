import {
  PRACTICES,
  showsAppointments,
  showsSubscription,
  type AssessmentValues,
} from "@/features/assessment/catalog";
import { parseLocalizedDecimal, percentToRatio } from "@/lib/numbers";
import type { BusinessProfile, Practices } from "@/types/analysis";

function money(raw: string): string | null {
  return parseLocalizedDecimal(raw);
}

function percent(raw: string): string | null {
  return percentToRatio(raw);
}

export function buildProfile(
  values: AssessmentValues,
  meta: { id: string; fictional: boolean; createdAt: string; updatedAt: string },
): BusinessProfile {
  const practices = {} as Practices;
  for (const id of PRACTICES) {
    practices[id] = values.practices[id] === "yes";
  }
  const appointments = showsAppointments(values.industry)
    ? {
        monthly_scheduled_appointments: money(values.monthly_scheduled_appointments),
        average_appointment_value: money(values.average_appointment_value),
        no_show_rate: percent(values.no_show_rate),
        missed_appointment_refill_rate: percent(values.missed_appointment_refill_rate),
      }
    : null;
  const subscription = showsSubscription(values.business_model, values.industry)
    ? {
        monthly_recurring_revenue: money(values.monthly_recurring_revenue),
        active_subscribers: money(values.active_subscribers),
        monthly_churn_rate: percent(values.monthly_churn_rate),
      }
    : null;
  return {
    id: meta.id,
    business_name: values.business_name.trim() || null,
    industry: values.industry,
    business_model: values.business_model,
    employee_count: values.employee_count,
    currency: values.currency,
    business_goal: values.business_goal,
    financial: {
      monthly_revenue: money(values.monthly_revenue),
      average_order_value: money(values.average_order_value),
      monthly_transactions: money(values.monthly_transactions),
      gross_margin: percent(values.gross_margin),
      monthly_fixed_operating_expenses: money(values.monthly_fixed_operating_expenses),
      monthly_marketing_expenses: money(values.monthly_marketing_expenses),
      average_variable_cost_per_transaction: money(values.average_variable_cost_per_transaction),
      aov_eligible_coverage: null,
    },
    customers: {
      monthly_active_customers: money(values.monthly_active_customers),
      returning_customer_rate: percent(values.returning_customer_rate),
      inactive_customers: money(values.inactive_customers),
      monthly_leads: money(values.monthly_leads),
      lead_to_customer_conversion_rate: percent(values.lead_to_customer_conversion_rate),
      customer_acquisition_cost: money(values.customer_acquisition_cost),
      repeat_purchase_frequency: money(values.repeat_purchase_frequency),
      reactivation_cost_per_inactive_customer: money(
        values.reactivation_cost_per_inactive_customer,
      ),
    },
    appointments,
    subscription,
    operations: {
      manual_task_employees: money(values.manual_task_employees),
      monthly_hours_per_employee: money(values.monthly_hours_per_employee),
      automatable_share: percent(values.automatable_share),
      hourly_employee_cost: money(values.hourly_employee_cost),
    },
    challenges: values.challenges,
    existing_practices: practices,
    description: values.description.trim() || null,
    fictional: meta.fictional,
    created_at: meta.createdAt,
    updated_at: meta.updatedAt,
  };
}
