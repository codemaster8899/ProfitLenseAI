import { z } from "zod";

import { PRACTICES } from "@/features/assessment/catalog";
import { decimalToNumber, parseLocalizedDecimal, percentToRatio } from "@/lib/numbers";

const money = z
  .string()
  .refine((value) => value.trim() === "" || parseLocalizedDecimal(value) !== null, {
    message: "invalidNumber",
  });

const percent = z.string().refine(
  (value) => {
    if (value.trim() === "") return true;
    const ratio = percentToRatio(value);
    const numeric = decimalToNumber(ratio);
    return numeric !== null && numeric <= 1;
  },
  { message: "percentRange" },
);

const practice = z.enum(["", "yes", "no"]);

const practiceShape = Object.fromEntries(PRACTICES.map((id) => [id, practice])) as Record<
  (typeof PRACTICES)[number],
  typeof practice
>;

export const assessmentSchema = z.object({
  business_name: z.string().max(120),
  industry: z.string(),
  business_model: z.string(),
  employee_count: z.string(),
  currency: z.string(),
  business_goal: z.string(),
  monthly_revenue: money,
  average_order_value: money,
  monthly_transactions: money,
  gross_margin: percent,
  monthly_fixed_operating_expenses: money,
  monthly_marketing_expenses: money,
  average_variable_cost_per_transaction: money,
  monthly_active_customers: money,
  returning_customer_rate: percent,
  inactive_customers: money,
  monthly_leads: money,
  lead_to_customer_conversion_rate: percent,
  customer_acquisition_cost: money,
  repeat_purchase_frequency: money,
  reactivation_cost_per_inactive_customer: money,
  monthly_scheduled_appointments: money,
  average_appointment_value: money,
  no_show_rate: percent,
  missed_appointment_refill_rate: percent,
  monthly_recurring_revenue: money,
  active_subscribers: money,
  monthly_churn_rate: percent,
  manual_task_employees: money,
  monthly_hours_per_employee: money,
  automatable_share: percent,
  hourly_employee_cost: money,
  challenges: z.array(z.string()),
  practices: z.object(practiceShape),
  description: z.string().max(500, { message: "tooLong" }),
});

export type AssessmentSchema = z.infer<typeof assessmentSchema>;
