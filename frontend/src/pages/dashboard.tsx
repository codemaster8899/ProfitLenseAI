import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { valuesFromProfile } from "@/features/assessment/hydrate";
import { chartRows, hasMutuallyExclusivePair } from "@/features/dashboard/chartRows";
import { OverviewExtra } from "@/features/dashboard/overview-extra";
import { formatCount, formatMoney, formatPercentRatio, formatWhen } from "@/lib/format";
import { decimalToNumber } from "@/lib/numbers";
import { newDraft, useWorkspace } from "@/stores/workspace";
import type { Opportunity } from "@/types/analysis";

export function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const language = useWorkspace((state) => state.preferences.language);
  const runs = useWorkspace((state) => state.runs);
  const currentRunId = useWorkspace((state) => state.currentRunId);
  const setDraft = useWorkspace((state) => state.setDraft);
  const run = runs.find((item) => item.analysis.id === currentRunId) ?? null;
  const [openId, setOpenId] = useState<string | null>(null);

  if (!run) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-semibold">{t("dashboard.emptyTitle")}</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">{t("dashboard.emptyText")}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button asChild className="h-11">
            <Link to="/assessment">{t("dashboard.fresh")}</Link>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link to="/demo">{t("nav.demo")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { profile, analysis } = run;
  const currency = profile.currency;
  const money = (amount: string | null) => formatMoney(amount, currency, language);
  const selected = analysis.opportunities.find((item) => item.id === openId) ?? null;
  const rows = chartRows(analysis.opportunities);
  const chartData = rows.map((row) => ({
    id: row.id,
    name: t(row.labelKey),
    amount: decimalToNumber(row.amount) ?? 0,
    kind: row.kind,
  }));
  const statusKey =
    analysis.status === "complete"
      ? "dashboard.complete"
      : analysis.status === "insufficient_data"
        ? "dashboard.insufficient"
        : "dashboard.partial";

  function edit() {
    setDraft({
      id: profile.id,
      step: 0,
      values: valuesFromProfile(profile),
      fictional: profile.fictional,
      createdAt: profile.created_at,
      updatedAt: new Date().toISOString(),
      confirmDiscrepancy: false,
    });
    navigate("/assessment");
  }

  function startNew() {
    setDraft(newDraft());
    navigate("/assessment");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm font-medium text-primary">{t("dashboard.eyebrow")}</p>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {profile.business_name || t(`industries.${profile.industry}`)}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {formatWhen(analysis.created_at, language)} · {t(statusKey)} · {t("dashboard.rules")}
          </p>
          {profile.fictional ? (
            <Badge className="mt-3" variant="secondary">
              {t("dashboard.fictional")}
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" className="h-11" onClick={edit}>
            {t("dashboard.edit")}
          </Button>
          <Button type="button" className="h-11" onClick={startNew}>
            {t("dashboard.fresh")}
          </Button>
        </div>
      </div>

      <OverviewExtra run={run} />

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          testId="dashboard-revenue"
          label={t("dashboard.revenue")}
          value={money(analysis.baseline.monthly_revenue)}
          note={sourceNote(analysis.baseline.revenue_source, t)}
        />
        <Metric label={t("dashboard.annual")} value={money(analysis.baseline.annualized_revenue)} />
        <Metric
          label={t("dashboard.aov")}
          value={money(analysis.baseline.average_order_value)}
          note={sourceNote(analysis.baseline.aov_source, t)}
        />
        <Metric
          label={t("dashboard.transactions")}
          value={formatCount(analysis.baseline.monthly_transactions, language)}
          note={sourceNote(analysis.baseline.transactions_source, t)}
        />
        {analysis.baseline.gross_profit ? (
          <Metric label={t("dashboard.gross")} value={money(analysis.baseline.gross_profit)} />
        ) : null}
        <Metric
          label={t("dashboard.opportunities")}
          value={String(analysis.opportunities.length)}
        />
        <Metric
          label={t("dashboard.completeness")}
          value={formatPercentRatio(analysis.data_completeness.ratio, language)}
          note={`${String(analysis.data_completeness.filled)}/${String(analysis.data_completeness.applicable)}`}
        />
        <Metric
          label={t("dashboard.score")}
          value={
            analysis.assessment_score.score === null ? "—" : String(analysis.assessment_score.score)
          }
          note={t("dashboard.scoreHint")}
        />
      </div>

      {analysis.baseline.notes.length ? (
        <ul className="mt-4 grid gap-1 text-sm text-muted-foreground">
          {analysis.baseline.notes.map((note) => (
            <li key={note}>{t(`notes.${note}`)}</li>
          ))}
        </ul>
      ) : null}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">{t("dashboard.chartTitle")}</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          {t("dashboard.chartSummary")}
        </p>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("dashboard.noTotal")}</p>
        {hasMutuallyExclusivePair(analysis.opportunities) ? (
          <p className="mt-2 text-sm text-warning">{t("dashboard.exclusive")}</p>
        ) : null}
        {chartData.length ? (
          <div className="mt-4 h-96 rounded-2xl border border-border bg-card p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={210} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => money(String(value))} />
                <Bar dataKey="amount" fill="var(--primary)" radius={6} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
        <ul className="sr-only">
          {rows.map((row) => (
            <li key={row.id}>
              {t(row.labelKey)} {money(row.amount)}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 grid gap-3">
        {analysis.opportunities.map((opportunity) => {
          const head = headline(opportunity);
          return (
            <article
              key={opportunity.id}
              className="rounded-2xl border border-border bg-card p-4"
              data-testid={`opportunity-${opportunity.id}`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-semibold">{t(opportunity.title_key)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t(opportunity.description_key)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge variant="outline">{t(`effort.${opportunity.effort}`)}</Badge>
                    {opportunity.priority_labels.map((label) => (
                      <Badge key={label} variant="secondary">
                        {t(`labels.${label}`)}
                      </Badge>
                    ))}
                  </div>
                </div>
                <p className="money text-2xl font-semibold">
                  {head.amount ? money(head.amount) : t(`labels.needs_data`)}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="mt-4 h-11"
                onClick={() => setOpenId(opportunity.id)}
              >
                {t("dashboard.details")}
              </Button>
            </article>
          );
        })}
      </section>

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setOpenId(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle>{t(selected.title_key)}</SheetTitle>
                <SheetDescription>{t(selected.description_key)}</SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4 pb-6 text-sm">
                <p>{t(`effort.${selected.effort}`)}</p>
                <p>{t("dashboard.notProfit")}</p>
                {selected.estimated_incremental_contribution ? (
                  <p>
                    {t("dashboard.contribution")}:{" "}
                    {money(selected.estimated_incremental_contribution)}
                  </p>
                ) : null}
                {selected.assumptions.length ? (
                  <div>
                    <h3 className="font-medium">{t("dashboard.assumptions")}</h3>
                    <ul className="mt-2 grid gap-1 text-muted-foreground">
                      {selected.assumptions.map((item) => (
                        <li key={item.key}>
                          {t(`assumptions.${item.key}`)}: {item.value}{" "}
                          {item.unit === "pp" ? t("units.pp") : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {selected.steps.length ? (
                  <div>
                    <h3 className="font-medium">{t("dashboard.steps")}</h3>
                    <ol className="mt-2 grid gap-1 text-muted-foreground">
                      {selected.steps.map((step) => (
                        <li key={`${step.key}-${step.source}`}>
                          {t(`steps.${step.key}`)}: {step.value} ({t(`sources.${step.source}`)})
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
                {selected.limitations.length ? (
                  <div>
                    <h3 className="font-medium">{t("dashboard.limitations")}</h3>
                    <ul className="mt-2 grid gap-1 text-muted-foreground">
                      {selected.limitations.map((code) => (
                        <li key={code}>{t(`limitations.${code}`)}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {selected.missing_inputs.length ? (
                  <div>
                    <h3 className="font-medium">{t("dashboard.missing")}</h3>
                    <ul className="mt-2 grid gap-1 text-muted-foreground">
                      {selected.missing_inputs.map((field) => (
                        <li key={field}>{labelForField(field, t)}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Metric({
  label,
  value,
  note,
  testId,
}: {
  label: string;
  value: string;
  note?: string;
  testId?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4" data-testid={testId}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="money mt-2 text-2xl font-semibold">{value}</p>
      {note ? <p className="mt-1 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}

function sourceNote(source: string, t: (key: string) => string): string | undefined {
  if (source === "derived") return t("dashboard.derived");
  return undefined;
}

function headline(opportunity: Opportunity): { amount: string | null } {
  return {
    amount:
      opportunity.estimated_additional_revenue ??
      opportunity.estimated_direct_cost_savings ??
      opportunity.recovered_capacity_value,
  };
}

function labelForField(field: string, t: (key: string) => string): string {
  const key = field.replaceAll(".", ".");
  const translated = t(`fields.${key}`);
  return translated === `fields.${key}` ? field : translated;
}
