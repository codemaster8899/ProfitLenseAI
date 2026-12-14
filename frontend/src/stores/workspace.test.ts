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
      scenarios: [],
      compareIds: [],
      draftScenario: null,
      plans: [],
      materials: [],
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
    expect(restored.version).toBe(3);
  });

  it("keeps a version 1 assessment and adds an empty scenario list", async () => {
    localStorage.setItem(
      "profitlens.v1",
      JSON.stringify({
        version: 1,
        state: {
          preferences: { language: "ru", theme: "dark" },
          draft: null,
          runs: [{ profile: { id: "kept" }, analysis: { id: "kept" } }],
          currentRunId: "kept",
          pending: null,
          recovered: null,
        },
      }),
    );
    await useWorkspace.persist.rehydrate();
    expect(useWorkspace.getState().runs).toHaveLength(1);
    expect(useWorkspace.getState().scenarios).toEqual([]);
    expect(useWorkspace.getState().plans).toEqual([]);
    expect(useWorkspace.getState().materials).toEqual([]);
  });

  it("removes the plan and scenarios when the assessment is deleted", () => {
    useWorkspace.setState({
      runs: [{ profile: { id: "p1" }, analysis: { id: "a1" } }] as never,
      plans: [{ id: "plan", profileId: "p1", tasks: [] }] as never,
      scenarios: [{ id: "s", profileId: "p1" }] as never,
      materials: [{ id: "m", profileId: "p1" }] as never,
      draftScenario: { profileId: "p1" } as never,
    });
    useWorkspace.getState().deleteRun("a1");
    expect(useWorkspace.getState().plans).toEqual([]);
    expect(useWorkspace.getState().scenarios).toEqual([]);
    expect(useWorkspace.getState().materials).toEqual([]);
    expect(useWorkspace.getState().draftScenario).toBeNull();
  });

  it("quarantines an incompatible version", async () => {
    localStorage.setItem("profitlens.v1", JSON.stringify({ version: 0, state: {} }));
    await useWorkspace.persist.rehydrate();
    expect(sessionStorage.getItem("profitlens.recovered")).toBe("incompatible");
  });
});
