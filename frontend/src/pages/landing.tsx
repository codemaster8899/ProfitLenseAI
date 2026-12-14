import { motion, useReducedMotion } from "framer-motion";
import { Check, Clock, Lock, Shield } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";
import { useWorkspace } from "@/stores/workspace";

const series = [
  { month: "1", revenue: 820000 },
  { month: "2", revenue: 860000 },
  { month: "3", revenue: 900000 },
  { month: "4", revenue: 940000 },
  { month: "5", revenue: 980000 },
  { month: "6", revenue: 1000000 },
];

const preview = [
  { key: "levers.aov", amount: "100000" },
  { key: "levers.reactivation", amount: "97500" },
  { key: "levers.appointments", amount: "45000" },
] as const;

const benefits = [
  ["landing.benefit1Title", "landing.benefit1Text"],
  ["landing.benefit2Title", "landing.benefit2Text"],
  ["landing.benefit3Title", "landing.benefit3Text"],
  ["landing.benefit4Title", "landing.benefit4Text"],
  ["landing.benefit5Title", "landing.benefit5Text"],
  ["landing.benefit6Title", "landing.benefit6Text"],
] as const;

const levers = [
  "levers.aov",
  "levers.reactivation",
  "levers.conversion",
  "levers.appointments",
  "levers.expenses",
  "levers.marketing",
  "levers.retention",
  "levers.automation",
] as const;

export function LandingPage() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const language = useWorkspace((state) => state.preferences.language);
  const draft = useWorkspace((state) => state.draft);
  const rise = reduce ? undefined : { opacity: 0, y: 12 };

  return (
    <div>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
        <div>
          <p className="text-sm font-medium text-primary">{t("landing.tagline")}</p>
          <h1 className="mt-4 max-w-xl text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            {t("landing.headline")}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
            {t("landing.support")}
          </p>
          {draft ? (
            <p className="mt-6">
              <Link
                to="/assessment"
                className="text-sm text-primary underline-offset-4 hover:underline"
              >
                {t("assessment.continue")}
              </Link>
            </p>
          ) : null}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild className="h-11 px-5" data-testid="cta-primary">
              <Link to="/assessment">{t("landing.primary")}</Link>
            </Button>
            <Button asChild variant="outline" className="h-11 px-5" data-testid="cta-secondary">
              <Link to="/demo">{t("landing.secondary")}</Link>
            </Button>
          </div>
          <ul className="mt-8 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {(
              [
                { icon: Shield, key: "landing.free" },
                { icon: Check, key: "landing.noSignup" },
                { icon: Clock, key: "landing.minutes" },
                { icon: Lock, key: "landing.control" },
              ] as const
            ).map((item) => (
              <li key={item.key} className="flex items-center gap-2 text-muted-foreground">
                <item.icon className="size-4 text-primary" aria-hidden="true" />
                {t(item.key)}
              </li>
            ))}
          </ul>
        </div>
        <Card className="overflow-hidden border-border/80 bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">{t("landing.heroRevenue")}</CardTitle>
            <p className="text-sm text-muted-foreground">{t("landing.heroNote")}</p>
          </CardHeader>
          <CardContent>
            <p className="money text-3xl font-semibold tracking-tight text-positive">
              {formatMoney("100000", "RUB", language)}
            </p>
            <div className="mt-4 h-44" role="img" aria-label={t("landing.heroCaption")}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                  <XAxis dataKey="month" tickLine={false} axisLine={false} interval={0} />
                  <YAxis hide domain={[700000, 1100000]} />
                  <Tooltip
                    formatter={(value) => formatMoney(String(value), "RUB", language)}
                    labelFormatter={() => t("landing.heroCaption")}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--primary)"
                    fill="var(--primary)"
                    fillOpacity={0.16}
                    strokeWidth={2}
                    isAnimationActive={!reduce}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid gap-2">
              {preview.map((item, index) => (
                <motion.div
                  key={item.key}
                  initial={rise}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : index * 0.08 }}
                  className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-3"
                >
                  <span className="text-sm">{t(item.key)}</span>
                  <span className="money text-sm font-medium">
                    {formatMoney(item.amount, "RUB", language)}
                  </span>
                </motion.div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t("landing.heroCaption")}</p>
          </CardContent>
        </Card>
      </section>

      <section id="how" className="scroll-mt-20 border-t border-border bg-card/40">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
          <h2 className="text-2xl font-semibold md:col-span-3">{t("landing.howTitle")}</h2>
          {[
            ["01", "landing.how1Title", "landing.how1Text"],
            ["02", "landing.how2Title", "landing.how2Text"],
            ["03", "landing.how3Title", "landing.how3Text"],
          ].map(([index, title, text]) => (
            <article key={index} className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm font-medium text-primary">{index}</p>
              <h3 className="mt-3 text-lg font-semibold">{t(title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="benefits" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <h2 className="text-2xl font-semibold">{t("landing.benefitsTitle")}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map(([title, text]) => (
            <article key={title} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">{t(title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold">{t("landing.exampleTitle")}</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("landing.exampleNote")}</p>
          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              ["dashboard.revenue", "1000000"],
              ["dashboard.aov", "2500"],
              ["dashboard.transactions", "400"],
            ].map(([label, amount]) => (
              <div key={label} className="rounded-2xl border border-border bg-card p-5">
                <dt className="text-sm text-muted-foreground">{t(label)}</dt>
                <dd className="money mt-2 text-2xl font-semibold">
                  {label === "dashboard.transactions"
                    ? amount
                    : formatMoney(amount, "RUB", language)}
                </dd>
              </div>
            ))}
          </dl>
          <h2 className="mt-12 text-2xl font-semibold">{t("landing.opportunitiesTitle")}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {levers.map((key) => (
              <li
                key={key}
                className="rounded-2xl border border-border bg-card px-4 py-4 text-sm font-medium"
              >
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight">
            {t("landing.finalTitle")}
          </h2>
          <p className="mt-3 max-w-xl text-muted-foreground">{t("landing.finalText")}</p>
          <Button asChild className="mt-6 h-11 px-5" data-testid="cta-final">
            <Link to="/assessment">{t("landing.finalCta")}</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
