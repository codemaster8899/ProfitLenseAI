import { useTranslation } from "react-i18next";

const sections = [
  ["privacy.localTitle", "privacy.local"],
  ["privacy.apiTitle", "privacy.api"],
  ["privacy.aiTitle", "privacy.ai"],
  ["privacy.textTitle", "privacy.text"],
  ["privacy.reportTitle", "privacy.report"],
  ["privacy.demoTitle", "privacy.demo"],
  ["privacy.deleteTitle", "privacy.delete"],
] as const;

export function PrivacyPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t("privacy.title")}</h1>
      <p className="mt-3 text-muted-foreground">{t("privacy.lead")}</p>
      <div className="mt-8 grid gap-4">
        {sections.map(([title, body]) => (
          <section key={title} className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">{t(title)}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(body)}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
