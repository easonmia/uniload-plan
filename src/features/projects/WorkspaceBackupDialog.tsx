import { Download, FileInput, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18n";
import { downloadJson } from "../importExport/planFiles";
import {
  MAX_WORKSPACE_FILE_BYTES, parseWorkspace, serializeWorkspace, WORKSPACE_PRE_RESTORE_KEY,
} from "./workspaceStorage";
import type { Workspace } from "./workspaceStorage";

export function WorkspaceBackupDialog({
  workspace,
  team,
  onRestore,
  onClose,
}: {
  workspace: Workspace;
  team: boolean;
  onRestore: (incoming: Workspace) => boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const [selected, setSelected] = useState<{ name: string; workspace: Workspace }>();
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [previous] = useState(() => {
    try {
      return team ? null : localStorage.getItem(WORKSPACE_PRE_RESTORE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    dialog.current?.showModal();
    return () => { request.current++; };
  }, []);

  async function read(file: File) {
    const id = ++request.current;
    setSelected(undefined);
    setError("");
    setReading(true);
    try {
      if (file.size > MAX_WORKSPACE_FILE_BYTES) throw new Error("Workspace backup is too large.");
      const incoming = parseWorkspace(await file.text());
      if (id === request.current) setSelected({ name: file.name, workspace: incoming });
    } catch (err) {
      if (id === request.current)
        setError(err instanceof Error ? err.message : "Choose a valid Loadplan workspace backup.");
    } finally {
      if (id === request.current) setReading(false);
    }
  }

  return (
    <dialog ref={dialog} className="package-label-dialog" aria-labelledby="workspace-backup-title"
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <header className="package-form-header">
        <div>
          <h2 id="workspace-backup-title">{t("工作区备份与恢复")}</h2>
          <p>{t("包含所有文件夹、项目、订单、货包和摆放位置。")}</p>
        </div>
        <button type="button" className="icon-btn" aria-label={t("关闭")} onClick={onClose}><X size={20} /></button>
      </header>
      <div className="package-form-body workspace-backup-body">
        <button type="button" className="primary" onClick={() =>
          downloadJson(serializeWorkspace(workspace), `loadplan-workspace-${new Date().toISOString().slice(0, 10)}.json`)}>
          <Download size={16} />{t("下载全部项目")}
        </button>
        {previous && <button type="button" className="secondary" onClick={() =>
          downloadJson(previous, "loadplan-workspace-before-restore.json")}>
          <Download size={16} />{t("下载上次恢复前的副本")}
        </button>}
        <label className="field">
          <span><FileInput size={15} />{t("选择工作区备份文件")}</span>
          <input type="file" accept=".json,application/json" onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void read(file);
          }} />
        </label>
        {reading && <p role="status">{t("正在检查备份…")}</p>}
        {error && <p role="alert" className="form-error">{t(error)}</p>}
        {selected && (
          <section className="workspace-backup-preview">
            <strong>{selected.name}</strong>
            <p>{t(`备份有 ${selected.workspace.projects.length} 个项目，当前工作区有 ${workspace.projects.length} 个项目。`)}</p>
            <p>{t(team
              ? "备份将打开为草稿。选择保存到团队后才会替换共享工作区。"
              : "确认后将替换整个工作区，并在此设备保留恢复前的副本。")}</p>
          </section>
        )}
      </div>
      <footer className="package-form-footer">
        <button type="button" className="secondary" onClick={onClose}>{t("取消")}</button>
        <button type="button" className="primary" disabled={!selected || reading} onClick={() => {
          if (selected && !onRestore(selected.workspace))
            setError("Restore failed. Reload if another tab edited the workspace, or free up browser storage.");
        }}>
          {t(team ? "打开备份草稿" : "恢复全部项目")}
        </button>
      </footer>
    </dialog>
  );
}
