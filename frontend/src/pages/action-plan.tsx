import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDraft } from "@/features/dashboard/board";
import { ResultNav } from "@/features/dashboard/result-nav";
import { localDemoPlan, localDemoToolkit, scenarioSignature } from "@/features/plan/local";
import { fetchActionPlan, fetchToolkit } from "@/services/api";
import { useWorkspace } from "@/stores/workspace";
import type { SavedRun } from "@/types/analysis";
import type { MarketingItem } from "@/types/plan";

const TONES = ["friendly", "professional", "premium", "informal"] as const;

export function ActionPlanPage() {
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
  return <PlanBoard run={run} />;
}

function PlanBoard({ run }: { run: SavedRun }) {
  const { t } = useTranslation();
  const language = useWorkspace((state) => state.preferences.language);
  const plans = useWorkspace((state) => state.plans);
  const materials = useWorkspace((state) => state.materials);
  const savePlan = useWorkspace((state) => state.savePlan);
  const setTaskStatus = useWorkspace((state) => state.setTaskStatus);
  const saveMaterial = useWorkspace((state) => state.saveMaterial);
  const scenarios = useWorkspace((state) => state.scenarios);
  const setDraftScenario = useWorkspace((state) => state.setDraftScenario);
  const { draft } = useDraft(run.profile, run.analysis);
  const plan = plans.find((item) => item.profileId === run.profile.id) ?? null;
  const signature = scenarioSignature(draft);
  const outdated = plan
    ? plan.scenarioSignature !== signature || plan.profileUpdatedAt !== run.profile.updated_at
    : false;
  const [week, setWeek] = useState("all");
  const [priority, setPriority] = useState("all");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tone, setTone] = useState<(typeof TONES)[number]>("friendly");
  const [opportunityId, setOpportunityId] = useState(draft.selected[0] ?? "");
  const [notice, setNotice] = useState<string | null>(null);
  const material = materials.find(
    (item) =>
      item.profileId === run.profile.id &&
      item.opportunityId === opportunityId &&
      item.tone === tone,
  );
  const [edits, setEdits] = useState<Record<string, string>>({});
  const visible = (plan?.tasks ?? []).filter((task) => {
    if (week !== "all" && String(task.week) !== week) return false;
    if (priority !== "all" && task.priority !== priority) return false;
    return true;
  });
  const done = plan?.tasks.filter((task) => task.status === "done").length ?? 0;
  const total = plan?.tasks.length ?? 0;

  async function generate(force: boolean) {
    if (plan && plan.tasks.some((task) => task.status === "done") && !force) {
      setConfirm(true);
      return;
    }
    setConfirm(false);
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetchActionPlan(run.profile, language, draft.selected, draft.preset);
      savePlan({
        id: crypto.randomUUID(),
        profileId: run.profile.id,
        profileUpdatedAt: run.profile.updated_at,
        scenarioSignature: signature,
        source: response.source,
        errorCode: response.error_code,
        message: response.message,
        tasks: response.tasks.map((task) => ({ ...task, status: "open" })),
        generatedAt: new Date().toISOString(),
      });
    } catch {
      if (run.profile.fictional) {
        savePlan(localDemoPlan(run.profile.id, run.profile.updated_at, draft));
      } else {
        setNotice(t("phase3.sourceUnavailable"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function prepareCopy() {
    if (!opportunityId) return;
    setBusy(true);
    try {
      const response = await fetchToolkit(run.profile, language, opportunityId, tone);
      saveMaterial({
        id: crypto.randomUUID(),
        profileId: run.profile.id,
        opportunityId,
        tone,
        source: response.source,
        errorCode: response.error_code,
        message: response.message,
        items: response.items,
      });
      setEdits(Object.fromEntries(response.items.map((item) => [item.kind, item.body])));
    } catch {
      if (run.profile.fictional) {
        const local = localDemoToolkit(run.profile.id, opportunityId, tone);
        saveMaterial(local);
        setEdits(Object.fromEntries(local.items.map((item) => [item.kind, item.body])));
      } else {
        setNotice(t("phase3.sourceUnavailable"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("phase3.planTitle")}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{t("phase3.planLead")}</p>
      <ResultNav />
      <div className="mt-4 flex flex-wrap gap-2">
        {scenarios
          .filter((item) => item.profileId === run.profile.id)
          .map((scenario) => (
            <Button
              key={scenario.id}
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setDraftScenario(scenario)}
            >
              {scenario.name}
            </Button>
          ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          className="h-11"
          disabled={busy}
          onClick={() => void generate(false)}
          data-testid="build-plan"
        >
          {plan ? t("phase3.regenerate") : t("phase3.generate")}
        </Button>
        {plan ? <Badge variant="secondary">{t(sourceKey(plan.source))}</Badge> : null}
        {total ? (
          <p className="self-center text-sm">{t("phase3.progress", { done, total })}</p>
        ) : null}
      </div>
      {outdated ? <p className="mt-3 text-sm text-warning">{t("phase3.outdatedPlan")}</p> : null}
      {plan?.message ? <p className="mt-3 text-sm text-muted-foreground">{plan.message}</p> : null}
      {notice ? <p className="mt-3 text-sm text-destructive">{notice}</p> : null}
      {confirm ? (
        <div
          className="mt-4 rounded-2xl border border-border p-4"
          role="dialog"
          aria-labelledby="replace-plan"
        >
          <p id="replace-plan">{t("phase3.replaceAsk")}</p>
          <div className="mt-3 flex gap-2">
            <Button type="button" className="h-11" onClick={() => void generate(true)}>
              {t("phase3.replaceYes")}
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
      ) : null}
      {plan && total > 0 ? (
        <>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary"
              style={{ width: `${total ? (done / total) * 100 : 0}%` }}
            />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <select
              className="h-11 rounded-md border border-border bg-background px-3"
              value={week}
              onChange={(event) => setWeek(event.target.value)}
              aria-label={t("phase3.week", { count: 1 })}
            >
              <option value="all">{t("phase3.allWeeks")}</option>
              {[1, 2, 3, 4].map((item) => (
                <option key={item} value={item}>
                  {t("phase3.week", { count: item })}
                </option>
              ))}
            </select>
            <select
              className="h-11 rounded-md border border-border bg-background px-3"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              aria-label={t("phase2.filterPriority")}
            >
              <option value="all">{t("phase3.allPriorities")}</option>
              <option value="high">{t("phase3.priorityHigh")}</option>
              <option value="medium">{t("phase3.priorityMedium")}</option>
              <option value="low">{t("phase3.priorityLow")}</option>
            </select>
          </div>
          <ul className="mt-4 grid gap-3">
            {visible.map((task) => (
              <li key={task.id} className="rounded-2xl border border-border bg-card p-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5"
                    checked={task.status === "done"}
                    data-testid={`task-${task.id}`}
                    onChange={(event) =>
                      setTaskStatus(plan.id, task.id, event.target.checked ? "done" : "open")
                    }
                  />
                  <span>
                    <span className="font-medium">{task.title}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {t("phase3.week", { count: task.week })}
                    </span>
                  </span>
                </label>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer">{t("phase2.more")}</summary>
                  <p className="mt-2">{task.description}</p>
                  <p className="mt-2 text-muted-foreground">
                    {t("phase3.outcome")}: {task.outcome}
                  </p>
                  <p className="text-muted-foreground">
                    {t("phase3.metric")}: {task.success_metric}
                  </p>
                </details>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">{t("phase3.emptyPlan")}</p>
      )}
      <section className="mt-10">
        <h2 className="text-xl font-semibold">{t("phase3.toolkit")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("phase3.editHint")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">
            {t("phase2.opportunities")}
            <select
              className="h-11 rounded-md border border-border bg-background px-3"
              value={opportunityId}
              onChange={(event) => setOpportunityId(event.target.value)}
            >
              {draft.selected.map((id) => (
                <option key={id} value={id}>
                  {t(`opportunities.${id}.title`)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            {t("phase3.tone")}
            <select
              className="h-11 rounded-md border border-border bg-background px-3"
              value={tone}
              onChange={(event) => setTone(event.target.value as (typeof TONES)[number])}
            >
              {TONES.map((item) => (
                <option key={item} value={item}>
                  {t(toneKey(item))}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Button
          type="button"
          className="mt-3 h-11"
          disabled={busy || !opportunityId}
          onClick={() => void prepareCopy()}
          data-testid="build-copy"
        >
          {t("phase3.generateCopy")}
        </Button>
        {material?.source ? (
          <Badge className="ms-3" variant="secondary">
            {t(sourceKey(material.source))}
          </Badge>
        ) : null}
        {material?.message ? <p className="mt-3 text-sm">{material.message}</p> : null}
        <div className="mt-4 grid gap-3">
          {(material?.items ?? []).map((item) => (
            <DraftCard
              key={item.kind}
              item={item}
              value={edits[item.kind] ?? item.body}
              onChange={(value) => {
                setEdits((current) => ({ ...current, [item.kind]: value }));
                if (!material) return;
                saveMaterial({
                  ...material,
                  items: material.items.map((entry) =>
                    entry.kind === item.kind ? { ...entry, body: value } : entry,
                  ),
                });
              }}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function DraftCard({
  item,
  value,
  onChange,
}: {
  item: MarketingItem;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <label className="grid gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
      {item.title}
      <textarea
        className="min-h-24 rounded-md border border-border bg-background p-3"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <Button
        type="button"
        variant="outline"
        className="h-11"
        data-testid={`copy-${item.kind}`}
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => {
            setCopied(true);
          });
        }}
      >
        {copied ? t("phase3.copied") : t("phase3.copy")}
      </Button>
    </label>
  );
}

function sourceKey(source: string): string {
  if (source === "ai") return "phase3.sourceAi";
  if (source === "demo") return "phase3.sourceDemo";
  return "phase3.sourceUnavailable";
}

function toneKey(tone: string): string {
  if (tone === "professional") return "phase3.toneProfessional";
  if (tone === "premium") return "phase3.tonePremium";
  if (tone === "informal") return "phase3.toneInformal";
  return "phase3.toneFriendly";
}
