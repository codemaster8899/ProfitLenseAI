import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { emptyValues, type AssessmentValues } from "@/features/assessment/catalog";
import type { BusinessProfile, SavedRun } from "@/types/analysis";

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
  setPreferences: (patch: Partial<Preferences>) => void;
  setDraft: (draft: Draft | null) => void;
  patchDraft: (patch: Partial<Draft>) => void;
  setPending: (profile: BusinessProfile | null) => void;
  saveRun: (run: SavedRun) => void;
  openRun: (analysisId: string) => void;
  deleteRun: (analysisId: string) => void;
  clearAll: () => void;
  dismissRecovered: () => void;
};

const initial: Pick<
  Workspace,
  "preferences" | "draft" | "runs" | "currentRunId" | "pending" | "recovered"
> = {
  preferences: { language: "ru", theme: "dark" },
  draft: null,
  runs: [],
  currentRunId: null,
  pending: null,
  recovered: null,
};

const storage = {
  getItem: (name: string) => {
    try {
      const raw = localStorage.getItem(name);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { version?: number };
      if (parsed.version !== 1) {
        localStorage.setItem(`${name}.quarantine`, raw);
        localStorage.removeItem(name);
        sessionStorage.setItem("profitlens.recovered", "incompatible");
        return null;
      }
      return raw;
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
      saveRun: (run) =>
        set({
          runs: [run, ...get().runs.filter((item) => item.analysis.id !== run.analysis.id)],
          currentRunId: run.analysis.id,
          pending: null,
        }),
      openRun: (analysisId) => set({ currentRunId: analysisId }),
      deleteRun: (analysisId) => {
        const runs = get().runs.filter((item) => item.analysis.id !== analysisId);
        set({
          runs,
          currentRunId:
            get().currentRunId === analysisId ? (runs[0]?.analysis.id ?? null) : get().currentRunId,
        });
      },
      clearAll: () => {
        sessionStorage.removeItem("profitlens.recovered");
        set({ ...initial });
      },
      dismissRecovered: () => set({ recovered: null }),
    }),
    {
      name: "profitlens.v1",
      version: 1,
      storage: createJSONStorage(() => storage),
      onRehydrateStorage: () => () => {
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
