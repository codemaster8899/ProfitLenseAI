import { localAnalysis, localBaseline } from "@/domain/preview/localEngine";
import { localNarrative } from "@/domain/preview/localNarrative";
import type { Analysis, ApiFailure, Baseline, BusinessProfile, Narrative } from "@/types/analysis";
import type { MarketingItem, PlanTask } from "@/types/plan";

export class ApiError extends Error {
  readonly failure: ApiFailure;

  constructor(failure: ApiFailure) {
    super(failure.message_key);
    this.failure = failure;
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as T | ApiFailure;
  if (!response.ok) {
    const failure = payload as ApiFailure;
    throw new ApiError({
      code: failure.code ?? "request_failed",
      message_key: failure.message_key ?? "errors.request_failed",
      details: failure.details ?? {},
    });
  }
  return payload as T;
}

export async function fetchBaseline(financial: BusinessProfile["financial"]): Promise<Baseline> {
  try {
    return await post<Baseline>("/api/v1/baseline", { financial });
  } catch (error) {
    if (!engineUnreachable(error)) throw error;
    return localBaseline(financial);
  }
}

export async function fetchNarrative(
  profile: BusinessProfile,
  confirmDiscrepancy: boolean,
  language: "ru" | "en",
): Promise<{ analysis: Analysis; narrative: Narrative }> {
  try {
    return await post("/api/v1/narrative", {
      profile,
      confirm_metric_discrepancy: confirmDiscrepancy,
      language,
    });
  } catch {
    return { analysis: localAnalysis(profile), narrative: localNarrative(profile, language) };
  }
}

export type PlanResponse = {
  source: "ai" | "demo" | "rules" | "unavailable";
  error_code: string | null;
  message: string;
  tasks: PlanTask[];
  opportunity_ids: string[];
};

export type ToolkitResponse = {
  source: "ai" | "demo" | "rules" | "unavailable";
  error_code: string | null;
  message: string;
  items: MarketingItem[];
};

export function fetchActionPlan(
  profile: BusinessProfile,
  language: "ru" | "en",
  selected: string[],
  preset: string,
): Promise<PlanResponse> {
  return post("/api/v1/action-plan", { profile, language, selected, preset });
}

export function fetchToolkit(
  profile: BusinessProfile,
  language: "ru" | "en",
  opportunityId: string,
  tone: string,
): Promise<ToolkitResponse> {
  return post("/api/v1/marketing-toolkit", {
    profile,
    language,
    opportunity_id: opportunityId,
    tone,
  });
}

export async function fetchAnalysis(
  profile: BusinessProfile,
  confirmDiscrepancy: boolean,
): Promise<Analysis> {
  try {
    return await post<Analysis>("/api/v1/analysis", {
      profile,
      confirm_metric_discrepancy: confirmDiscrepancy,
    });
  } catch (error) {
    if (!engineUnreachable(error)) throw error;
    return localAnalysis(profile);
  }
}

function engineUnreachable(error: unknown): boolean {
  if (error instanceof ApiError) return error.failure.code === "request_failed";
  return true;
}

const inflight = new Map<string, Promise<Analysis>>();

export function fetchAnalysisOnce(
  profile: BusinessProfile,
  confirmDiscrepancy: boolean,
): Promise<Analysis> {
  const key = `${profile.id}:${profile.updated_at}:${String(confirmDiscrepancy)}`;
  const existing = inflight.get(key);
  if (existing) return existing;
  const promise = fetchAnalysis(profile, confirmDiscrepancy).finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
}
