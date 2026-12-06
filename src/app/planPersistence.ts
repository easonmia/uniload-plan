import type { Plan } from "../domain/types";
import { createSeed } from "../domain/seed";
import { parsePlan, STORAGE_KEY } from "../domain/storage";
type Store = Pick<Storage, "getItem" | "setItem">;
export const BACKUP_KEY = "loadplan.backup.before-p0p1";
export function readSavedPlan(storage: Store): {
  plan: Plan;
  blocked: boolean;
} {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { plan: createSeed(), blocked: false };
    try {
      if (!storage.getItem(BACKUP_KEY)) storage.setItem(BACKUP_KEY, raw);
    } catch {
      /* Backup quota must not prevent reading a valid plan. */
    }
    return { plan: parsePlan(raw), blocked: false };
  } catch {
    return { plan: createSeed(), blocked: true };
  }
}
export function savePlan(
  storage: Store,
  plan: Plan,
  blocked: boolean,
): boolean {
  if (blocked) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}
