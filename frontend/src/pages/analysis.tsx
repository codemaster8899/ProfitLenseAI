import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { i18n } from "@/i18n";
import { ApiError, fetchAnalysisOnce, fetchNarrative } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import type { BusinessProfile } from "@/types/analysis";

const stages = [
  "analysis.check",
  "analysis.baseline",
  "analysis.opportunities",
  "analysisNarrative",
  "analysis.prepare",
] as const;

export function AnalysisPage() {
  const { t } = useTranslation();
  const pending = useWorkspace((state) => state.pending);
  const draft = useWorkspace((state) => state.draft);
  const runs = useWorkspace((state) => state.runs);
  const currentRunId = useWorkspace((state) => state.currentRunId);
  const saveRun = useWorkspace((state) => state.saveRun);
  const attachNarrative = useWorkspace((state) => state.attachNarrative);
  const language = useWorkspace((state) => state.preferences.language);
  const current = runs.find((run) => run.analysis.id === currentRunId) ?? null;
  const confirmed = Boolean(draft?.id === pending?.id && draft?.confirmDiscrepancy);
  const [done, setDone] = useState(false);
  const [subject, setSubject] = useState<BusinessProfile | null>(null);
  const query = useQuery({
    queryKey: ["analysis", pending?.id, pending?.updated_at, confirmed],
    enabled: pending !== null,
    retry: false,
    queryFn: async () => {
      const profile = pending!;
      setSubject(profile);
      const analysis = await fetchAnalysisOnce(profile, confirmed);
      setDone(true);
      return analysis;
    },
  });

  useEffect(() => {
    if (!pending || !query.data) return;
    saveRun({ profile: pending, analysis: query.data });
  }, [pending, query.data, saveRun]);

  const narrative = useQuery({
    queryKey: ["narrative", subject?.id, subject?.updated_at, language, confirmed],
    enabled: subject !== null && (done || query.isSuccess),
    retry: false,
    queryFn: async () => {
      const result = await fetchNarrative(subject!, confirmed, language);
      if (query.data) attachNarrative(query.data.id, result.narrative);
      return result;
    },
  });

  const failed = query.error instanceof Error ? query.error : null;
  const ready = done || query.isSuccess;

  if (!pending && !done) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-3xl font-semibold">
          {current ? t("analysis.ready") : t("analysis.empty")}
        </h1>
        <p className="mt-3 text-muted-foreground">{t("analysis.rules")}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {current ? (
            <Button asChild className="h-11">
              <Link to="/dashboard">{t("analysis.open")}</Link>
            </Button>
          ) : (
            <Button asChild className="h-11">
              <Link to="/assessment">{t("analysis.start")}</Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  const narrativeSettled = narrative.isSuccess || narrative.isError;
  const stage = !ready ? (query.isFetching ? 1 : 0) : narrativeSettled ? 5 : 3;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{t("analysis.title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("analysis.rules")}</p>
      <ol className="mt-8 grid gap-3" aria-live="polite">
        {stages.map((key, index) => {
          const done = stage > index;
          const active = stage === index && !failed;
          return (
            <li
              key={key}
              className={`rounded-xl border px-4 py-4 text-sm ${done ? "border-positive/40 bg-positive/10" : "border-border"} ${active ? "border-primary" : ""}`}
            >
              {t(key)}
            </li>
          );
        })}
      </ol>
      {narrative.isError ? (
        <div className="mt-6" role="alert" data-testid="narrative-error">
          <p className="text-sm text-destructive">{t("phase2.sourceUnavailable")}</p>
          <Button type="button" className="mt-3 h-11" onClick={() => void narrative.refetch()}>
            {t("phase2.retryNarrative")}
          </Button>
        </div>
      ) : null}
      {ready ? (
        <div className="mt-8" data-testid="analysis-ready">
          <p className="font-medium">{t("analysis.ready")}</p>
          {narrative.data ? (
            <p className="mt-2 text-sm text-muted-foreground" data-testid="narrative-source">
              {t(
                narrative.data.narrative.source === "demo"
                  ? "phase2.sourceDemo"
                  : narrative.data.narrative.source === "ai"
                    ? "phase2.sourceAi"
                    : narrative.data.narrative.source === "unavailable"
                      ? "phase2.sourceUnavailable"
                      : "phase2.sourceRules",
              )}
            </p>
          ) : null}
          <Button asChild className="mt-4 h-11">
            <Link to="/dashboard">{t("analysis.open")}</Link>
          </Button>
        </div>
      ) : null}
      {failed ? (
        <div className="mt-6" role="alert">
          <p className="text-sm text-destructive">
            {failed instanceof ApiError
              ? i18n.t(failed.failure.message_key)
              : t("errors.request_failed")}
          </p>
          <Button type="button" className="mt-3 h-11" onClick={() => void query.refetch()}>
            {t("analysis.retry")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
