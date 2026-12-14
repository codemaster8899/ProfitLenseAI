import { useReducedMotion } from "framer-motion";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { ScenarioLine } from "@/domain/preview/scenario";
import { decimalToNumber } from "@/lib/numbers";

export function RevenueCompare({
  current,
  projected,
}: {
  current: string | null;
  projected: string | null;
}) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const data = [
    { name: t("phase2.current"), amount: decimalToNumber(current) ?? 0 },
    { name: t("phase2.projected"), amount: decimalToNumber(projected) ?? 0 },
  ];
  return (
    <figure>
      <figcaption className="text-sm font-medium">{t("phase2.chartCompare")}</figcaption>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis hide />
            <Tooltip />
            <Bar dataKey="amount" fill="var(--primary)" radius={6} isAnimationActive={!reduced} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export function BridgeChart({ lines }: { lines: ScenarioLine[] }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const data = lines
    .filter((line) => line.included && line.additionalRevenue)
    .map((line) => ({
      name: t(`opportunities.${line.opportunityId}.title`),
      amount: decimalToNumber(line.additionalRevenue) ?? 0,
    }));
  if (!data.length) return null;
  return (
    <figure>
      <figcaption className="text-sm font-medium">{t("phase2.chartBridge")}</figcaption>
      <div className="mt-3 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 8 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="amount" fill="var(--chart-2)" radius={6} isAnimationActive={!reduced} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only">
        {data.map((row) => (
          <li key={row.name}>
            {row.name}: {row.amount}
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function YearChart({ months }: { months: Array<string | null> }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const data = months.map((amount, index) => ({
    month: String(index + 1),
    amount: decimalToNumber(amount) ?? 0,
  }));
  if (data.every((row) => row.amount === 0)) return null;
  return (
    <figure>
      <figcaption className="text-sm font-medium">{t("phase2.chartYear")}</figcaption>
      <p className="mt-1 text-sm text-muted-foreground">{t("phase2.chartYearNote")}</p>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis hide />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="amount"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={!reduced}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
