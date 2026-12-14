import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { formatMoney, formatWhen } from "@/lib/format";
import { useWorkspace } from "@/stores/workspace";

export function HistoryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const language = useWorkspace((state) => state.preferences.language);
  const runs = useWorkspace((state) => state.runs);
  const openRun = useWorkspace((state) => state.openRun);
  const deleteRun = useWorkspace((state) => state.deleteRun);
  const clearAll = useWorkspace((state) => state.clearAll);
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t("history.title")}</h1>
      {runs.length === 0 ? (
        <p className="mt-4 text-muted-foreground">{t("history.empty")}</p>
      ) : (
        <ul className="mt-6 grid gap-3">
          {runs.map((run) => (
            <li key={run.analysis.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">
                    {run.profile.business_name || t(`industries.${run.profile.industry}`)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatWhen(run.analysis.created_at, language)}
                  </p>
                  <p className="money mt-2 text-lg font-semibold">
                    {formatMoney(
                      run.analysis.baseline.monthly_revenue,
                      run.profile.currency,
                      language,
                    )}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    className="h-11"
                    onClick={() => {
                      openRun(run.analysis.id);
                      navigate("/dashboard");
                    }}
                  >
                    {t("history.open")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    data-testid={`history-delete-${run.analysis.id}`}
                    onClick={() => deleteRun(run.analysis.id)}
                  >
                    {t("history.delete")}
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-10 rounded-2xl border border-destructive/30 p-4">
        <p className="text-sm text-muted-foreground">{t("history.clearHint")}</p>
        {confirm ? (
          <div className="mt-3" role="dialog" aria-labelledby="clear-title">
            <p id="clear-title" className="font-medium">
              {t("history.confirm")}
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                type="button"
                variant="destructive"
                className="h-11"
                data-testid="clear-confirm"
                onClick={() => {
                  clearAll();
                  setConfirm(false);
                }}
              >
                {t("history.yes")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setConfirm(false)}
              >
                {t("history.cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="destructive"
            className="mt-3 h-11"
            data-testid="history-clear"
            onClick={() => setConfirm(true)}
          >
            {t("history.clear")}
          </Button>
        )}
      </div>
    </div>
  );
}
