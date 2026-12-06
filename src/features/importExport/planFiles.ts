import { BACKUP_KEY } from "../../app/planPersistence";
import { LEGACY_RECOVERY_KEY, WORKSPACE_BACKUP_KEY, WORKSPACE_KEY } from "../projects/workspaceStorage";

export function downloadJson(raw: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function exportRecoveryBackup(): boolean {
  try {
    const workspace = localStorage.getItem(WORKSPACE_BACKUP_KEY);
    const raw = workspace ?? localStorage.getItem(LEGACY_RECOVERY_KEY) ??
      localStorage.getItem(BACKUP_KEY) ?? localStorage.getItem(WORKSPACE_KEY);
    if (!raw) return false;
    downloadJson(raw, "loadplan-recovery-backup.json");
    return true;
  } catch {
    return false;
  }
}
