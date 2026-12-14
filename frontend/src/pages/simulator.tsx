import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { BridgeChart, RevenueCompare, YearChart } from "@/features/dashboard/charts";
import { isOutdated, projectDraft, useDraft } from "@/features/dashboard/board";
import { MoneyFigure } from "@/features/dashboard/money-figure";
import { ResultNav } from "@/features/dashboard/result-nav";
import { adjustmentsForPreset, type Adjustments, type PresetName } from "@/domain/preview/scenario";
import { formatMoney, formatPercentRatio } from "@/lib/format";
import { percentToRatio, ratioToPercent } from "@/lib/numbers";
import { useWorkspace } from "@/stores/workspace";
import type { SavedRun } from "@/types/analysis";
import type { SavedScenario } from "@/types/scenario";

const PRESETS: PresetName[] = ["conservative", "balanced", "ambitious"];

const CONTROLS: Record<string, Array<{ key: keyof Adjustments; max: number; percent: boolean }>> = {
  aov_increase: [
    { key: "aov_increase_ratio", max: 30, percent: true },
    { key: "aov_coverage", max: 100, percent: true },
  ],
  reactivation: [
    { key: "reactivation_rate", max: 50, percent: true },
    { key: "purchases_per_reactivated_customer", max: 4, percent: false },
  ],
  conversion: [{ key: "conversion_pp_increase", max: 5, percent: true }],
  appointment_recovery: [{ key: "appointment_recoverable_share", max: 100, percent: true }],
  expense_reduction: [{ key: "expense_reduction_ratio", max: 20, percent: true }],
  automation: [{ key: "automation_share", max: 80, percent: true }],
  marketing_lower_cac: [{ key: "marketing_efficiency_ratio", max: 30, percent: true }],
  marketing_higher_volume: [{ key: "marketing_efficiency_ratio", max: 30, percent: true }],
  retention_subscription: [{ key: "churn_pp_reduction", max: 10, percent: true }],
  retention_transactional: [{ key: "repeat_frequency_increase", max: 50, percent: true }],
};

export function SimulatorPage() {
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
  return <SimulatorBoard run={run} />;
}

