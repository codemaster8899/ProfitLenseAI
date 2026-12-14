import { describe, expect, it } from "vitest";

import { cacheDecision } from "@/pwa/policy";

describe("service worker cache rules", () => {
  it("never caches API calls or writes", () => {
    expect(cacheDecision("/api/v1/action-plan", "POST")).toBe("skip");
    expect(cacheDecision("/api/v1/narrative", "GET")).toBe("skip");
    expect(cacheDecision("/api/marketing-toolkit", "POST")).toBe("skip");
  });

  it("caches hashed assets and navigations separately", () => {
    expect(cacheDecision("/assets/index-abc.js", "GET")).toBe("asset");
    expect(cacheDecision("/dashboard/report", "GET")).toBe("navigate");
  });
});
