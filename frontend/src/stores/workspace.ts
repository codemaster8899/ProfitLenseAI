import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { emptyValues, type AssessmentValues } from "@/features/assessment/catalog";
import { valuesFromProfile } from "@/features/assessment/hydrate";
import type { BusinessProfile, Narrative, SavedRun } from "@/types/analysis";
import type { DraftScenario, SavedScenario } from "@/types/scenario";
import type { ActionPlanRecord, MarketingDraft } from "@/types/plan";

export type Draft = {
  id: string;
  step: number;
  values: AssessmentValues;
  fictional: boolean;
  createdAt: string;
  updatedAt: string;
  confirmDiscrepancy: boolean;
};

export type Preferences = {
  language: "ru" | "en";
  theme: "dark" | "light";
};

type Workspace = {
  preferences: Preferences;
  draft: Draft | null;
  runs: SavedRun[];
  currentRunId: string | null;
  pending: BusinessProfile | null;
  recovered: string | null;
  scenarios: SavedScenario[];
  compareIds: string[];
  draftScenario: DraftScenario | null;
  plans: ActionPlanRecord[];
  materials: MarketingDraft[];
  setPreferences: (patch: Partial<Preferences>) => void;
  setDraft: (draft: Draft | null) => void;
  patchDraft: (patch: Partial<Draft>) => void;
  setPending: (profile: BusinessProfile | null) => void;
  saveRun: (run: SavedRun) => void;
  attachNarrative: (analysisId: string, narrative: Narrative) => void;
  openRun: (analysisId: string) => void;
  setDraftScenario: (draft: DraftScenario | null) => void;
  saveScenario: (scenario: SavedScenario) => void;
  deleteScenario: (scenarioId: string) => void;
  setCompareIds: (ids: string[]) => void;
  savePlan: (plan: ActionPlanRecord) => void;
  setTaskStatus: (planId: string, taskId: string, status: "open" | "done") => void;
  saveMaterial: (draft: MarketingDraft) => void;
  duplicateRun: (analysisId: string) => Draft | null;
  deleteRun: (analysisId: string) => void;
  clearAll: () => void;
  dismissRecovered: () => void;
};

const initial: Pick<
  Workspace,
  | "preferences"
  | "draft"
  | "runs"
  | "currentRunId"
  | "pending"
  | "recovered"
  | "scenarios"
  | "compareIds"
  | "draftScenario"
  | "plans"
  | "materials"
> = {
  preferences: { language: "ru", theme: "dark" },
  draft: null,
  runs: [],
  currentRunId: null,
  pending: null,
  recovered: null,
  scenarios: [],
  compareIds: [],
  draftScenario: null,
  plans: [],
  materials: [],
};

const storage = {
  getItem: (name: string) => {
    try {
      const raw = localStorage.getItem(name);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { version?: number };
      if (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) {
        localStorage.setItem(`${name}.quarantine`, raw);
        localStorage.removeItem(name);
        sessionStorage.setItem("profitlens.recovered", "incompatible");
        return null;
      }
      const stored = JSON.parse(raw) as { state?: { draft?: unknown } };
      if (stored.state) stored.state.draft = null;
      return JSON.stringify(stored);
    } catch {
      const raw = localStorage.getItem(name);
      if (raw) localStorage.setItem(`${name}.quarantine`, raw);
      localStorage.removeItem(name);
      sessionStorage.setItem("profitlens.recovered", "corrupt");
      return null;
    }
  },
  setItem: (name: string, value: string) => localStorage.setItem(name, value),
  removeItem: (name: string) => localStorage.removeItem(name),
};

