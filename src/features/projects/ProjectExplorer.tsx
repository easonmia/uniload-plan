import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Download, FileText, Folder, FolderOpen, Plus, Search, X } from "lucide-react";
import { useI18n } from "../../i18n/I18n";
import { projectOrders } from "./projectOrders";
import type { Workspace } from "./workspaceStorage";

export function ProjectExplorer({
  workspace, open, onClose, onSwitch, onCreate, onBackup, selectedOrder,
}: {
  workspace: Workspace;
  open: boolean;
  onClose: () => void;
  onSwitch: (projectId: string, orderKey?: string) => boolean;
  onCreate: (title: string, folder: string) => boolean;
  onBackup: () => void;
  selectedOrder: string;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const groups = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const folders = new Map<string, typeof workspace.projects>();
    for (const project of workspace.projects) {
      if (search && ![project.plan.title, project.folder, ...projectOrders(project.plan).flatMap(order =>
        [order.reference, order.name, order.address])].some(value => value.toLocaleLowerCase().includes(search))) continue;
      const projects = folders.get(project.folder) ?? [];
      projects.push(project);
      folders.set(project.folder, projects);
    }
    return folders;
  }, [workspace.projects, query]);

  function toggle(key: string) {
    setCollapsed(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <>
      {open && <button className="project-scrim" type="button" aria-label={t("关闭项目列表")} onClick={onClose} />}
      <aside id="project-explorer" className={`project-explorer ${open ? "is-open" : ""}`} aria-label={t("项目")}>
        <div className="project-explorer-heading">
          <h2>{t("项目")}</h2>
          <button className="icon-btn project-close" aria-label={t("关闭项目列表")} onClick={onClose}><X size={19} /></button>
        </div>
        <button className="primary new-project" onClick={() => {
          setTitle("");
          setFolder("");
          dialog.current?.showModal();
        }}><Plus size={17} />{t("新建项目")}</button>
        <label className="project-search">
          <Search size={15} aria-hidden="true" />
          <input aria-label={t("搜索项目或订单")} placeholder={t("搜索项目或订单")} value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className="project-tree">
          {!groups.size && <p>{t("没有匹配的项目")}</p>}
          {[...groups].map(([name, projects]) => {
            const folderOpen = Boolean(query.trim()) || !collapsed.has("folder:" + name);
            return (
              <div className="project-folder" key={name}>
                {name && <button type="button" className="project-folder-toggle" aria-expanded={folderOpen} onClick={() => toggle("folder:" + name)}>
                  {folderOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <Folder size={16} /><span title={name}>{name}</span>
                </button>}
                {(!name || folderOpen) && projects.map(project => {
                  const active = project.id === workspace.activeId;
                  const expanded = expandedProjects[project.id] ?? active;
                  const orders = expanded ? projectOrders(project.plan) : [];
                  return (
                    <div className={name ? "project-nested" : ""} key={project.id}>
                      <div className={`project-row ${active ? "active" : ""}`}>
                        <button className="project-chevron" aria-label={t("展开或收起订单")} aria-expanded={expanded} onClick={() => setExpandedProjects(current => ({ ...current, [project.id]: !expanded }))}>
                          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                        <button className="project-name" type="button" aria-current={active ? "true" : undefined} onClick={() => {
                          if (onSwitch(project.id)) onClose();
                        }}>
                          {active ? <FolderOpen size={17} /> : <Folder size={17} />}
                          <span title={project.plan.title}>{project.plan.title || t("未命名方案")}</span>
                        </button>
                      </div>
                      {orders.map(order => <button type="button" className={`project-order ${active && selectedOrder === order.key ? "active" : ""}`} key={order.key} aria-pressed={active && selectedOrder === order.key} onClick={() => {
                        if (onSwitch(project.id, order.key)) onClose();
                      }}>
                        <FileText size={14} /><span title={order.reference || order.name}>{order.reference || t(order.name)}</span>
                      </button>)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <button type="button" className="secondary project-backup" onClick={onBackup}>
          <Download size={16} />{t("工作区备份与恢复")}
        </button>
      </aside>
      <dialog ref={dialog} className="help-modal compact plan-title-dialog" aria-labelledby="create-project-heading">
        <h2 id="create-project-heading">{t("新建项目")}</h2>
        <form onSubmit={event => {
          event.preventDefault();
          if (title.trim() && onCreate(title.trim(), folder.trim())) {
            dialog.current?.close();
            onClose();
          }
        }}>
          <label>{t("项目名称")}<input required maxLength={2000} value={title} onChange={event => setTitle(event.target.value)} /></label>
          <label>{t("文件夹（选填）")}<input maxLength={100} value={folder} onChange={event => setFolder(event.target.value)} /></label>
          <div className="help-actions">
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>{t("取消")}</button>
            <button type="submit" className="primary" disabled={!title.trim()}>{t("创建项目")}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
