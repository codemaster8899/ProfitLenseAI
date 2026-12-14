import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { en } from "@/i18n/en";
import { ru } from "@/i18n/ru";

void i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
    en: { translation: en },
  },
  lng: "ru",
  fallbackLng: "ru",
  interpolation: { escapeValue: false },
});

export { i18n };
