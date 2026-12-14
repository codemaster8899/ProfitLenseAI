import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ResultNav } from "@/features/dashboard/result-nav";
import { useDraft } from "@/features/dashboard/board";
import { formatMoney } from "@/lib/format";
import { decimalToNumber } from "@/lib/numbers";
import { useWorkspace } from "@/stores/workspace";
import type { Opportunity, SavedRun } from "@/types/analysis";

export function OpportunitiesPage() {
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
  return <OpportunityBoard run={run} />;
}

function OpportunityBoard({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  const language = useWorkspace((state) => state.preferences.language);
  const [category, setCategory] = useState("all");
  const [effort, setEffort] = useState("all");
  const [priority, setPriority] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const { draft, update } = useDraft(run.profile, run.analysis);
  const money = (amount: string | null) => formatMoney(amount, run.profile.currency, language);
  const visible = run.analysis.opportunities.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (effort !== "all" && item.effort !== effort) return false;
    if (priority !== "all" && !item.priority_labels.includes(priority)) return false;
    return true;
  });
  const quantified = visible.filter((item) => item.quantified && amountOf(item));
  const plain = visible.filter((item) => !item.quantified || !amountOf(item));
  const selected = run.analysis.opportunities.find((item) => item.id === openId) ?? null;
  const note = run.narrative?.opportunity_notes.find((item) => item.opportunity_id === openId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold">{t("phase2.opportunities")}</h1>
      <ResultNav />
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Filter
          label={t("phase2.filterCategory")}
          value={category}
          onChange={setCategory}
          options={["all", ...new Set(run.analysis.opportunities.map((item) => item.category))]}
          translate={(value) =>
            value === "all" ? t("phase2.all") : t(`phase2.categories.${value}`, value)
          }
        />
        <Filter
          label={t("phase2.filterEffort")}
          value={effort}
          onChange={setEffort}
          options={["all", "low", "medium", "high"]}
          translate={(value) => (value === "all" ? t("phase2.all") : t(`effort.${value}`))}
        />
        <Filter
          label={t("phase2.filterPriority")}
          value={priority}
          onChange={setPriority}
          options={["all", "quick_result", "high_potential", "needs_data", "strategic"]}
          translate={(value) => (value === "all" ? t("phase2.all") : t(`labels.${value}`))}
        />
      </div>
      <OpportunityMap items={quantified} onOpen={setOpenId} money={money} />
      <div className="mt-8 grid gap-3">
        {quantified.map((item) => (
          <OpportunityCard
            key={item.id}
            item={item}
            money={money}
            selected={draft.selected.includes(item.id)}
            note={
              run.narrative?.opportunity_notes.find((entry) => entry.opportunity_id === item.id)
                ?.explanation
            }
            onOpen={() => setOpenId(item.id)}
            onToggle={() =>
              update({
                selected: draft.selected.includes(item.id)
                  ? draft.selected.filter((id) => id !== item.id)
                  : [...draft.selected, item.id],
              })
            }
          />
        ))}
      </div>
      {plain.length ? (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">{t("phase2.unquantified")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("phase2.unquantifiedNote")}</p>
          <div className="mt-4 grid gap-3">
            {plain.map((item) => (
              <OpportunityCard
                key={item.id}
                item={item}
                money={money}
                selected={draft.selected.includes(item.id)}
                note={undefined}
                onOpen={() => setOpenId(item.id)}
                onToggle={() =>
                  update({
                    selected: draft.selected.includes(item.id)
                      ? draft.selected.filter((id) => id !== item.id)
                      : [...draft.selected, item.id],
                  })
                }
              />
            ))}
          </div>
        </section>
      ) : null}
      <Sheet open={selected !== null} onOpenChange={(open) => !open && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle>{t(selected.title_key)}</SheetTitle>
                <SheetDescription>{t(selected.description_key)}</SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4 pb-8 text-sm">
                <p>
                  {t("phase2.why")}:{" "}
                  {selected.relevance_reasons
                    .map((reason) => t(`relevance.${reason}`, reason))
                    .join(" ")}
                </p>
                <p>
                  {t("phase2.formula")}:{" "}
                  {t(`methods.${selected.calculation_method}`, selected.calculation_method)}
                </p>
                <p>
                  {money(amountOf(selected))}
                  {selected.estimated_direct_cost_savings
                    ? ` · ${t("phase2.savings")} ${money(selected.estimated_direct_cost_savings)}`
                    : ""}
                  {selected.estimated_incremental_contribution
                    ? ` · ${t("phase2.contribution")} ${money(selected.estimated_incremental_contribution)}`
                    : ""}
                </p>
                {note ? (
                  <>
                    <p>{note.explanation}</p>
                    <p>
                      {t("phase2.examples")}: {note.experiment}
                    </p>
                    <p>
                      {t("phase2.metrics")}: {note.success_metric}
                    </p>
                    <p>
                      {t("phase2.risks")}: {note.risk}
                    </p>
                  </>
                ) : null}
                {selected.missing_inputs.length ? (
                  <p>
                    {t("phase2.missing")}: {selected.missing_inputs.join(", ")}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function amountOf(item: Opportunity): string | null {
  return (
    item.estimated_additional_revenue ??
    item.estimated_direct_cost_savings ??
    item.recovered_capacity_value
  );
}

function OpportunityMap({
  items,
  onOpen,
  money,
}: {
  items: Opportunity[];
  onOpen: (id: string) => void;
  money: (amount: string | null) => string;
}) {
  const { t } = useTranslation();
  const max = Math.max(...items.map((item) => decimalToNumber(amountOf(item)) ?? 0), 1);
  const points = useMemo(
    () =>
      items.map((item) => {
        const effort = item.effort === "low" ? 22 : item.effort === "high" ? 78 : 50;
        const impact = ((decimalToNumber(amountOf(item)) ?? 0) / max) * 70 + 12;
        return { item, x: effort, y: 88 - impact };
      }),
    [items, max],
  );
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">{t("phase2.mapTitle")}</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("phase2.mapNote")}</p>
      <div className="relative mt-4 h-80 rounded-2xl border border-border bg-card">
        <span className="absolute left-4 top-4 text-xs text-muted-foreground">
          {t("phase2.quickWins")}
        </span>
        <span className="absolute right-4 top-4 text-xs text-muted-foreground">
          {t("phase2.strategicZone")}
        </span>
        <span className="absolute bottom-4 left-4 text-xs text-muted-foreground">
          {t("phase2.later")}
        </span>
        <span className="absolute bottom-4 right-4 text-xs text-muted-foreground">
          {t("phase2.investigate")}
        </span>
        {points.map(({ item, x, y }) => (
          <button
            key={item.id}
            type="button"
            className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary bg-primary/15 text-xs"
            style={{ left: `${x}%`, top: `${y}%` }}
            onClick={() => onOpen(item.id)}
            aria-label={`${t(item.title_key)} ${money(amountOf(item))}`}
          >
            {t(item.title_key).slice(0, 1)}
          </button>
        ))}
      </div>
    </section>
  );
}

function OpportunityCard({
  item,
  money,
  selected,
  note,
  onOpen,
  onToggle,
}: {
  item: Opportunity;
  money: (amount: string | null) => string;
  selected: boolean;
  note: string | undefined;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <article
      className="rounded-2xl border border-border bg-card p-4"
      data-testid={`opportunity-card-${item.id}`}
    >
      <p className="text-xs text-muted-foreground">
        {t(`phase2.categories.${item.category}`, item.category)}
      </p>
      <h3 className="mt-1 font-semibold">{t(item.title_key)}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{t(item.description_key)}</p>
      {note ? <p className="mt-2 text-sm">{note}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Badge variant="outline">{t(`effort.${item.effort}`)}</Badge>
        {item.priority_labels.map((label) => (
          <Badge key={label} variant="secondary">
            {t(`labels.${label}`)}
          </Badge>
        ))}
      </div>
      <p className="money mt-3 text-2xl font-semibold">
        {amountOf(item) ? money(amountOf(item)) : t("labels.needs_data")}
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" className="h-11" onClick={onOpen}>
          {t("phase2.more")}
        </Button>
        <Button
          type="button"
          className="h-11"
          onClick={onToggle}
          data-testid={`scenario-toggle-${item.id}`}
        >
          {selected ? t("phase2.remove") : t("phase2.add")}
        </Button>
      </div>
    </article>
  );
}

function Filter({
  label,
  value,
  options,
  onChange,
  translate,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  translate: (value: string) => string;
}) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <select
        className="h-11 rounded-md border border-border bg-background px-3"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {translate(option)}
          </option>
        ))}
      </select>
    </label>
  );
}
