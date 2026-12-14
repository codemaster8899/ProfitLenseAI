import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <h1 className="text-3xl font-semibold">{t("notFound.title")}</h1>
      <Button asChild className="mt-6 h-11">
        <Link to="/">{t("notFound.home")}</Link>
      </Button>
    </div>
  );
}
