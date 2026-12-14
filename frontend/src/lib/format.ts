import { decimalToNumber } from "@/lib/numbers";

const LOCALES = { ru: "ru-RU", en: "en-US" } as const;

export function localeFor(language: string): string {
  return language.startsWith("en") ? LOCALES.en : LOCALES.ru;
}

export function formatMoney(
  amount: string | null | undefined,
  currency: string,
  language: string,
): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const value = decimalToNumber(amount);
  if (value === null) return amount;
  return new Intl.NumberFormat(localeFor(language), {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCount(amount: string | null | undefined, language: string): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const value = decimalToNumber(amount);
  if (value === null) return amount;
  return new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 2 }).format(value);
}

export function formatPercentRatio(amount: string, language: string): string {
  const value = decimalToNumber(amount);
  if (value === null) return amount;
  return new Intl.NumberFormat(localeFor(language), {
    style: "percent",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatWhen(iso: string, language: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(localeFor(language), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Yerevan",
  }).format(date);
}
