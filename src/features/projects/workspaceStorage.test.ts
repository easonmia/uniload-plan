import { describe, expect, it } from "vitest";
import { createSeed } from "../../domain/seed";
import { STORAGE_KEY } from "../../domain/storage";
import { createEmptyProjectPlan, parseWorkspace, readWorkspace, restoreWorkspace, saveWorkspace,
  serializeWorkspace, WORKSPACE_KEY, WORKSPACE_PRE_RESTORE_KEY } from "./workspaceStorage";

function storage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
}

describe("project storage", () => {
  it("migrates the existing plan intact and persists isolated projects with the active ID", () => {
    const legacy = { ...createSeed(), title: "Saved delivery" };
    const store = storage({ [STORAGE_KEY]: JSON.stringify(legacy) });
    const initial = readWorkspace(store);
    expect(initial.workspace.projects[0].plan).toEqual(legacy);
    const plan = createEmptyProjectPlan("New delivery");
    const workspace = {
      ...initial.workspace,
      activeId: "new",
      projects: [...initial.workspace.projects, { id: "new", folder: "Auckland", plan }],
    };
    expect(saveWorkspace(store, workspace, initial.revision)).toBeTruthy();
    expect(readWorkspace(store).workspace).toEqual(workspace);
    expect(store.getItem(STORAGE_KEY)).toBe(JSON.stringify(legacy));
    expect(plan.cargo).toEqual([]);
    expect(plan.vehicle.plate).toBe("");
  });

  it("protects invalid or externally changed workspace data", () => {
    const store = storage();
    const first = readWorkspace(store);
    const revision = saveWorkspace(store, first.workspace, first.revision);
    expect(revision).toBeTruthy();
    expect(saveWorkspace(store, first.workspace, first.revision)).toBe(false);
    store.setItem(WORKSPACE_KEY, "invalid");
    expect(readWorkspace(store).blocked).toBe("workspace");
    expect(store.getItem(WORKSPACE_KEY)).toBe("invalid");
  });

  it("restores every project and preserves the previous workspace", () => {
    const store = storage();
    const first = readWorkspace(store);
    const revision = saveWorkspace(store, first.workspace, first.revision);
    if (revision === false) throw new Error("The test store should accept the initial workspace");
    const next = {
      activeId: "later",
      projects: [...first.workspace.projects, {
        id: "later", folder: "Trial", plan: createEmptyProjectPlan("Incoming")
      }],
    };
    const file = serializeWorkspace(next);
    expect(parseWorkspace(file)).toEqual(next);
    expect(restoreWorkspace(store, parseWorkspace(file), first.workspace, revision)).toBe(file);
    expect(readWorkspace(store).workspace).toEqual(next);
    expect(store.getItem(WORKSPACE_PRE_RESTORE_KEY)).toBe(serializeWorkspace(first.workspace));
    expect(() => parseWorkspace(JSON.stringify(next.projects[0].plan))).toThrow();
    expect(() => parseWorkspace(serializeWorkspace({ ...next, activeId: "missing" }))).toThrow();
  });

  it("keeps the current workspace intact when storage rejects the copy or the restore", () => {
    const readWrite = storage();
    const first = readWorkspace(readWrite);
    const revision = saveWorkspace(readWrite, first.workspace, first.revision);
    if (revision === false) throw new Error("The test store should accept the initial workspace");
    const next = { ...first.workspace,
      projects: [{ id: first.workspace.activeId, folder: "Incoming", plan: createEmptyProjectPlan("Backup") }] };
    for (const rejectedKey of [WORKSPACE_PRE_RESTORE_KEY, WORKSPACE_KEY]) {
      const failingStore = { ...readWrite, setItem(key: string, value: string) {
        if (key === rejectedKey) throw new Error("Quota");
        readWrite.setItem(key, value);
      }};
      expect(restoreWorkspace(failingStore, next, first.workspace, revision)).toBe(false);
      expect(readWrite.getItem(WORKSPACE_KEY)).toBe(revision);
    }
    expect(restoreWorkspace(readWrite, next, first.workspace, "stale revision")).toBe(false);
    expect(readWrite.getItem(WORKSPACE_KEY)).toBe(revision);
  });
});
