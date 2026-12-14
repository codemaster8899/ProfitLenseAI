import { beforeEach, describe, expect, it } from "vitest";

import { useWorkspace } from "@/stores/workspace";

describe("local persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useWorkspace.setState({
      preferences: { language: "ru", theme: "dark" },
      draft: null,
      runs: [],
      currentRunId: null,
      pending: null,
      recovered: null,
    });
  });

  it("quarantines a corrupt payload", async () => {
    localStorage.setItem("profitlens.v1", "{");
    await useWorkspace.persist.rehydrate();
    expect(localStorage.getItem("profitlens.v1.quarantine")).toBe("{");
    expect(sessionStorage.getItem("profitlens.recovered")).toBe("corrupt");
    const restored = JSON.parse(localStorage.getItem("profitlens.v1") ?? "{}") as {
      version?: number;
    };
    expect(restored.version).toBe(1);
  });

  it("quarantines an incompatible version", async () => {
    localStorage.setItem("profitlens.v1", JSON.stringify({ version: 0, state: {} }));
    await useWorkspace.persist.rehydrate();
    expect(sessionStorage.getItem("profitlens.recovered")).toBe("incompatible");
  });
});
