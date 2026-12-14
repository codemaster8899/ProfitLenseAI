import { useEffect } from "react";

import { i18n } from "@/i18n";
import { useWorkspace } from "@/stores/workspace";

export function PreferencesSync() {
  const preferences = useWorkspace((state) => state.preferences);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", preferences.theme === "dark");
    document.documentElement.lang = preferences.language;
    void i18n.changeLanguage(preferences.language);
  }, [preferences.language, preferences.theme]);
  return null;
}
