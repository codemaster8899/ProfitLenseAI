export const INDUSTRIES = [
  "restaurant_cafe",
  "beauty_salon",
  "ecommerce",
  "retail",
  "fitness_studio",
  "medical_clinic",
  "education",
  "digital_agency",
  "professional_services",
  "freelancer",
  "subscription_business",
  "other",
] as const;

export const MODELS = ["product", "service", "subscription", "mixed"] as const;

export const EMPLOYEES = ["1", "2_5", "6_15", "16_50", "51_200", "200_plus"] as const;

export const CURRENCIES = ["RUB", "USD", "EUR", "AMD", "KZT"] as const;

export const GOALS = [
  "increase_revenue",
  "increase_profit",
  "attract_customers",
  "improve_retention",
  "reduce_expenses",
  "automate_operations",
] as const;

export const CHALLENGES = [
  "not_enough_new_customers",
  "customers_rarely_return",
  "low_average_order",
  "high_advertising_cost",
  "too_much_manual_work",
  "high_operating_expenses",
  "low_conversion",
  "cancellations_and_no_shows",
  "retention_difficulty",
  "not_enough_time",
  "unsure_where_to_start",
] as const;

export const PRACTICES = [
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

export const APPOINTMENT_INDUSTRIES = [
  "beauty_salon",
  "fitness_studio",
  "medical_clinic",
  "education",
] as const;

export type PracticeId = (typeof PRACTICES)[number];
export type PracticeAnswer = "" | "yes" | "no";

export type AssessmentValues = {
  business_name: string;
  industry: string;
  business_model: string;
  employee_count: string;
  currency: string;
  business_goal: string;
  monthly_revenue: string;
  average_order_value: string;
  monthly_transactions: string;
  gross_margin: string;
  monthly_fixed_operating_expenses: string;
  monthly_marketing_expenses: string;
  average_variable_cost_per_transaction: string;
  monthly_active_customers: string;
  returning_customer_rate: string;
  inactive_customers: string;
  monthly_leads: string;
  lead_to_customer_conversion_rate: string;
  customer_acquisition_cost: string;
  repeat_purchase_frequency: string;
  reactivation_cost_per_inactive_customer: string;
  monthly_scheduled_appointments: string;
  average_appointment_value: string;
  no_show_rate: string;
  missed_appointment_refill_rate: string;
  monthly_recurring_revenue: string;
  active_subscribers: string;
  monthly_churn_rate: string;
  manual_task_employees: string;
  monthly_hours_per_employee: string;
  automatable_share: string;
  hourly_employee_cost: string;
  challenges: string[];
  practices: Record<PracticeId, PracticeAnswer>;
  description: string;
};

export function emptyPractices(): Record<PracticeId, PracticeAnswer> {
  return {
    crm: "",
    loyalty_program: "",
    referral_program: "",
    automated_reminders: "",
    email_or_messenger_marketing: "",
    upselling_or_cross_selling: "",
    customer_feedback: "",
    business_analytics: "",
    ai_tools: "",
    automated_workflows: "",
  };
}

export function emptyValues(): AssessmentValues {
  return {
    business_name: "",
    industry: "",
    business_model: "",
    employee_count: "",
    currency: "RUB",
    business_goal: "",
    monthly_revenue: "",
    average_order_value: "",
    monthly_transactions: "",
    gross_margin: "",
    monthly_fixed_operating_expenses: "",
    monthly_marketing_expenses: "",
    average_variable_cost_per_transaction: "",
    monthly_active_customers: "",
    returning_customer_rate: "",
    inactive_customers: "",
    monthly_leads: "",
    lead_to_customer_conversion_rate: "",
    customer_acquisition_cost: "",
    repeat_purchase_frequency: "",
    reactivation_cost_per_inactive_customer: "",
    monthly_scheduled_appointments: "",
    average_appointment_value: "",
    no_show_rate: "",
    missed_appointment_refill_rate: "",
    monthly_recurring_revenue: "",
    active_subscribers: "",
    monthly_churn_rate: "",
    manual_task_employees: "",
    monthly_hours_per_employee: "",
    automatable_share: "",
    hourly_employee_cost: "",
    challenges: [],
    practices: emptyPractices(),
    description: "",
  };
}

export function showsAppointments(industry: string): boolean {
  return APPOINTMENT_INDUSTRIES.includes(industry as (typeof APPOINTMENT_INDUSTRIES)[number]);
}

export function showsSubscription(model: string, industry: string): boolean {
  return model === "subscription" || model === "mixed" || industry === "subscription_business";
}
