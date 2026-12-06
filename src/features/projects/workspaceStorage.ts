import { readSavedPlan } from "../../app/planPersistence";
import { UNASSIGNED_LOT } from "../../domain/delivery";
import { createSeed } from "../../domain/seed";
import { parsePlan, STORAGE_KEY } from "../../domain/storage";
import type { Plan } from "../../domain/types";

type Store = Pick<Storage, "getItem" | "setItem">;
export const WORKSPACE_KEY = "loadplan.workspace.v1";
export const WORKSPACE_BACKUP_KEY = "loadplan.workspace.recovery";
export const LEGACY_RECOVERY_KEY = "loadplan.legacy.recovery";
export const WORKSPACE_PRE_RESTORE_KEY = "loadplan.workspace.before-restore";
export const MAX_WORKSPACE_FILE_BYTES = 20_000_000;

export interface Project {
  id: string;
  folder: string;
  plan: Plan;
}
export interface Workspace {
  activeId: string;
  projects: Project[];
}
export interface WorkspaceLoad {
  workspace: Workspace;
  revision: string | null;
  blocked: "legacy" | "workspace" | null;
}

export function createEmptyProjectPlan(title: string): Plan {
  const { vehicle } = createSeed();
  return {
    schema: 1, title, note: "", cargo: [],
    vehicle: { ...vehicle, plate: "", brand: "" },
    lots: [{ id: UNASSIGNED_LOT, name: "Unassigned", address: "", note: "" }],
  };
}

function singleProject(plan: Plan): Workspace {
  return { activeId: "initial", projects: [{ id: "initial", folder: "", plan }] };
}

export function serializeWorkspace(workspace: Workspace): string {
  return JSON.stringify({ schema: 1, ...workspace });
}

export function parseWorkspace(raw: string): Workspace {
  if (raw.length > MAX_WORKSPACE_FILE_BYTES) throw new Error("Workspace backup is too large.");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("Choose a valid Loadplan workspace backup.");
  }
  return validateWorkspace(value);
}

export function validateWorkspace(input: unknown): Workspace {
  const invalid = "Choose a valid Loadplan workspace backup.";
  const saved = input as Partial<Workspace> & { schema?: unknown } | null;
  if (saved?.schema !== 1 || !Array.isArray(saved.projects) || !saved.projects.length || typeof saved.activeId !== "string")
    throw new Error(invalid);
  const ids = new Set<string>();
  const projects = saved.projects.map((item: Project) => {
    if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.folder !== "string" || item.folder.length > 100 || !item.plan)
      throw new Error(invalid);
    ids.add(item.id);
    return { id: item.id, folder: item.folder, plan: parsePlan(JSON.stringify(item.plan)) };
  });
  if (!ids.has(saved.activeId)) throw new Error(invalid);
  return { activeId: saved.activeId, projects };
}

export function readWorkspace(storage: Store): WorkspaceLoad {
  let raw: string | null = null;
  try {
    raw = storage.getItem(WORKSPACE_KEY);
    if (raw === null) {
      const legacy = readSavedPlan(storage);
      return { workspace: singleProject(legacy.plan), revision: null, blocked: legacy.blocked ? "legacy" : null };
    }
    return { workspace: parseWorkspace(raw), revision: raw, blocked: null };
  } catch {
    return { workspace: singleProject(createSeed()), revision: raw, blocked: "workspace" };
  }
}

export function saveWorkspace(storage: Store, workspace: Workspace, revision: string | null): string | false {
  try {
    if (storage.getItem(WORKSPACE_KEY) !== revision) return false;
    const next = serializeWorkspace(workspace);
    if (next !== revision) storage.setItem(WORKSPACE_KEY, next);
    return next;
  } catch {
    return false;
  }
}

export function restoreWorkspace(
  storage: Store,
  incoming: Workspace,
  current: Workspace,
  revision: string | null,
): string | false {
  try {
    if (storage.getItem(WORKSPACE_KEY) !== revision) return false;
    const backup = serializeWorkspace(current);
    if (backup !== storage.getItem(WORKSPACE_PRE_RESTORE_KEY))
      storage.setItem(WORKSPACE_PRE_RESTORE_KEY, backup);
    return saveWorkspace(storage, incoming, revision);
  } catch {
    return false;
  }
}

export function preserveUnreadableData(storage: Store, state: WorkspaceLoad): boolean {
  try {
    const key = state.blocked === "workspace" ? WORKSPACE_KEY : STORAGE_KEY;
    const backupKey = state.blocked === "workspace" ? WORKSPACE_BACKUP_KEY : LEGACY_RECOVERY_KEY;
    const raw = storage.getItem(key);
    if (raw !== null && storage.getItem(backupKey) !== raw) storage.setItem(backupKey, raw);
    return true;
  } catch {
    return false;
  }
}
