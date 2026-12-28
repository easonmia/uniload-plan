import { SandboxBilling } from "./SandboxBilling";
import { CloudUpload } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import App from "../../App";
import { publicationIssue } from "../../domain/driverManifest";
import { randomId } from "../../domain/randomId";
import { useI18n } from "../../i18n/I18n";
import { createEmptyProjectPlan, serializeWorkspace } from "../projects/workspaceStorage";
import type { Workspace } from "../projects/workspaceStorage";
import { ManifestPublication } from "./ManifestPublication";
import { loadTeamWorkspace, revertTeamWorkspace, saveTeamWorkspace } from "./teamApi";
import type { TeamWorkspaceSnapshot } from "./teamApi";

function emptyWorkspace(title: string): Workspace {
  const id = randomId();
  return { activeId: id, projects: [{ id, folder: "", plan: createEmptyProjectPlan(title) }] };
}

export default function TeamPlanner({ company }: { company: string }) {
  const { t } = useI18n();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [initialOrder, setInitialOrder] = useState("");
  const [epoch, setEpoch] = useState(0);
  const [revision, setRevision] = useState(0);
  const [savedRaw, setSavedRaw] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const draft = useMemo(() => workspace ? serializeWorkspace(workspace) : "", [workspace]);
  const dirty = Boolean(draft && draft !== savedRaw);
  const state = failure ? "failed" : dirty ? "draft" : "saved";

  const applySnapshot = useCallback((snapshot: TeamWorkspaceSnapshot) => {
    const initial = snapshot.workspace ?? emptyWorkspace(t("新建配送方案"));
    setWorkspace(initial);
    setRevision(snapshot.revision);
    setSavedRaw(serializeWorkspace(initial));
    setInitialOrder("");
    setEpoch(value => value + 1);
    setFailure("");
  }, [t]);

  useEffect(() => {
    let active = true;
    loadTeamWorkspace().then(snapshot => {
      if (active) applySnapshot(snapshot);
    }).catch(err => {
      if (active) setFailure(err instanceof Error ? err.message : "The workspace service is unavailable.");
    });
    return () => { active = false; };
    // Switching languages must keep any unsaved draft intact.
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function run<T>(action: () => Promise<T>): Promise<T> {
    if (saving.current) throw new Error("A team update is already in progress.");
    saving.current = true;
    setBusy(true);
    setFailure("");
    try {
      return await action();
    } catch (err) {
      const message = err instanceof Error ? err.message : "The workspace service is unavailable.";
      setFailure(message);
      throw err;
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  async function save() {
    if (!workspace) throw new Error("The workspace service is unavailable.");
    if (revision > 0 && !dirty) return revision;
    return run(async () => {
      const { revision: updated } = await saveTeamWorkspace(workspace, revision);
      setSavedRaw(draft);
      setRevision(updated);
      return updated;
    });
  }

  async function reload() {
    if (busy || (dirty && !window.confirm(t("重新加载会放弃未保存的修改。确认继续？")))) return;
    await run(async () => applySnapshot(await loadTeamWorkspace())).catch(() => {});
  }

  async function revert() {
    await run(async () => applySnapshot(await revertTeamWorkspace(revision))).catch(() => {});
  }

  if (!workspace) return (
    <main className="team-entry">
      <section className="team-surface">
        <h1>{t("团队工作区")}</h1>
        <SandboxBilling />
        {failure
          ? <><p role="alert">{t(failure)}</p><button type="button" className="primary" onClick={reload}>{t("重试连接")}</button></>
          : <p role="status">{t("正在打开团队工作区…")}</p>}
      </section>
    </main>
  );

  const active = workspace.projects.find(item => item.id === workspace.activeId)!;
  return (
    <App
      key={`${epoch}:${active.id}`}
      initialPlan={active.plan}
      workspace={workspace}
      initialOrder={initialOrder}
      saveState={state}
      onRecover={() => true}
      onPlanChange={plan => {
        if (plan === active.plan) return;
        setWorkspace(current => current && ({ ...current, projects: current.projects.map(project =>
          project.id === active.id ? { ...project, plan } : project) }));
      }}
      onSwitchProject={(id, order = "") => {
        setInitialOrder(order);
        setWorkspace(current => current && ({ ...current, activeId: id }));
        return true;
      }}
      onCreateProject={(title, folder) => {
        const id = randomId();
        setInitialOrder("");
        setWorkspace(current => current && ({ activeId: id,
          projects: [...current.projects, { id, folder, plan: createEmptyProjectPlan(title) }],
        }));
        return true;
      }}
      onRestoreWorkspace={incoming => {
        setInitialOrder("");
        setWorkspace(incoming);
        setEpoch(value => value + 1);
        return true;
      }}
      storageError={t(failure || "The workspace service is unavailable.")}
      team={{
        company,
        status: busy ? t("正在更新团队工作区…") : t(failure || (dirty ? "团队有未保存的修改"
          : revision === 0 ? "团队工作区尚未保存" : "已保存到团队")),
        canRestore: revision > 1 && !busy && !dirty,
        onRestorePrevious: revert,
        saveButton: (
          <><SandboxBilling /><button className="secondary team-save" type="button" disabled={busy || (!dirty && revision > 0)}
            onClick={() => { void save().catch(() => {}); }}>
            <CloudUpload size={16} />{t("保存到团队")}
          </button></>
        ),
        onReload: reload,
        publication: <ManifestPublication key={active.id} projectId={active.id} saved={!dirty}
          publicationIssue={publicationIssue(active.plan)} busy={busy} save={save} />,
      }}
    />
  );
}
