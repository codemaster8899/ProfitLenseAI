import { useTranslation } from "react-i18next";
import { NavLink } from "react-router-dom";

const links = [
  ["/dashboard", "phase2.overview"],
  ["/dashboard/opportunities", "phase2.opportunities"],
  ["/dashboard/simulator", "phase2.simulator"],
  ["/dashboard/action-plan", "phase3.plan"],
  ["/dashboard/report", "phase3.report"],
] as const;

export function ResultNav() {
  const { t } = useTranslation();
  return (
    <nav className="mt-6 flex gap-2 overflow-x-auto" aria-label={t("phase2.sections")}>
      {links.map(([to, key]) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/dashboard"}
          className={({ isActive }) =>
            `h-11 shrink-0 rounded-full px-4 py-2 text-sm ${isActive ? "bg-primary text-primary-foreground" : "border border-border bg-card"}`
          }
        >
          {t(key)}
        </NavLink>
      ))}
    </nav>
  );
}
