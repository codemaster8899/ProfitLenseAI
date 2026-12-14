import type { PresetName } from "@/domain/preview/scenario";

export type DraftScenario = {
  profileId: string;
  selected: string[];
  preset: PresetName;
  rampMonths: number;
  confirmDistinctGroups: boolean;
  capacityAppointments: string | null;
  overrides: Record<string, string>;
};

export type SavedScenario = DraftScenario & {
  id: string;
  name: string;
  profileUpdatedAt: string;
};
