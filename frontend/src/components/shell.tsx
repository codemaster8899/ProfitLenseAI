import { Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation } from "react-router-dom";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/stores/workspace";

const links = [
  { to: "/#how", key: "nav.how", testId: "nav-how" },
  { to: "/#benefits", key: "nav.benefits", testId: "nav-benefits" },
  { to: "/demo", key: "nav.demo", testId: "nav-demo" },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const preferences = useWorkspace((state) => state.preferences);
  const setPreferences = useWorkspace((state) => state.setPreferences);
  const recovered = useWorkspace((state) => state.recovered);
  const dismissRecovered = useWorkspace((state) => state.dismissRecovered);
  const { hash, pathname } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, pathname]);

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4">
          <Link
            to="/"
            className="rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50"
            data-testid="logo"
          >
            <Logo />
          </Link>
          <nav className="ms-6 hidden items-center gap-1 lg:flex" aria-label={t("nav.menu")}>
            {links.map((link) => (
              <NavLink
                key={link.testId}
                to={link.to}
                data-testid={link.testId}
                className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {t(link.key)}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-1.5">
            <div
              className="hidden items-center rounded-lg border border-border p-0.5 sm:flex"
              role="group"
              aria-label={t("language.label")}
            >
              {(["ru", "en"] as const).map((language) => (
                <button
                  key={language}
                  type="button"
                  data-testid={`lang-${language}`}
                  aria-pressed={preferences.language === language}
                  className={`h-9 min-w-11 rounded-md px-2.5 text-sm ${preferences.language === language ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                  onClick={() => setPreferences({ language })}
                >
                  {language.toUpperCase()}
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11"
              data-testid="theme-toggle"
              aria-label={preferences.theme === "dark" ? t("theme.toLight") : t("theme.toDark")}
              onClick={() =>
                setPreferences({ theme: preferences.theme === "dark" ? "light" : "dark" })
              }
            >
              {preferences.theme === "dark" ? <Sun /> : <Moon />}
            </Button>
            <Button asChild className="hidden h-11 px-4 lg:inline-flex" data-testid="nav-analyze">
              <Link to="/assessment">{t("nav.analyze")}</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 lg:hidden"
              data-testid="nav-toggle"
              aria-expanded={open}
              aria-label={t("nav.menu")}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {open ? (
          <nav className="border-t border-border px-4 py-3 lg:hidden" aria-label={t("nav.menu")}>
            <div className="flex flex-col gap-1">
              {links.map((link) => (
                <Link
                  key={link.testId}
                  to={link.to}
                  className="rounded-lg px-3 py-3 text-sm"
                  onClick={() => setOpen(false)}
                >
                  {t(link.key)}
                </Link>
              ))}
              <div className="flex gap-2 px-1 py-2 sm:hidden">
                {(["ru", "en"] as const).map((language) => (
                  <button
                    key={language}
                    type="button"
                    data-testid={`lang-${language}-mobile`}
                    aria-pressed={preferences.language === language}
                    className={`h-11 min-w-11 rounded-lg px-3 text-sm ${preferences.language === language ? "bg-primary text-primary-foreground" : "border border-border"}`}
                    onClick={() => setPreferences({ language })}
                  >
                    {language.toUpperCase()}
                  </button>
                ))}
              </div>
              <Button asChild className="mt-1 h-11" data-testid="nav-analyze-mobile">
                <Link to="/assessment" onClick={() => setOpen(false)}>
                  {t("nav.analyze")}
                </Link>
              </Button>
            </div>
          </nav>
        ) : null}
      </header>
      {online ? null : (
        <div className="border-b border-warning/40 bg-warning/10" role="status">
          <p className="mx-auto max-w-6xl px-4 py-3 text-sm">{t("phase3.offline")}</p>
        </div>
      )}
      {recovered ? (
        <div className="border-b border-warning/40 bg-warning/10" role="status">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 text-sm">
            <p>{recovered === "corrupt" ? t("recovered.corrupt") : t("recovered.incompatible")}</p>
            <Button type="button" variant="outline" className="h-11" onClick={dismissRecovered}>
              {t("recovered.dismiss")}
            </Button>
          </div>
        </div>
      ) : null}
      <main>{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>{t("landing.footer")}</p>
          <div className="flex gap-4">
            <Link to="/history" className="underline-offset-4 hover:underline">
              {t("history.title")}
            </Link>
            <Link to="/privacy" className="underline-offset-4 hover:underline">
              {t("privacy.title")}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
