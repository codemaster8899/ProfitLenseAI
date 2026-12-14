import { adjustmentsForPreset, projectScenario, type Adjustments } from "@/domain/preview/scenario";
import { useWorkspace } from "@/stores/workspace";
import type { Analysis, BusinessProfile } from "@/types/analysis";
import type { DraftScenario, SavedScenario } from "@/types/scenario";

export function defaultDraft(profile: BusinessProfile, analysis: Analysis): DraftScenario {
  return {
    profileId: profile.id,
    selected: analysis.opportunities.filter((item) => item.quantified).map((item) => item.id),
    preset: "balanced",
    rampMonths: 0,
    confirmDistinctGroups: false,
    capacityAppointments: null,
    overrides: {},
  };
}

export function toAdjustments(draft: DraftScenario): Adjustments {
  const base = adjustmentsForPreset(draft.preset, {
    rampMonths: draft.rampMonths,
    confirmDistinctGroups: draft.confirmDistinctGroups,
    capacityAppointments: draft.capacityAppointments,
  });
  return { ...base, ...(draft.overrides as Partial<Adjustments>), preset: draft.preset };
}

export function useDraft(profile: BusinessProfile, analysis: Analysis) {
  const stored = useWorkspace((state) => state.draftScenario);
  const setDraftScenario = useWorkspace((state) => state.setDraftScenario);
  const draft = stored?.profileId === profile.id ? stored : defaultDraft(profile, analysis);
  function update(patch: Partial<DraftScenario>) {
    setDraftScenario({ ...draft, ...patch, profileId: profile.id });
  }
  return { draft, update, projection: projectDraft(profile, draft) };
}

export function projectDraft(profile: BusinessProfile, draft: DraftScenario) {
  return projectScenario(profile, draft.selected, toAdjustments(draft));
}

export function isOutdated(scenario: SavedScenario, profile: BusinessProfile): boolean {
  return scenario.profileId === profile.id && scenario.profileUpdatedAt !== profile.updated_at;
}

export function readinessDimensions(profile: BusinessProfile) {
  const practices = profile.existing_practices;
  const financial = profile.financial;
  const groups: Record<string, boolean[]> = {
    retention: [
      practices.loyalty_program,
      practices.customer_feedback,
      practices.email_or_messenger_marketing,
    ],
    sales: [practices.upselling_or_cross_selling],
    marketing_measurement: [
      practices.business_analytics,
      Boolean(financial.monthly_marketing_expenses),
    ],
    automation: [practices.automated_reminders, practices.automated_workflows, practices.ai_tools],
    financial_visibility: [
      Boolean(financial.monthly_revenue),
      Boolean(financial.average_order_value),
      Boolean(financial.monthly_transactions),
      Boolean(financial.gross_margin),
    ],
  };
  return Object.entries(groups).map(([id, answers]) => {
    const yes = answers.filter(Boolean).length;
    return { id, yes, answered: answers.length, score: Math.round((yes / answers.length) * 100) };
  });
}
