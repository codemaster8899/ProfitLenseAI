import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";

import { ChoiceGrid } from "@/components/choice-grid";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  CHALLENGES,
  CURRENCIES,
  EMPLOYEES,
  GOALS,
  INDUSTRIES,
  MODELS,
  PRACTICES,
  showsAppointments,
  showsSubscription,
  type AssessmentValues,
} from "@/features/assessment/catalog";
import { buildProfile } from "@/features/assessment/buildProfile";
import { newDraft, useWorkspace, type Draft } from "@/stores/workspace";
import { formatMoney } from "@/lib/format";
import { assessmentSchema } from "@/schemas/assessment";
import { ApiError, fetchBaseline } from "@/services/api";
import type { Baseline } from "@/types/analysis";

const STEP_FIELDS: (keyof AssessmentValues)[][] = [
  ["business_name", "industry", "business_model", "employee_count", "currency", "business_goal"],
  [
    "monthly_revenue",
    "average_order_value",
    "monthly_transactions",
    "gross_margin",
    "monthly_fixed_operating_expenses",
    "monthly_marketing_expenses",
    "average_variable_cost_per_transaction",
  ],
  [
    "monthly_active_customers",
    "returning_customer_rate",
    "inactive_customers",
    "monthly_leads",
    "lead_to_customer_conversion_rate",
    "customer_acquisition_cost",
    "repeat_purchase_frequency",
    "reactivation_cost_per_inactive_customer",
    "monthly_scheduled_appointments",
    "average_appointment_value",
    "no_show_rate",
    "missed_appointment_refill_rate",
    "monthly_recurring_revenue",
    "active_subscribers",
    "monthly_churn_rate",
    "manual_task_employees",
    "monthly_hours_per_employee",
    "automatable_share",
    "hourly_employee_cost",
  ],
  ["description", "challenges"],
  ["practices"],
];

function profileReady(values: AssessmentValues): boolean {
  return Boolean(
    values.industry &&
    values.business_model &&
    values.employee_count &&
    values.currency &&
    values.business_goal,
  );
}

export function AssessmentPage() {
  const navigate = useNavigate();
  const draft = useWorkspace((state) => state.draft);
  const setDraft = useWorkspace((state) => state.setDraft);
  const patchDraft = useWorkspace((state) => state.patchDraft);
  const setPending = useWorkspace((state) => state.setPending);
  const language = useWorkspace((state) => state.preferences.language);
  const { t: translate } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const [stepError, setStepError] = useState("");
  const [baseline, setBaseline] = useState<Baseline | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!draft) setDraft(newDraft());
  }, [draft, setDraft]);

  if (!draft) return null;
  return (
    <AssessmentForm
      key={draft.id}
      draft={draft}
      language={language}
      heading={heading}
      stepError={stepError}
      setStepError={setStepError}
      baseline={baseline}
      setBaseline={setBaseline}
      busy={busy}
      setBusy={setBusy}
      patchDraft={patchDraft}
      setPending={setPending}
      navigate={navigate}
      translate={translate}
    />
  );
}

type FormProps = {
  draft: Draft;
  language: string;
  heading: RefObject<HTMLHeadingElement | null>;
  stepError: string;
  setStepError: (value: string) => void;
  baseline: Baseline | null;
  setBaseline: (value: Baseline | null) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
  patchDraft: (patch: Partial<Draft>) => void;
  setPending: (profile: ReturnType<typeof buildProfile> | null) => void;
  navigate: ReturnType<typeof useNavigate>;
  translate: ReturnType<typeof useTranslation>["t"];
};

