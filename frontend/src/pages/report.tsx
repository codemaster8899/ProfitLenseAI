import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { useDraft } from "@/features/dashboard/board";
import { ResultNav } from "@/features/dashboard/result-nav";
import { formatPercentRatio } from "@/lib/format";
import {
  privateChoices,
  publicReport,
  shareMessage,
  type ShareChoices,
} from "@/features/report/privacy";
import { useWorkspace } from "@/stores/workspace";
import type { SavedRun } from "@/types/analysis";

export function ReportPage() {
  const { t } = useTranslation();
  const runs = useWorkspace((state) => state.runs);
  const currentRunId = useWorkspace((state) => state.currentRunId);
  const run = runs.find((item) => item.analysis.id === currentRunId) ?? null;
  if (!run) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-semibold">{t("dashboard.emptyTitle")}</h1>
        <Button asChild className="mt-6 h-11">
          <Link to="/assessment">{t("dashboard.fresh")}</Link>
        </Button>
      </div>
    );
  }
  return <ReportBoard run={run} />;
}

function ReportBoard({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  const language = useWorkspace((state) => state.preferences.language);
  const plans = useWorkspace((state) => state.plans);
  const { draft, projection } = useDraft(run.profile, run.analysis);
  const [choices, setChoices] = useState<ShareChoices>(privateChoices);
  const [notice, setNotice] = useState<string | null>(null);
  const report = publicReport(run.profile, run.analysis, projection, choices);
  const plan = plans.find((item) => item.profileId === run.profile.id) ?? null;
  const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;
  const growthLabel = report.growth ? formatPercentRatio(report.growth, language) : null;
  const message = shareMessage(report, appUrl, growthLabel);

  function toggle(key: keyof ShareChoices) {
    setChoices((current) => ({ ...current, [key]: !current[key] }));
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "ProfitLens AI", text: message, url: appUrl });
        return;
      } catch {
        setNotice(t("phase3.shareFallback"));
      }
    } else {
      setNotice(t("phase3.shareFallback"));
    }
    await navigator.clipboard.writeText(message);
  }

  function downloadImage() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const context = canvas.getContext("2d");
    if (!context) {
      setNotice(t("phase3.imageFailed"));
      return;
    }
    context.fillStyle = "#14122b";
    context.fillRect(0, 0, 1080, 1080);
    context.fillStyle = "#d8d4ff";
    context.font = "600 42px sans-serif";
    context.fillText("ProfitLens AI", 80, 160);
    context.fillStyle = "#f7f5ff";
    context.font = "600 64px sans-serif";
    const headline = `Я нашёл ${report.opportunityCount} точек роста своего бизнеса с ProfitLens AI.`;
    wrap(context, headline, 80, 320, 920, 78);
    context.font = "400 36px sans-serif";
    context.fillStyle = "#c8c4e8";
    wrap(context, "А какой потенциал роста есть у вашего бизнеса?", 80, 620, 920, 48);
    if (report.name) wrap(context, report.name, 80, 760, 920, 42);
    if (growthLabel && report.growth) wrap(context, growthLabel, 80, 830, 920, 42);
    context.fillStyle = "#9b94d6";
    context.font = "400 28px sans-serif";
    context.fillText(appUrl, 80, 980);
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "profitlens-share.png";
    link.click();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("phase3.reportTitle")}</h1>
      <p className="mt-2 text-muted-foreground">{t("phase3.reportLead")}</p>
      <ResultNav />
      <fieldset className="mt-6 grid gap-2 print:hidden">
        <Choice
          label={t("phase3.includeName")}
          checked={choices.name}
          onChange={() => toggle("name")}
          testId="share-name"
        />
        <Choice
          label={t("phase3.includeRevenue")}
          checked={choices.revenue}
          onChange={() => toggle("revenue")}
          testId="share-revenue"
        />
        <Choice
          label={t("phase3.includeProfit")}
          checked={choices.profit}
          onChange={() => toggle("profit")}
        />
        <Choice
          label={t("phase3.includeCustomers")}
          checked={choices.customers}
          onChange={() => toggle("customers")}
        />
        <Choice
          label={t("phase3.includeGrowth")}
          checked={choices.growth}
          onChange={() => toggle("growth")}
        />
      </fieldset>
      <article
        className="report-sheet mt-6 rounded-2xl border border-border bg-card p-6"
        data-testid="report-preview"
      >
        <p className="text-sm text-muted-foreground">{t("phase3.preview")}</p>
        <h2 className="mt-3 text-2xl font-semibold">ProfitLens AI</h2>
        {report.name ? (
          <p className="mt-2 font-medium" data-testid="report-name">
            {report.name}
          </p>
        ) : null}
        <p className="mt-4 text-lg">
          {t("phase3.opportunities")}: {report.opportunityCount}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("phase3.scenario")}:{" "}
          {t(`phase2.preset${draft.preset[0]?.toUpperCase()}${draft.preset.slice(1)}`)}
        </p>
        {report.revenue ? <p className="mt-2">{report.revenue}</p> : null}
        {report.grossProfit ? (
          <p>
            {t("phase2.gross")}: {report.grossProfit}
          </p>
        ) : null}
        {report.contribution ? (
          <p>
            {t("phase2.contribution")}: {report.contribution}
          </p>
        ) : null}
        {report.savings ? (
          <p>
            {t("phase2.savings")}: {report.savings}
          </p>
        ) : null}
        {report.customers ? <p>{report.customers}</p> : null}
        {growthLabel && report.growth ? <p>{growthLabel}</p> : null}
        <h3 className="mt-6 font-medium">{t("phase3.next")}</h3>
        <ul className="mt-2 grid gap-1 text-sm">
          {(plan?.tasks ?? []).slice(0, 4).map((task) => (
            <li key={task.id}>{task.title}</li>
          ))}
          {report.steps.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
        {report.assumptions.length ? (
          <>
            <h3 className="mt-4 font-medium">{t("phase3.assumptions")}</h3>
            <ul className="mt-2 text-sm text-muted-foreground">
              {report.assumptions.map((item) => (
                <li key={item}>{t(`limitations.${item}`, item)}</li>
              ))}
            </ul>
          </>
        ) : null}
      </article>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap print:hidden">
        <Button type="button" className="h-11" onClick={() => window.print()}>
          {t("phase3.print")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={downloadImage}
          data-testid="share-image"
        >
          {t("phase3.image")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={() => void navigator.clipboard.writeText(message)}
          data-testid="copy-share"
        >
          {t("phase3.copyMessage")}
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => void share()}>
          {t("phase3.share")}
        </Button>
      </div>
      {notice ? <p className="mt-3 text-sm text-muted-foreground">{notice}</p> : null}
    </div>
  );
}

function Choice({
  label,
  checked,
  onChange,
  testId,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  testId?: string;
}) {
  return (
    <label className="flex h-11 items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={onChange} data-testid={testId} />
      {label}
    </label>
  );
}

function wrap(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  line: number,
) {
  const words = text.split(" ");
  let row = "";
  let top = y;
  for (const word of words) {
    const next = row ? `${row} ${word}` : word;
    if (context.measureText(next).width > width) {
      context.fillText(row, x, top);
      row = word;
      top += line;
    } else {
      row = next;
    }
  }
  if (row) context.fillText(row, x, top);
}
