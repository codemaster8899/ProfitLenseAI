import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { i18n } from "@/i18n";
import { ApiError, fetchAnalysisOnce } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";

const stages = [
  "analysis.check",
  "analysis.baseline",
  "analysis.opportunities",
  "analysis.prepare",
] as const;

export function AnalysisPage() {
  const { t } = useTranslation();
  const pending = useWorkspace((state) => state.pending);
  const draft = useWorkspace((state) => state.draft);
  const runs = useWorkspace((state) => state.runs);
  const currentRunId = useWorkspace((state) => state.currentRunId);
  const saveRun = useWorkspace((state) => state.saveRun);
  const current = runs.find((run) => run.analysis.id === currentRunId) ?? null;
  const confirmed = Boolean(draft?.id === pending?.id && draft?.confirmDiscrepancy);
  const [done, setDone] = useState(false);
  const query = useQuery({
    queryKey: ["analysis", pending?.id, pending?.updated_at, confirmed],
    enabled: pending !== null,
    retry: false,
    queryFn: async () => {
      const analysis = await fetchAnalysisOnce(pending!, confirmed);
      setDone(true);
      return analysis;
    },
  });

  useEffect(() => {
    if (!pending || !query.data) return;
    saveRun({ profile: pending, analysis: query.data });
  }, [pending, query.data, saveRun]);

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

  const stage = ready ? 4 : query.isFetching ? 1 : 0;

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
      {ready ? (
        <div className="mt-8" data-testid="analysis-ready">
          <p className="font-medium">{t("analysis.ready")}</p>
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