function SimulatorBoard({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  const language = useWorkspace((state) => state.preferences.language);
  const scenarios = useWorkspace((state) => state.scenarios);
  const compareIds = useWorkspace((state) => state.compareIds);
  const saveScenario = useWorkspace((state) => state.saveScenario);
  const deleteScenario = useWorkspace((state) => state.deleteScenario);
  const setCompareIds = useWorkspace((state) => state.setCompareIds);
  const { draft, update, projection } = useDraft(run.profile, run.analysis);
  const [name, setName] = useState("");
  const mine = scenarios.filter((item) => item.profileId === run.profile.id);
  const money = (amount: string | null) => formatMoney(amount, run.profile.currency, language);
  const controls = draft.selected.flatMap((id) => CONTROLS[id] ?? []);
  const uniqueControls = controls.filter(
    (control, index) => controls.findIndex((item) => item.key === control.key) === index,
  );
  const impact = [...projection.lines]
    .filter((line) => line.included && line.additionalRevenue)
    .sort((left, right) => Number(right.additionalRevenue) - Number(left.additionalRevenue))[0];

  function save(copy?: SavedScenario) {
    const source = copy ?? {
      ...draft,
      id: crypto.randomUUID(),
      name: name.trim() || t("phase2.presetBalanced"),
      profileUpdatedAt: run.profile.updated_at,
    };
    saveScenario({
      ...source,
      id: copy ? crypto.randomUUID() : source.id,
      name: copy ? `${copy.name} 2` : source.name,
      profileUpdatedAt: copy ? copy.profileUpdatedAt : run.profile.updated_at,
    });
    setName("");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm font-medium text-primary">{t("phase2.simulator")}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t("phase2.simulatorTitle")}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{t("phase2.simulatorLead")}</p>
      <ResultNav />
      <div className="mt-6 flex flex-wrap gap-2">
        {PRESETS.map((preset) => (
          <Button
            key={preset}
            type="button"
            variant={
              draft.preset === preset && Object.keys(draft.overrides).length === 0
                ? "default"
                : "outline"
            }
            className="h-11"
            onClick={() => update({ preset, overrides: {} })}
          >
            {t(`phase2.preset${preset[0]?.toUpperCase()}${preset.slice(1)}`)}
          </Button>
        ))}
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={() =>
            update({
              preset: "balanced",
              overrides: {},
              rampMonths: 0,
              confirmDistinctGroups: false,
              capacityAppointments: null,
            })
          }
        >
          {t("phase2.reset")}
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{t("phase2.presetNote")}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,18rem)_1fr]">
        <div className="grid gap-4">
          {uniqueControls.map((control) => (
            <SliderField
              key={control.key}
              testId={`control-${control.key}`}
              label={t(`assumptions.${control.key}`, control.key)}
              percent={control.percent}
              max={control.max}
              value={String(adjustmentsForValue(draft, control.key))}
              onChange={(next) =>
                update({ overrides: { ...draft.overrides, [control.key]: next } })
              }
            />
          ))}
          {draft.selected.includes("appointment_recovery") ? (
            <label className="grid gap-1 text-sm">
              {t("phase2.capacityLabel")}
              <input
                className="h-11 rounded-md border border-border bg-background px-3"
                inputMode="decimal"
                value={draft.capacityAppointments ?? ""}
                onChange={(event) => update({ capacityAppointments: event.target.value || null })}
              />
            </label>
          ) : null}
          <label className="grid gap-1 text-sm">
            {t("phase2.ramp")}
            <select
              className="h-11 rounded-md border border-border bg-background px-3"
              value={draft.rampMonths}
              onChange={(event) => update({ rampMonths: Number(event.target.value) })}
            >
              <option value={0}>{t("phase2.rampNow")}</option>
              {[1, 3, 6, 12].map((count) => (
                <option key={count} value={count}>
                  {t("phase2.rampMonths", { count })}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={draft.confirmDistinctGroups}
              onChange={(event) => update({ confirmDistinctGroups: event.target.checked })}
            />
            {t("phase2.distinct")}
          </label>
        </div>
        <div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Figure
              label={t("phase2.current")}
              amount={projection.currentMonthlyRevenue}
              currency={run.profile.currency}
              language={language}
            />
            <Figure
              label={t("phase2.projected")}
              amount={projection.projectedMonthlyRevenue}
              currency={run.profile.currency}
              language={language}
            />
            <Figure
              label={t("phase2.additional")}
              amount={projection.additionalMonthlyRevenue}
              currency={run.profile.currency}
              language={language}
              testId="simulator-additional"
            />
            <Figure
              label={t("phase2.growth")}
              text={
                projection.growthRatio ? formatPercentRatio(projection.growthRatio, language) : "—"
              }
            />
            {projection.incrementalGrossProfit ? (
              <Figure
                label={t("phase2.gross")}
                amount={projection.incrementalGrossProfit}
                currency={run.profile.currency}
                language={language}
              />
            ) : null}
            {projection.incrementalContribution ? (
              <Figure
                label={t("phase2.contribution")}
                amount={projection.incrementalContribution}
                currency={run.profile.currency}
                language={language}
              />
            ) : null}
            {projection.directMonthlySavings ? (
              <Figure
                label={t("phase2.savings")}
                amount={projection.directMonthlySavings}
                currency={run.profile.currency}
                language={language}
              />
            ) : null}
            {projection.recoveredCapacity ? (
              <Figure
                label={t("phase2.capacity")}
                amount={projection.recoveredCapacity}
                currency={run.profile.currency}
                language={language}
              />
            ) : null}
            <Figure
              label={t("phase2.annualized")}
              amount={projection.annualizedRunRate}
              currency={run.profile.currency}
              language={language}
            />
            {projection.twelveMonthCumulativeAdditional ? (
              <Figure
                label={t("phase2.cumulative")}
                amount={projection.twelveMonthCumulativeAdditional}
                currency={run.profile.currency}
                language={language}
              />
            ) : null}
          </div>
          <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
            {impact ? (
              <li>
                {t("phase2.insightImpact", {
                  name: t(`opportunities.${impact.opportunityId}.title`),
                })}
              </li>
            ) : null}
            {projection.lines.some((line) => line.exclusionReason) ? (
              <li>{t("phase2.insightOverlap")}</li>
            ) : null}
            {draft.capacityAppointments ? <li>{t("phase2.insightCapacity")}</li> : null}
            {run.analysis.data_completeness.missing_fields.length ? (
              <li>{t("phase2.insightMissing")}</li>
            ) : null}
          </ul>
          <div className="mt-6 grid gap-6">
            <RevenueCompare
              current={projection.currentMonthlyRevenue}
              projected={projection.projectedMonthlyRevenue}
            />
            <BridgeChart lines={projection.lines} />
            <YearChart months={projection.monthlyProjectedRevenue} />
          </div>
        </div>
      </div>
      <section className="mt-10">
        <h2 className="text-xl font-semibold">{t("phase2.save")}</h2>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            className="h-11 rounded-md border border-border bg-background px-3"
            aria-label={t("phase2.name")}
            placeholder={t("phase2.name")}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="button" className="h-11" onClick={() => save()} data-testid="save-scenario">
            {t("phase2.save")}
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{t("phase2.compareLimit")}</p>
        <ul className="mt-4 grid gap-3">
          {mine.map((scenario) => {
            const figures = projectDraft(run.profile, scenario);
            return (
              <li
                key={scenario.id}
                className="rounded-2xl border border-border bg-card p-4"
                data-testid={`saved-${scenario.id}`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{scenario.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {money(figures.projectedMonthlyRevenue)}
                    </p>
                    {isOutdated(scenario, run.profile) ? (
                      <p className="text-sm text-warning">{t("phase2.outdated")}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      onClick={() => update(scenario)}
                    >
                      {t("dashboard.edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      onClick={() => save(scenario)}
                    >
                      {t("phase2.duplicate")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      onClick={() => deleteScenario(scenario.id)}
                    >
                      {t("phase2.delete")}
                    </Button>
                    <label className="flex h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(scenario.id)}
                        onChange={(event) => {
                          const next = event.target.checked
                            ? [...compareIds, scenario.id].slice(0, 3)
                            : compareIds.filter((id) => id !== scenario.id);
                          setCompareIds(next);
                        }}
                      />
                      {t("phase2.compare")}
                    </label>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {compareIds.length > 1 ? (
          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr>
                <th className="py-2">{t("phase2.name")}</th>
                <th>{t("phase2.projected")}</th>
                <th>{t("phase2.additional")}</th>
                <th>{t("phase2.savings")}</th>
              </tr>
            </thead>
            <tbody>
              {mine
                .filter((item) => compareIds.includes(item.id))
                .map((scenario) => {
                  const figures = projectDraft(run.profile, scenario);
                  return (
                    <tr key={scenario.id}>
                      <td className="py-2">{scenario.name}</td>
                      <td>{money(figures.projectedMonthlyRevenue)}</td>
                      <td>{money(figures.additionalMonthlyRevenue)}</td>
                      <td>{money(figures.directMonthlySavings)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        ) : null}
      </section>
    </div>
  );
}

function adjustmentsForValue(
  draft: {
    preset: PresetName;
    overrides: Record<string, string>;
  },
  key: keyof Adjustments,
): string {
  const override = draft.overrides[key];
  if (typeof override === "string") return override;
  const base = adjustmentsForPreset(draft.preset);
  const value = base[key];
  return typeof value === "string" ? value : String(value);
}

function SliderField({
  label,
  value,
  max,
  percent,
  onChange,
  testId,
}: {
  label: string;
  value: string;
  max: number;
  percent: boolean;
  onChange: (value: string) => void;
  testId: string;
}) {
  const shown = percent ? ratioToPercent(value) : value;
  function commit(raw: string) {
    if (!percent) {
      onChange(raw || "0");
      return;
    }
    const ratio = percentToRatio(raw);
    if (ratio) onChange(ratio);
  }
  return (
    <label className="grid gap-2 text-sm">
      <span className="flex items-center justify-between gap-3">
        {label}
        <input
          className="h-11 w-24 rounded-md border border-border bg-background px-2"
          inputMode="decimal"
          value={shown}
          onChange={(event) => commit(event.target.value)}
        />
      </span>
      <input
        type="range"
        data-testid={testId}
        min={0}
        max={max}
        step={percent ? 0.5 : 1}
        value={shown || "0"}
        onChange={(event) => commit(event.target.value)}
      />
    </label>
  );
}

function Figure({
  label,
  amount,
  text,
  currency,
  language,
  testId,
}: {
  label: string;
  amount?: string | null;
  text?: string;
  currency?: string;
  language?: string;
  testId?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4" data-testid={testId}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold">
        {text ??
          (currency && language ? (
            <MoneyFigure amount={amount ?? null} currency={currency} language={language} />
          ) : (
            "—"
          ))}
      </p>
    </div>
  );
}
