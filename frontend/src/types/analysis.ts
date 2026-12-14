export type Assumption = {
  key: string;
  value: string;
  unit: string;
};

export type FormulaStep = {
  key: string;
  value: string;
  unit: string;
  source: string;
};

export type Opportunity = {
  id: string;
  category: string;
  title_key: string;
  description_key: string;
  applicability: string;
  quantified: boolean;
  effort: string;
  priority: number;
  priority_labels: string[];
  relevance_reasons: string[];
  required_inputs: string[];
  available_inputs: string[];
  missing_inputs: string[];
  calculation_method: string;
  assumptions: Assumption[];
  steps: FormulaStep[];
  limitations: string[];
  estimated_additional_revenue: string | null;
  estimated_direct_cost_savings: string | null;
  estimated_incremental_contribution: string | null;
  recovered_capacity_value: string | null;
  overlap_group: string | null;
  overlap_policy: string | null;
};

export type Baseline = {
  monthly_revenue: string | null;
  monthly_transactions: string | null;
  average_order_value: string | null;
  revenue_source: string;
  transactions_source: string;
  aov_source: string;
  derived_fields: string[];
  annualized_revenue: string | null;
  implied_monthly_revenue: string | null;
  gross_profit: string | null;
  operating_profit: string | null;
  discrepancy: {
    stated_monthly_revenue: string;
    implied_monthly_revenue: string;
    difference: string;
  } | null;
  notes: string[];
};

export type Analysis = {
  id: string;
  business_profile_id: string;
  baseline: Baseline;
  opportunities: Opportunity[];
  data_completeness: {
    ratio: string;
    filled: number;
    applicable: number;
    missing_fields: string[];
  };
  assessment_score: {
    score: number | null;
    yes_count: number;
    answered: number;
    basis: string;
    explanation: string;
  };
  status: string;
  combination_policy: {
    do_not_sum_revenue: boolean;
    mutually_exclusive: string[][];
    compatible_savings: string[];
    note: string;
  };
  narrative_source: string;
  engine_version: string;
  created_at: string;
};

export type Practices = {
  crm: boolean;
  loyalty_program: boolean;
  referral_program: boolean;
  automated_reminders: boolean;
  email_or_messenger_marketing: boolean;
  upselling_or_cross_selling: boolean;
  customer_feedback: boolean;
  business_analytics: boolean;
  ai_tools: boolean;
  automated_workflows: boolean;
};

export type BusinessProfile = {
  id: string;
  business_name: string | null;
  industry: string;
  business_model: string;
  employee_count: string;
  currency: string;
  business_goal: string;
  financial: Record<string, string | null>;
  customers: Record<string, string | null>;
  appointments: Record<string, string | null> | null;
  subscription: Record<string, string | null> | null;
  operations: Record<string, string | null>;
  challenges: string[];
  existing_practices: Practices;
  description: string | null;
  fictional: boolean;
  created_at: string;
  updated_at: string;
};

export type ApiFailure = {
  code: string;
  message_key: string;
  details: Record<string, unknown>;
};

export type OpportunityNote = {
  opportunity_id: string;
  explanation: string;
  actions: string[];
  experiment: string;
  success_metric: string;
  risk: string;
};

export type Narrative = {
  source: "ai" | "demo" | "rules" | "unavailable";
  provider: string;
  model: string | null;
  error_code: string | null;
  executive_summary: string;
  strengths: string[];
  challenges: string[];
  opportunity_notes: OpportunityNote[];
  quick_wins: string[];
  strategic: string[];
  recommendations: string[];
  industry_examples: string[];
  experiments: string[];
  success_metrics: string[];
  risks: string[];
  missing_information: string[];
};

export type SavedRun = {
  profile: BusinessProfile;
  analysis: Analysis;
  narrative?: Narrative | null;
};
