import { describe, expect, it } from "vitest";

import { en } from "@/i18n/en";
import { ru } from "@/i18n/ru";

function keys(value: unknown, prefix = ""): string[] {
  if (value !== null && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, nested]) =>
      keys(nested, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

describe("translations", () => {
  it("uses the same keys in Russian and English", () => {
    expect(keys(en).sort()).toEqual(keys(ru).sort());
  });
});
