import { describe, expect, it } from "vitest";

import demos from "@/features/demo/demo_profiles.json";
import { localNarrative } from "@/domain/preview/localNarrative";
import type { BusinessProfile } from "@/types/analysis";

const beauty = demos.profiles[0] as unknown as BusinessProfile;

describe("local recommendations", () => {
  it("labels a fictional salon as a demo and keeps a real profile on rules", () => {
    const demo = localNarrative(beauty, "ru");
    expect(demo.source).toBe("demo");
    expect(demo.executive_summary).toContain("салона");
    const real = localNarrative({ ...beauty, fictional: false }, "ru");
    expect(real.source).toBe("rules");
    expect(real.executive_summary).toContain("правилам");
    expect(real.executive_summary).not.toContain("салона");
  });
});