function AssessmentForm({
  draft,
  language,
  heading,
  stepError,
  setStepError,
  baseline,
  setBaseline,
  busy,
  setBusy,
  patchDraft,
  setPending,
  navigate,
  translate,
}: FormProps) {
  const t = translate;
  const step = draft.step;
  const [params, setParams] = useSearchParams();
  const form = useForm<AssessmentValues>({
    resolver: zodResolver(assessmentSchema),
    defaultValues: draft.values,
    mode: "onBlur",
  });
  const values = form.watch();

  useEffect(() => {
    heading.current?.focus();
  }, [heading, step]);

  useEffect(() => {
    const requested = Number(params.get("step"));
    if (Number.isInteger(requested) && requested >= 0 && requested <= 5 && requested !== step) {
      patchDraft({ step: requested });
      return;
    }
    if (params.get("step") === null) {
      setParams({ step: String(step) }, { replace: true });
    }
  }, [params, patchDraft, setParams, step]);

  useEffect(() => {
    const subscription = form.watch((next) => {
      patchDraft({ values: next as AssessmentValues });
    });
    return () => subscription.unsubscribe();
  }, [form, patchDraft]);

  const titles = [
    t("assessment.profileTitle"),
    t("assessment.financeTitle"),
    t("assessment.customersTitle"),
    t("assessment.challengesTitle"),
    t("assessment.practicesTitle"),
    t("assessment.reviewTitle"),
  ];
  const texts = [
    t("assessment.profileText"),
    t("assessment.financeText"),
    t("assessment.customersText"),
    t("assessment.challengesText"),
    t("assessment.practicesText"),
    t("assessment.reviewText"),
  ];

  function go(next: number) {
    setStepError("");
    patchDraft({ step: next });
    setParams({ step: String(next) }, { replace: true });
  }

  async function forward() {
    setStepError("");
    const valid = await form.trigger(STEP_FIELDS[step] ?? []);
    if (!valid) return;
    const current = form.getValues();
    if (step === 0 && !profileReady(current)) {
      setStepError(t("assessment.required"));
      return;
    }
    if (step === 1) {
      setBusy(true);
      try {
        const profile = buildProfile(current, {
          id: draft.id,
          fictional: draft.fictional,
          createdAt: draft.createdAt,
          updatedAt: new Date().toISOString(),
        });
        const result = await fetchBaseline(profile.financial);
        const firstLook = baseline === null;
        setBaseline(result);
        if (result.discrepancy && !draft.confirmDiscrepancy) {
          setStepError(t("assessment.discrepancyTitle"));
          return;
        }
        if (result.derived_fields.length > 0 && firstLook) return;
      } catch (error) {
        setStepError(
          error instanceof ApiError ? t(error.failure.message_key) : t("assessment.engineError"),
        );
        return;
      } finally {
        setBusy(false);
      }
    }
    if (step === 4 && PRACTICES.some((id) => current.practices[id] === "")) {
      setStepError(t("assessment.practicesRequired"));
      return;
    }
    go(Math.min(step + 1, 5));
  }

  function submit() {
    const current = form.getValues();
    const now = new Date().toISOString();
    const profile = buildProfile(current, {
      id: draft.id,
      fictional: draft.fictional,
      createdAt: draft.createdAt,
      updatedAt: now,
    });
    setPending(profile);
    navigate("/analysis");
  }

  const appointments = showsAppointments(values.industry);
  const subscription = showsSubscription(values.business_model, values.industry);
  const money = (amount: string | null) => formatMoney(amount, values.currency || "RUB", language);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-medium text-primary">{t("assessment.eyebrow")}</p>
      <div className="mt-3 flex items-center justify-between gap-4 text-sm text-muted-foreground">
        <p>
          {step < 5
            ? t("assessment.stepOf", { current: String(step + 1) })
            : t("assessment.reviewStep")}
        </p>
        <p>{Math.round(((step + 1) / 6) * 100)}%</p>
      </div>
      <Progress className="mt-2 h-1.5" value={((step + 1) / 6) * 100} />
      <h1
        ref={heading}
        tabIndex={-1}
        data-testid="step-title"
        className="mt-6 text-3xl font-semibold tracking-tight outline-none"
      >
        {titles[step]}
      </h1>
      <p className="mt-2 text-muted-foreground">{texts[step]}</p>

      <form
        className="mt-8 grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (step === 5) submit();
          else void forward();
        }}
      >
        {step === 0 ? (
          <>
            <TextField
              id="business_name"
              label={t("assessment.name")}
              optional={t("assessment.optional")}
              value={values.business_name}
              onChange={(value) => form.setValue("business_name", value, { shouldValidate: true })}
            />
            <ChoiceGrid
              name="industry"
              legend={t("assessment.industry")}
              value={values.industry}
              columns="sm:grid-cols-2 lg:grid-cols-3"
              options={INDUSTRIES.map((id) => ({
                id,
                label: t(`industries.${id}`),
                testId: `industry-${id}`,
              }))}
              onChange={(id) => form.setValue("industry", id)}
            />
            <ChoiceGrid
              name="business_model"
              legend={t("assessment.model")}
              value={values.business_model}
              options={MODELS.map((id) => ({
                id,
                label: t(`models.${id}`),
                testId: `model-${id}`,
              }))}
              onChange={(id) => form.setValue("business_model", id)}
            />
            <ChoiceGrid
              name="employee_count"
              legend={t("assessment.employees")}
              value={values.employee_count}
              columns="grid-cols-2 sm:grid-cols-3"
              options={EMPLOYEES.map((id) => ({
                id,
                label: t(`employees.${id}`),
                testId: `employees-${id}`,
              }))}
              onChange={(id) => form.setValue("employee_count", id)}
            />
            <ChoiceGrid
              name="currency"
              legend={t("assessment.currency")}
              value={values.currency}
              columns="grid-cols-2 sm:grid-cols-5"
              options={CURRENCIES.map((id) => ({ id, label: id, testId: `currency-${id}` }))}
              onChange={(id) => form.setValue("currency", id)}
            />
            <p className="text-xs text-muted-foreground">{t("assessment.currencyHint")}</p>
            <ChoiceGrid
              name="business_goal"
              legend={t("assessment.goal")}
              value={values.business_goal}
              options={GOALS.map((id) => ({ id, label: t(`goals.${id}`), testId: `goal-${id}` }))}
              onChange={(id) => form.setValue("business_goal", id)}
            />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <TextField
              id="monthly_revenue"
              label={t("fields.financial.monthly_revenue")}
              inputMode="decimal"
              value={values.monthly_revenue}
              error={message(form.formState.errors.monthly_revenue?.message, t)}
              onChange={(value) => {
                form.setValue("monthly_revenue", value, { shouldValidate: true });
                patchDraft({ confirmDiscrepancy: false });
                setBaseline(null);
              }}
            />
            <TextField
              id="average_order_value"
              label={t("fields.financial.average_order_value")}
              inputMode="decimal"
              value={values.average_order_value}
              error={message(form.formState.errors.average_order_value?.message, t)}
              onChange={(value) => {
                form.setValue("average_order_value", value, { shouldValidate: true });
                patchDraft({ confirmDiscrepancy: false });
                setBaseline(null);
              }}
            />
            <TextField
              id="monthly_transactions"
              label={t("fields.financial.monthly_transactions")}
              inputMode="decimal"
              value={values.monthly_transactions}
              error={message(form.formState.errors.monthly_transactions?.message, t)}
              onChange={(value) => {
                form.setValue("monthly_transactions", value, { shouldValidate: true });
                patchDraft({ confirmDiscrepancy: false });
                setBaseline(null);
              }}
            />
            {baseline?.derived_fields.length ? (
              <p
                className="rounded-xl border border-positive/30 bg-positive/10 px-3 py-3 text-sm"
                data-testid="derived-note"
              >
                {t("assessment.derived")}:{" "}
                {baseline.derived_fields.map((field) => t(`fields.financial.${field}`)).join(", ")}
                {baseline.monthly_revenue && !values.monthly_revenue
                  ? ` · ${money(baseline.monthly_revenue)}`
                  : ""}
                {baseline.average_order_value && !values.average_order_value
                  ? ` · ${money(baseline.average_order_value)}`
                  : ""}
                {baseline.monthly_transactions && !values.monthly_transactions
                  ? ` · ${baseline.monthly_transactions}`
                  : ""}
              </p>
            ) : null}
            {baseline?.discrepancy ? (
              <div
                className="rounded-xl border border-warning/40 bg-warning/10 p-4"
                data-testid="discrepancy"
              >
                <p className="font-medium">{t("assessment.discrepancyTitle")}</p>
                <p className="mt-1 text-sm">
                  {t("assessment.discrepancyText", {
                    stated: money(baseline.discrepancy.stated_monthly_revenue),
                    implied: money(baseline.discrepancy.implied_monthly_revenue),
                    difference: money(baseline.discrepancy.difference),
                  })}
                </p>
                <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    data-testid="discrepancy-confirm"
                    checked={draft.confirmDiscrepancy}
                    onChange={(event) => patchDraft({ confirmDiscrepancy: event.target.checked })}
                  />
                  {t("assessment.confirm")}
                </label>
              </div>
            ) : null}
            <details className="rounded-xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">
                {t("assessment.advanced")}
              </summary>
              <div className="mt-4 grid gap-4">
                <TextField
                  id="gross_margin"
                  label={t("fields.financial.gross_margin")}
                  hint={t("assessment.marginHint")}
                  optional={t("assessment.optional")}
                  inputMode="decimal"
                  value={values.gross_margin}
                  error={message(form.formState.errors.gross_margin?.message, t)}
                  onChange={(value) =>
                    form.setValue("gross_margin", value, { shouldValidate: true })
                  }
                />
                <TextField
                  id="monthly_fixed_operating_expenses"
                  label={t("fields.financial.monthly_fixed_operating_expenses")}
                  optional={t("assessment.optional")}
                  inputMode="decimal"
                  value={values.monthly_fixed_operating_expenses}
                  error={message(
                    form.formState.errors.monthly_fixed_operating_expenses?.message,
                    t,
                  )}
                  onChange={(value) =>
                    form.setValue("monthly_fixed_operating_expenses", value, {
                      shouldValidate: true,
                    })
                  }
                />
                <TextField
                  id="monthly_marketing_expenses"
                  label={t("fields.financial.monthly_marketing_expenses")}
                  optional={t("assessment.optional")}
                  inputMode="decimal"
                  value={values.monthly_marketing_expenses}
                  error={message(form.formState.errors.monthly_marketing_expenses?.message, t)}
                  onChange={(value) =>
                    form.setValue("monthly_marketing_expenses", value, { shouldValidate: true })
                  }
                />
                <TextField
                  id="average_variable_cost_per_transaction"
                  label={t("fields.financial.average_variable_cost_per_transaction")}
                  optional={t("assessment.optional")}
                  inputMode="decimal"
                  value={values.average_variable_cost_per_transaction}
                  error={message(
                    form.formState.errors.average_variable_cost_per_transaction?.message,
                    t,
                  )}
                  onChange={(value) =>
                    form.setValue("average_variable_cost_per_transaction", value, {
                      shouldValidate: true,
                    })
                  }
                />
              </div>
            </details>
          </>
        ) : null}

        {step === 2 ? (
          <>
            {(
              [
                ["monthly_active_customers", "fields.customers.monthly_active_customers", ""],
                [
                  "returning_customer_rate",
                  "fields.customers.returning_customer_rate",
                  "assessment.returningHint",
                ],
                ["inactive_customers", "fields.customers.inactive_customers", ""],
                ["monthly_leads", "fields.customers.monthly_leads", ""],
                [
                  "lead_to_customer_conversion_rate",
                  "fields.customers.lead_to_customer_conversion_rate",
                  "assessment.conversionHint",
                ],
                ["customer_acquisition_cost", "fields.customers.customer_acquisition_cost", ""],
              ] as const
            ).map(([id, label, hint]) => (
              <TextField
                key={id}
                id={id}
                label={t(label)}
                hint={hint ? t(hint) : undefined}
                optional={t("assessment.optional")}
                inputMode="decimal"
                value={values[id]}
                error={message(form.formState.errors[id]?.message, t)}
                onChange={(value) => form.setValue(id, value, { shouldValidate: true })}
              />
            ))}
            {subscription ? (
              <div
                className="grid gap-4 rounded-xl border border-border p-4"
                data-testid="subscription-fields"
              >
                {(
                  [
                    [
                      "monthly_recurring_revenue",
                      "fields.subscription.monthly_recurring_revenue",
                      "",
                    ],
                    ["active_subscribers", "fields.subscription.active_subscribers", ""],
                    [
                      "monthly_churn_rate",
                      "fields.subscription.monthly_churn_rate",
                      "assessment.churnHint",
                    ],
                  ] as const
                ).map(([id, label, hint]) => (
                  <TextField
                    key={id}
                    id={id}
                    label={t(label)}
                    hint={hint ? t(hint) : undefined}
                    optional={t("assessment.optional")}
                    inputMode="decimal"
                    value={values[id]}
                    error={message(form.formState.errors[id]?.message, t)}
                    onChange={(value) => form.setValue(id, value, { shouldValidate: true })}
                  />
                ))}
              </div>
            ) : null}
            {appointments ? (
              <div
                className="grid gap-4 rounded-xl border border-border p-4"
                data-testid="appointment-fields"
              >
                {(
                  [
                    [
                      "monthly_scheduled_appointments",
                      "fields.appointments.monthly_scheduled_appointments",
                      "",
                    ],
                    [
                      "average_appointment_value",
                      "fields.appointments.average_appointment_value",
                      "",
                    ],
                    ["no_show_rate", "fields.appointments.no_show_rate", "assessment.noshowHint"],
                    [
                      "missed_appointment_refill_rate",
                      "fields.appointments.missed_appointment_refill_rate",
                      "",
                    ],
                  ] as const
                ).map(([id, label, hint]) => (
                  <TextField
                    key={id}
                    id={id}
                    label={t(label)}
                    hint={hint ? t(hint) : undefined}
                    optional={t("assessment.optional")}
                    inputMode="decimal"
                    value={values[id]}
                    error={message(form.formState.errors[id]?.message, t)}
                    onChange={(value) => form.setValue(id, value, { shouldValidate: true })}
                  />
                ))}
              </div>
            ) : null}
            <details className="rounded-xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">
                {t("assessment.advanced")}
              </summary>
              <div className="mt-4 grid gap-4">
                {(
                  [
                    ["repeat_purchase_frequency", "fields.customers.repeat_purchase_frequency"],
                    [
                      "reactivation_cost_per_inactive_customer",
                      "fields.customers.reactivation_cost_per_inactive_customer",
                    ],
                    ["manual_task_employees", "fields.operations.manual_task_employees"],
                    ["monthly_hours_per_employee", "fields.operations.monthly_hours_per_employee"],
                    ["automatable_share", "fields.operations.automatable_share"],
                    ["hourly_employee_cost", "fields.operations.hourly_employee_cost"],
                  ] as const
                ).map(([id, label]) => (
                  <TextField
                    key={id}
                    id={id}
                    label={t(label)}
                    optional={t("assessment.optional")}
                    inputMode="decimal"
                    value={values[id]}
                    error={message(form.formState.errors[id]?.message, t)}
                    onChange={(value) => form.setValue(id, value, { shouldValidate: true })}
                  />
                ))}
              </div>
            </details>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <fieldset>
              <legend className="sr-only">{t("assessment.challengesTitle")}</legend>
              <div className="grid gap-2">
                {CHALLENGES.map((id) => {
                  const checked = values.challenges.includes(id);
                  return (
                    <label
                      key={id}
                      className="flex min-h-11 items-center gap-3 rounded-xl border border-border px-3 py-3 text-sm"
                    >
                      <input
                        type="checkbox"
                        data-testid={`challenge-${id}`}
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? values.challenges.filter((item) => item !== id)
                            : [...values.challenges, id];
                          form.setValue("challenges", next);
                        }}
                      />
                      {t(`challenges.${id}`)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <TextField
              id="description"
              label={t("assessment.description")}
              hint={t("assessment.descriptionHint")}
              optional={t("assessment.optional")}
              multiline
              maxLength={500}
              value={values.description}
              error={message(form.formState.errors.description?.message, t)}
              onChange={(value) => form.setValue("description", value, { shouldValidate: true })}
            />
          </>
        ) : null}

        {step === 4 ? (
          <div className="grid gap-3">
            {PRACTICES.map((id) => (
              <fieldset key={id} className="rounded-xl border border-border p-3">
                <legend className="px-1 text-sm font-medium">{t(`practices.${id}`)}</legend>
                <div className="mt-2 flex gap-2">
                  {(["yes", "no"] as const).map((answer) => (
                    <label
                      key={answer}
                      className={`flex h-11 min-w-20 items-center gap-2 rounded-lg border px-3 text-sm ${values.practices[id] === answer ? "border-primary bg-primary/10" : "border-border"}`}
                    >
                      <input
                        type="radio"
                        name={`practice-${id}`}
                        data-testid={`practice-${id}-${answer}`}
                        checked={values.practices[id] === answer}
                        onChange={() =>
                          form.setValue("practices", { ...values.practices, [id]: answer })
                        }
                      />
                      {t(answer)}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        ) : null}

        {step === 5 ? (
          <Review
            values={values}
            appointments={appointments}
            subscription={subscription}
            onEdit={go}
            t={t}
          />
        ) : null}

        {stepError ? (
          <p className="text-sm text-destructive" role="alert" data-testid="step-error">
            {stepError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            data-testid="step-back"
            disabled={step === 0 || busy}
            onClick={() => go(step - 1)}
          >
            {t("assessment.back")}
          </Button>
          {step < 5 ? (
            <Button type="submit" className="h-11" data-testid="step-next" disabled={busy}>
              {t("assessment.next")}
            </Button>
          ) : (
            <Button type="submit" className="h-11" data-testid="submit-assessment">
              {t("assessment.submit")}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function message(code: string | undefined, t: (key: string) => string): string | undefined {
  if (!code) return undefined;
  return t(`assessment.${code}`);
}

function Review({
  values,
  appointments,
  subscription,
  onEdit,
  t,
}: {
  values: AssessmentValues;
  appointments: boolean;
  subscription: boolean;
  onEdit: (step: number) => void;
  t: (key: string) => string;
}) {
  const rows: [string, string][] = [
    [t("assessment.name"), values.business_name || "—"],
    [t("assessment.industry"), values.industry ? t(`industries.${values.industry}`) : "—"],
    [t("assessment.model"), values.business_model ? t(`models.${values.business_model}`) : "—"],
    [
      t("assessment.employees"),
      values.employee_count ? t(`employees.${values.employee_count}`) : "—",
    ],
    [t("assessment.currency"), values.currency || "—"],
    [t("assessment.goal"), values.business_goal ? t(`goals.${values.business_goal}`) : "—"],
  ];
  return (
    <div className="grid gap-4">
      <ReviewBlock
        title={t("assessment.profileTitle")}
        onEdit={() => onEdit(0)}
        editLabel={t("assessment.edit")}
        rows={rows}
      />
      <ReviewBlock
        title={t("assessment.financeTitle")}
        onEdit={() => onEdit(1)}
        editLabel={t("assessment.edit")}
        rows={[
          [t("fields.financial.monthly_revenue"), values.monthly_revenue || "—"],
          [t("fields.financial.average_order_value"), values.average_order_value || "—"],
          [t("fields.financial.monthly_transactions"), values.monthly_transactions || "—"],
          [
            t("fields.financial.gross_margin"),
            values.gross_margin ? `${values.gross_margin}%` : "—",
          ],
        ]}
      />
      <ReviewBlock
        title={t("assessment.customersTitle")}
        onEdit={() => onEdit(2)}
        editLabel={t("assessment.edit")}
        rows={[
          [t("fields.customers.inactive_customers"), values.inactive_customers || "—"],
          [
            t("fields.customers.returning_customer_rate"),
            values.returning_customer_rate ? `${values.returning_customer_rate}%` : "—",
          ],
          ...(subscription
            ? ([
                [t("fields.subscription.monthly_churn_rate"), values.monthly_churn_rate || "—"],
              ] as [string, string][])
            : []),
          ...(appointments
            ? ([
                [
                  t("fields.appointments.no_show_rate"),
                  values.no_show_rate ? `${values.no_show_rate}%` : "—",
                ],
              ] as [string, string][])
            : []),
        ]}
      />
      <ReviewBlock
        title={t("assessment.challengesTitle")}
        onEdit={() => onEdit(3)}
        editLabel={t("assessment.edit")}
        rows={[
          [
            t("assessment.challengesTitle"),
            values.challenges.map((id) => t(`challenges.${id}`)).join(", ") || "—",
          ],
        ]}
      />
      <ReviewBlock
        title={t("assessment.practicesTitle")}
        onEdit={() => onEdit(4)}
        editLabel={t("assessment.edit")}
        rows={PRACTICES.map((id) => [
          t(`practices.${id}`),
          values.practices[id] ? t(values.practices[id]) : "—",
        ])}
      />
    </div>
  );
}

function ReviewBlock({
  title,
  rows,
  onEdit,
  editLabel,
}: {
  title: string;
  rows: [string, string][];
  onEdit: () => void;
  editLabel: string;
}) {
  return (
    <section className="rounded-2xl border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        <Button type="button" variant="outline" className="h-11" onClick={onEdit}>
          {editLabel}
        </Button>
      </div>
      <dl className="mt-3 grid gap-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-end">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