export const useWorkspace = create<Workspace>()(
  persist(
    (set, get) => ({
      ...initial,
      recovered: null,
      setPreferences: (patch) => set({ preferences: { ...get().preferences, ...patch } }),
      setDraft: (draft) => set({ draft }),
      patchDraft: (patch) => {
        const current = get().draft;
        if (!current) return;
        set({ draft: { ...current, ...patch, updatedAt: new Date().toISOString() } });
      },
      setPending: (pending) => set({ pending }),
      saveRun: (run) => {
        const previous = get().runs.find((item) => item.analysis.id === run.analysis.id);
        const next = { ...run, narrative: run.narrative ?? previous?.narrative ?? null };
        set({
          runs: [next, ...get().runs.filter((item) => item.analysis.id !== run.analysis.id)],
          currentRunId: run.analysis.id,
          pending: null,
        });
      },
      attachNarrative: (analysisId, narrative) =>
        set({
          runs: get().runs.map((run) =>
            run.analysis.id === analysisId ? { ...run, narrative } : run,
          ),
        }),
      setDraftScenario: (draftScenario) => set({ draftScenario }),
      saveScenario: (scenario) =>
        set({
          scenarios: [scenario, ...get().scenarios.filter((item) => item.id !== scenario.id)].slice(
            0,
            12,
          ),
        }),
      deleteScenario: (scenarioId) =>
        set({
          scenarios: get().scenarios.filter((item) => item.id !== scenarioId),
          compareIds: get().compareIds.filter((id) => id !== scenarioId),
        }),
      setCompareIds: (compareIds) => set({ compareIds: compareIds.slice(0, 3) }),
      openRun: (analysisId) => set({ currentRunId: analysisId }),
      deleteRun: (analysisId) => {
        const removed = get().runs.find((item) => item.analysis.id === analysisId);
        const runs = get().runs.filter((item) => item.analysis.id !== analysisId);
        const profileId = removed?.profile.id;
        const stillUsed = profileId ? runs.some((item) => item.profile.id === profileId) : false;
        set({
          runs,
          currentRunId:
            get().currentRunId === analysisId ? (runs[0]?.analysis.id ?? null) : get().currentRunId,
          scenarios: stillUsed
            ? get().scenarios
            : get().scenarios.filter((item) => item.profileId !== profileId),
          plans: stillUsed
            ? get().plans
            : get().plans.filter((item) => item.profileId !== profileId),
          materials: stillUsed
            ? get().materials
            : get().materials.filter((item) => item.profileId !== profileId),
          draftScenario:
            !stillUsed && get().draftScenario?.profileId === profileId ? null : get().draftScenario,
        });
      },
      savePlan: (plan) =>
        set({
          plans: [plan, ...get().plans.filter((item) => item.profileId !== plan.profileId)].slice(
            0,
            12,
          ),
        }),
      setTaskStatus: (planId, taskId, status) =>
        set({
          plans: get().plans.map((plan) =>
            plan.id === planId
              ? {
                  ...plan,
                  tasks: plan.tasks.map((task) =>
                    task.id === taskId ? { ...task, status } : task,
                  ),
                }
              : plan,
          ),
        }),
      saveMaterial: (draft) =>
        set({
          materials: [
            draft,
            ...get().materials.filter(
              (item) =>
                !(
                  item.profileId === draft.profileId &&
                  item.opportunityId === draft.opportunityId &&
                  item.tone === draft.tone
                ),
            ),
          ].slice(0, 24),
        }),
      duplicateRun: (analysisId) => {
        const run = get().runs.find((item) => item.analysis.id === analysisId);
        if (!run) return null;
        const now = new Date().toISOString();
        const draft = {
          id: crypto.randomUUID(),
          step: 0,
          values: valuesFromProfile(run.profile),
          fictional: run.profile.fictional,
          createdAt: now,
          updatedAt: now,
          confirmDiscrepancy: false,
        };
        set({ draft });
        return draft;
      },
      clearAll: () => {
        sessionStorage.removeItem("profitlens.recovered");
        set({ ...initial });
      },
      dismissRecovered: () => set({ recovered: null }),
    }),
    {
      name: "profitlens.v1",
      version: 3,
      storage: createJSONStorage(() => storage),
      migrate: (persisted, version) => {
        const state = persisted as Workspace;
        const next = { ...state };
        if (version < 2) {
          next.scenarios = [];
          next.compareIds = [];
          next.draftScenario = null;
        }
        if (version < 3) {
          next.plans = [];
          next.materials = [];
        }
        return next;
      },
      partialize: (state) => ({ ...state, draft: null }),
      onRehydrateStorage: () => () => {
        useWorkspace.setState({ draft: null });
        const flag = sessionStorage.getItem("profitlens.recovered");
        if (flag) useWorkspace.setState({ recovered: flag });
      },
    },
  ),
);

export function newDraft(): Draft {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    step: 0,
    values: emptyValues(),
    fictional: false,
    createdAt: now,
    updatedAt: now,
    confirmDiscrepancy: false,
  };
}
