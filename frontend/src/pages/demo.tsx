import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { demoProfiles } from "@/features/demo/profiles";
import { valuesFromProfile } from "@/features/assessment/hydrate";
import { formatMoney } from "@/lib/format";
import { useWorkspace } from "@/stores/workspace";

const labels: Record<string, string> = {
  "demo-beauty": "demo.beauty",
  "demo-coffee": "demo.coffee",
  "demo-ecommerce": "demo.ecommerce",
};

export function DemoPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const language = useWorkspace((state) => state.preferences.language);
  const setPending = useWorkspace((state) => state.setPending);
  const setDraft = useWorkspace((state) => state.setDraft);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t("demo.title")}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{t("demo.text")}</p>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {demoProfiles.map((profile) => (
          <article
            key={profile.id}
            className="flex flex-col rounded-2xl border border-border bg-card p-5"
          >
            <Badge variant="secondary" className="w-fit">
              {t("dashboard.fictional")}
            </Badge>
            <p className="mt-3 text-sm text-primary">{t(labels[profile.id] ?? "demo.title")}</p>
            <h2 className="mt-1 text-xl font-semibold">{profile.business_name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(`industries.${profile.industry}`)}
            </p>
            <p className="money mt-4 text-2xl font-semibold">
              {formatMoney(profile.financial.monthly_revenue, profile.currency, language)}
            </p>
            <div className="mt-auto flex flex-col gap-2 pt-6">
              <Button
                type="button"
                className="h-11"
                data-testid={`demo-run-${profile.id}`}
                onClick={() => {
                  setPending(profile);
                  navigate("/analysis");
                }}
              >
                {t("demo.open")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                data-testid={`demo-edit-${profile.id}`}
                onClick={() => {
                  const now = new Date().toISOString();
                  setDraft({
                    id: crypto.randomUUID(),
                    step: 0,
                    values: valuesFromProfile(profile),
                    fictional: true,
                    createdAt: now,
                    updatedAt: now,
                    confirmDiscrepancy: false,
                  });
                  navigate("/assessment");
                }}
              >
                {t("demo.edit")}
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
