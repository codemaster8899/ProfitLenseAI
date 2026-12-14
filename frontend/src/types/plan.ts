export type PlanTask = {
  id: string;
  opportunity_id: string;
  week: number;
  title: string;
  description: string;
  priority: string;
  effort: string;
  outcome: string;
  success_metric: string;
  status: "open" | "done";
};

export type ActionPlanRecord = {
  id: string;
  profileId: string;
  profileUpdatedAt: string;
  scenarioSignature: string;
  source: "ai" | "demo" | "rules" | "unavailable";
  errorCode: string | null;
  message: string;
  tasks: PlanTask[];
  generatedAt: string;
};

export type MarketingItem = {
  kind: string;
  title: string;
  body: string;
};

export type MarketingDraft = {
  id: string;
  profileId: string;
  opportunityId: string;
  tone: string;
  source: "ai" | "demo" | "rules" | "unavailable";
  errorCode: string | null;
  message: string;
  items: MarketingItem[];
};
