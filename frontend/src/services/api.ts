import type { Analysis, ApiFailure, Baseline, BusinessProfile, Narrative } from "@/types/analysis";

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

export function fetchBaseline(financial: BusinessProfile["financial"]): Promise<Baseline> {
  return post<Baseline>("/api/v1/baseline", { financial });
}

export function fetchNarrative(
  profile: BusinessProfile,
  confirmDiscrepancy: boolean,
  language: "ru" | "en",
): Promise<{ analysis: Analysis; narrative: Narrative }> {
  return post("/api/v1/narrative", {
    profile,
    confirm_metric_discrepancy: confirmDiscrepancy,
    language,
  });
}

export function fetchAnalysis(
  profile: BusinessProfile,
  confirmDiscrepancy: boolean,
): Promise<Analysis> {
  return post<Analysis>("/api/v1/analysis", {
    profile,
    confirm_metric_discrepancy: confirmDiscrepancy,
  });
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
