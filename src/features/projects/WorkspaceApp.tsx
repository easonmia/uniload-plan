import { useEffect, useRef, useState } from "react";
import App from "../../App";
import { randomId } from "../../domain/randomId";
import { createEmptyProjectPlan, preserveUnreadableData, readWorkspace, restoreWorkspace, saveWorkspace } from "./workspaceStorage";
import type { Workspace } from "./workspaceStorage";
import { useI18n } from "../../i18n/I18n";

export default function WorkspaceApp() {
  const { t } = useI18n();
  const [initial] = useState(() => readWorkspace(localStorage));
  const [workspace, setWorkspace] = useState(initial.workspace);
  const [saveState, setSaveState] = useState<"saved" | "failed">(initial.blocked ? "failed" : "saved");
  const [initialOrder, setInitialOrder] = useState("");
  const [restoreCount, setRestoreCount] = useState(0);
  const revision = useRef(initial.revision);
  const blocked = useRef(initial.blocked);

  function persist(next: Workspace) {
    const saved = blocked.current ? false : saveWorkspace(localStorage, next, revision.current);
    if (saved !== false) revision.current = saved;
    setSaveState(saved === false ? "failed" : "saved");
    return saved !== false;
  }

  useEffect(() => {
    persist(initial.workspace);
  }, [initial]);

  function restore(incoming: Workspace) {
    if (blocked.current && !preserveUnreadableData(localStorage, { ...initial, blocked: blocked.current }))
      return false;
    const saved = restoreWorkspace(localStorage, incoming, workspace, revision.current);
    if (saved === false) return false;
    blocked.current = null;
    revision.current = saved;
    setSaveState("saved");
    setInitialOrder("");
    setWorkspace(incoming);
    setRestoreCount(count => count + 1);
    return true;
  }

  const active = workspace.projects.find(project => project.id === workspace.activeId)!;
  return (
    <App
      key={`${restoreCount}:${active.id}`}
      initialPlan={active.plan}
      workspace={workspace}
      initialOrder={initialOrder}
      saveState={saveState}
      onPlanChange={(plan) => {
        if (plan === active.plan) return;
        const next = { ...workspace, projects: workspace.projects.map(project =>
          project.id === active.id ? { ...project, plan } : project) };
        persist(next);
        setWorkspace(next);
      }}
      onRecover={() => {
        if (!blocked.current) return true;
        if (!preserveUnreadableData(localStorage, { ...initial, blocked: blocked.current })) return false;
        blocked.current = null;
        return true;
      }}
      onRestoreWorkspace={restore}
      onSwitchProject={(id, order = "") => {
        const next = { ...workspace, activeId: id };
        if (!persist(next)) return false;
        setInitialOrder(order);
        setWorkspace(next);
        return true;
      }}
      onCreateProject={(title, folder) => {
        const id = randomId();
        const next = { activeId: id, projects: [...workspace.projects,
          { id, folder, plan: createEmptyProjectPlan(title) }] };
        if (!persist(next)) return false;
        setInitialOrder("");
        setWorkspace(next);
        return true;
      }}
      storageError={t("本机保存失败，请导出备份")}
    />
  );
}
