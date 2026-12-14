import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { RevenueCompare } from "@/features/dashboard/charts";
import { readinessDimensions, useDraft } from "@/features/dashboard/board";
import { MoneyFigure } from "@/features/dashboard/money-figure";
import { ResultNav } from "@/features/dashboard/result-nav";
import { formatPercentRatio } from "@/lib/format";
import { useWorkspace } from "@/stores/workspace";
import type { SavedRun } from "@/types/analysis";

const SOURCE = {
  ai: "phase2.sourceAi",
  demo: "phase2.sourceDemo",
  rules: "phase2.sourceRules",
  unavailable: "phase2.sourceUnavailable",
} as const;

export function OverviewExtra({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  const language = useWorkspace((state) => state.preferences.language);
  const { projection } = useDraft(run.profile, run.analysis);
  const narrative = run.narrative;
  const source = narrative?.source ?? "rules";
  const separate = projection.lines.some((line) => line.exclusionReason);
  return (
    <section className="mt-8">
      <ResultNav />
      <div className="mt-6 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">{t("phase2.headline")}</h2>
          <Badge variant="secondary">{t(SOURCE[source])}</Badge>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("phase2.estimate")}</p>
        <p className="mt-4 text-4xl font-semibold" data-testid="scenario-additional">
          <MoneyFigure
            amount={projection.additionalMonthlyRevenue}
            currency={run.profile.currency}
            language={language}
          />
        </p>
        {separate ? <p className="mt-3 text-sm text-warning">{t("phase2.separate")}</p> : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Mini
            label={t("phase2.current")}
            amount={projection.currentMonthlyRevenue}
            currency={run.profile.currency}
            language={language}
          />
          <Mini
            label={t("phase2.projected")}
            amount={projection.projectedMonthlyRevenue}
            currency={run.profile.currency}
            language={language}
          />
          {projection.incrementalGrossProfit ? (
            <Mini
              label={t("phase2.gross")}
              amount={projection.incrementalGrossProfit}
              currency={run.profile.currency}
              language={language}
            />
          ) : null}
          {projection.incrementalContribution ? (
            <Mini
              label={t("phase2.contribution")}
              amount={projection.incrementalContribution}
              currency={run.profile.currency}
              language={language}
            />
          ) : null}
          {projection.directMonthlySavings ? (
            <Mini
              label={t("phase2.savings")}
              amount={projection.directMonthlySavings}
              currency={run.profile.currency}
              language={language}
            />
          ) : null}
        </div>
        {projection.growthRatio ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {t("phase2.growth")}: {formatPercentRatio(projection.growthRatio, language)}
          </p>
        ) : null}
      </div>
      {narrative ? (
        <div className="mt-4 rounded-2xl border border-border bg-card p-5">
          <p>{narrative.executive_summary}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <List title={t("phase2.strengths")} items={narrative.strengths} />
            <List title={t("phase2.challenges")} items={narrative.challenges} />
            <List title={t("phase2.firstActions")} items={narrative.recommendations} />
          </div>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">{t("phase2.sourceRules")}</p>
      )}
      <div className="mt-4">
        <h2 className="text-lg font-semibold">{t("phase2.readinessTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("phase2.readinessNote")}</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {readinessDimensions(run.profile).map((item) => (
            <li key={item.id} className="rounded-xl border border-border px-3 py-3 text-sm">
              <span className="flex items-center justify-between">
                {t(`phase2.${item.id}`)}
                <span>{item.score}</span>
              </span>
              <span className="text-muted-foreground">
                {item.yes}/{item.answered}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6">
        <RevenueCompare
          current={projection.currentMonthlyRevenue}
          projected={projection.projectedMonthlyRevenue}
        />
      </div>
    </section>
  );
}

function Mini({
  label,
  amount,
  currency,
  language,
}: {
  label: string;
  amount: string | null;
  currency: string;
  language: string;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold">
        <MoneyFigure amount={amount} currency={currency} language={language} />
      </p>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-2 grid gap-1 text-sm text-muted-foreground">
        {items.slice(0, 3).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
