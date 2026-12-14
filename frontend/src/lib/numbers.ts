export function parseLocalizedDecimal(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (trimmed === "") return null;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  return trimmed;
}

export function percentToRatio(raw: string): string | null {
  const parsed = parseLocalizedDecimal(raw);
  if (parsed === null) return null;
  const [whole, fraction = ""] = parsed.split(".");
  const digits = `${whole}${fraction}`.replace(/^0+(?=\d)/, "");
  const scale = fraction.length + 2;
  const padded = digits.padStart(scale + 1, "0");
  const point = padded.length - scale;
  const text = `${padded.slice(0, point)}.${padded.slice(point)}`
    .replace(/0+$/, "")
    .replace(/\.$/, "");
  return text === "" ? "0" : text;
}

export function ratioToPercent(raw: string | null): string {
  if (raw === null || raw === "") return "";
  const parsed = parseLocalizedDecimal(raw);
  if (parsed === null) return "";
  const [whole, fraction = ""] = parsed.split(".");
  const digits = `${whole}${fraction}`.replace(/^0+(?=\d)/, "") || "0";
  const scale = fraction.length - 2;
  if (scale <= 0) {
    return `${digits}${"0".repeat(-scale)}`.replace(/^0+(?=\d)/, "") || "0";
  }
  const padded = digits.padStart(scale + 1, "0");
  const point = padded.length - scale;
  return `${padded.slice(0, point)}.${padded.slice(point)}`.replace(/0+$/, "").replace(/\.$/, "");
}

export function decimalToNumber(raw: string | null): number | null {
  if (raw === null || raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
