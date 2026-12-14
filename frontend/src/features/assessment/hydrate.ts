import { PRACTICES, emptyValues, type AssessmentValues } from "@/features/assessment/catalog";
import { ratioToPercent } from "@/lib/numbers";
import type { BusinessProfile } from "@/types/analysis";

function text(value: string | null | undefined): string {
  return value ?? "";
}

function percent(value: string | null | undefined): string {
  return ratioToPercent(value ?? null);
}

export function valuesFromProfile(profile: BusinessProfile): AssessmentValues {
  const values = emptyValues();
  values.business_name = text(profile.business_name);
  values.industry = profile.industry;
  values.business_model = profile.business_model;
  values.employee_count = profile.employee_count;
  values.currency = profile.currency;
  values.business_goal = profile.business_goal;
  values.monthly_revenue = text(profile.financial.monthly_revenue);
  values.average_order_value = text(profile.financial.average_order_value);
  values.monthly_transactions = text(profile.financial.monthly_transactions);
  values.gross_margin = percent(profile.financial.gross_margin);
  values.monthly_fixed_operating_expenses = text(
    profile.financial.monthly_fixed_operating_expenses,
  );
  values.monthly_marketing_expenses = text(profile.financial.monthly_marketing_expenses);
  values.average_variable_cost_per_transaction = text(
    profile.financial.average_variable_cost_per_transaction,
  );
  values.monthly_active_customers = text(profile.customers.monthly_active_customers);
  values.returning_customer_rate = percent(profile.customers.returning_customer_rate);
  values.inactive_customers = text(profile.customers.inactive_customers);
  values.monthly_leads = text(profile.customers.monthly_leads);
  values.lead_to_customer_conversion_rate = percent(
    profile.customers.lead_to_customer_conversion_rate,
  );
  values.customer_acquisition_cost = text(profile.customers.customer_acquisition_cost);
  values.repeat_purchase_frequency = text(profile.customers.repeat_purchase_frequency);
  values.reactivation_cost_per_inactive_customer = text(
    profile.customers.reactivation_cost_per_inactive_customer,
  );
  values.monthly_scheduled_appointments = text(
    profile.appointments?.monthly_scheduled_appointments,
  );
  values.average_appointment_value = text(profile.appointments?.average_appointment_value);
  values.no_show_rate = percent(profile.appointments?.no_show_rate);
  values.missed_appointment_refill_rate = percent(
    profile.appointments?.missed_appointment_refill_rate,
  );
  values.monthly_recurring_revenue = text(profile.subscription?.monthly_recurring_revenue);
  values.active_subscribers = text(profile.subscription?.active_subscribers);
  values.monthly_churn_rate = percent(profile.subscription?.monthly_churn_rate);
  values.manual_task_employees = text(profile.operations.manual_task_employees);
  values.monthly_hours_per_employee = text(profile.operations.monthly_hours_per_employee);
  values.automatable_share = percent(profile.operations.automatable_share);
  values.hourly_employee_cost = text(profile.operations.hourly_employee_cost);
  values.challenges = [...profile.challenges];
  values.description = text(profile.description);
  for (const id of PRACTICES) {
    values.practices[id] = profile.existing_practices[id] ? "yes" : "no";
  }
  return values;
}
