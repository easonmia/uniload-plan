import { randomId } from "./domain/randomId";
import { Brand } from "./components/Brand";
import { useI18n, LanguageSwitch } from "./i18n/I18n";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Download,
  Expand,
  FileInput,
  FolderOpen,
  Grid2X2,
  Layers3,
  LoaderCircle,
  Magnet,
  MapPin,
  MousePointer2,
  Move,
  Package,
  PanelRight,
  Printer,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import type { Plan, Vehicle, View } from "./domain/types";
import { createSeed } from "./domain/seed";
import { assessPlan, settleHeight, weightSummary } from "./domain/geometry";
import { balanceWarnings, DEFAULT_BALANCE_TARGET } from "./domain/autoLoading";
import { mergeOrderLines, updateWarehousePackingHolds } from "./domain/orderImport";
import { appendOrderPackage } from "./domain/orderPacking";
import { needsVehiclePreview } from "./domain/vehicleChange";
import { parsePlan } from "./domain/storage";
import { usePlanActions } from "./app/usePlanActions";
import { usePlanHistory } from "./app/usePlanHistory";
import { PlanTitle } from "./app/PlanTitle";
import { ProjectExplorer } from "./features/projects/ProjectExplorer";
import { WorkspaceBackupDialog } from "./features/projects/WorkspaceBackupDialog";
import { projectOrders, addProjectOrder, sourceOrderKey } from "./features/projects/projectOrders";
import type { Workspace } from "./features/projects/workspaceStorage";
import { useExternalCargoDrag } from "./app/useExternalCargoDrag";
import { workspaceTabs } from "./app/tabs";
import type { WorkspaceTab } from "./app/tabs";
import CargoList from "./features/cargo/CargoPanel";
import { exportRecoveryBackup } from "./features/importExport/planFiles";
import { PrintManifest } from "./features/importExport/PrintManifest";
import { DriverManifestDialog } from "./features/importExport/DriverManifestDialog";
import {
  PackageLabels,
  PackageLabelsDialog,
} from "./features/importExport/PackageLabels";
import { useManifestWidth } from "./app/useManifestWidth";
import type { LabelDensity } from "./scene/packageLabel";
import VehiclePanel from "./features/vehicles/VehiclePanel";
import Inspector from "./features/inspector/InspectorPanel";
import ChecksPanel from "./features/checks/ChecksPanel";
import { LoadingAlarm } from "./features/checks/LoadingAlarm";
import { loadingRuleWarnings } from "./domain/loadingRules";
import { LoadBalanceSummary } from "./features/checks/LoadBalanceSummary";
import DeliveryPanel from "./features/delivery/DeliveryPanel";
import { fmt, LengthUnitContext } from "./components/Controls";
import type { LengthPreference } from "./components/Controls";
import { colorForLot } from "./domain/delivery";
import { deliveryStops } from "./domain/deliveryStops";
import type { HandlingResult } from "./domain/smartHandling";
import type { Layer, SceneApi } from "./scene/TruckScene";
import type { ReactNode } from "react";
const TruckScene = lazy(() => import("./scene/TruckScene"));
const VehicleChangeDialog = lazy(() =>
  import("./features/vehicles/VehicleChangeDialog").then(module => ({ default: module.VehicleChangeDialog })),
);
export default function App({
  initialPlan, workspace, initialOrder, saveState, onPlanChange, onRecover,
  onSwitchProject, onCreateProject, onRestoreWorkspace, storageError, team,
}: {
  initialPlan: Plan;
  workspace: Workspace;
  initialOrder: string;
  saveState: "saved" | "failed" | "draft";
  onPlanChange: (plan: Plan) => void;
  onRecover: () => boolean;
  onSwitchProject: (id: string, order?: string) => boolean;
  onCreateProject: (title: string, folder: string) => boolean;
  onRestoreWorkspace: (incoming: Workspace) => boolean;
  storageError: string;
  team?: {
    company: string;
    status: string;
    saveButton: ReactNode;
    publication: ReactNode;
    onReload: () => void;
    onRestorePrevious: () => void;
    canRestore: boolean;
  };
}) {
  const { t } = useI18n();

  const tabs = workspaceTabs.map((tab) => ({ ...tab, label: t(tab.label) }));
  const [selected, setSelected] = useState<string | null>(initialOrder ? null : initialPlan.cargo[0]?.id ?? null),
    [tab, setTab] = useState<WorkspaceTab>("cargo");
  const {
    history,
    plan,
    commit: commitPlan,
    undo: undoPlan,
    redo: redoPlan,
  } = usePlanHistory(() => initialPlan);
  const [projectDrawer, setProjectDrawer] = useState(false);
  const [backupDialog, setBackupDialog] = useState(false);
  const [orderKey, setOrderKey] = useState(initialOrder);
  const orders = useMemo(() => projectOrders(plan), [plan]);
  const currentOrder = orders.find(order => order.key === orderKey) ??
    orders.find(order => order.sourceLines > 0 && sourceOrderKey(order.reference, order.address) === orderKey);
  const selectOrder = (key: string) => {
    setOrderKey(key);
    setSelected(null);
    setTab("cargo");
  };
  const [view, setView] = useState<View>("perspective"),
    [mode, setMode] = useState<"orbit" | "move">("orbit"),
    [layer, setLayer] = useState<Layer>("all"),
    [explode, setExplode] = useState(false),
    [snap, setSnap] = useState(true),
    [toast, setToast] = useState(""),
    [help, setHelp] = useState(false),
    [resetConfirm, setResetConfirm] = useState(false);
  const [yardVisible, setYardVisible] = useState(true),
    [lengthUnit, setLengthUnit] = useState<LengthPreference>(() => {
      const u = localStorage.getItem("loadplan.units");
      return ["auto", "mm", "cm", "m"].includes(u ?? "")
        ? (u as LengthPreference)
        : "auto";
    });
  const [lastHandling, setLastHandling] = useState<Omit<
    HandlingResult,
    "plan"
  > | null>(null);
  const [labelDensity, setLabelDensity] = useState<LabelDensity>("compact");
  const [printLabelIds, setPrintLabelIds] = useState<string[] | null>(null);
  const [driverManifestOpen, setDriverManifestOpen] = useState(false);
  const [vehiclePreview, setVehiclePreview] = useState<{ source: Plan; vehicle: Vehicle } | null>(null);
  const [sceneRequested, setSceneRequested] = useState(false);
  const [sceneFocus, setSceneFocus] = useState<{ id: string } | null>(null);
  const { width: manifestWidth, separatorProps } = useManifestWidth();
  const sceneApi = useRef<SceneApi | null>(null);
  const returnToCargo = useRef<HTMLElement | null>(null);
  const cargoPanel = useRef<HTMLDivElement>(null);
  const sceneNavigation = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null),
    sceneRef = useRef<HTMLElement>(null);
  const ruleWarnings = useMemo(() => [...loadingRuleWarnings(plan), ...balanceWarnings(plan)], [plan]);
  const warnings = useMemo(() => [...assessPlan(plan), ...ruleWarnings], [plan, ruleWarnings]);
  const current = plan.cargo.find((c) => c.id === selected) ?? null,
    loaded = plan.cargo.filter((c) => c.status === "loaded"),
    mass = weightSummary(plan.cargo),
    errors = warnings.filter((w) => w.level === "error").length;
  const say = useCallback((message: string) => setToast(message), []);
  const commit = (next: Plan) => {
    try {
      commitPlan(next);
      setLastHandling(null);
      return true;
    } catch {
      say(t("无法保存：请检查包装尺寸（单项不超过 30 m）、整数数量及参数范围"));
      return false;
    }
  };
  const changeVehicle = (vehicle: Vehicle) => {
    if (needsVehiclePreview(plan, vehicle)) setVehiclePreview({ source: plan, vehicle });
    else if (commit({ ...plan, vehicle })) say(t("车辆已更新，请查看尺寸与装载检查"));
  };
  useEffect(() => {
    if (sceneRequested || !sceneRef.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setSceneRequested(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setSceneRequested(true);
    }, { rootMargin: "160px" });
    observer.observe(sceneRef.current);
    return () => observer.disconnect();
  }, [sceneRequested]);
  const undo = () => {
    setLastHandling(null);
    undoPlan();
  };
  const redo = () => {
    setLastHandling(null);
    redoPlan();
  };
  useEffect(() => {
    onPlanChange(plan);
  }, [plan, onPlanChange]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement)?.tagName,
        )
      )
        return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [undoPlan, redoPlan]);
  useEffect(() => {
    try {
      localStorage.setItem("loadplan.units", lengthUnit);
    } catch {}
  }, [lengthUnit]);
  const { externalDrag, startCardDrag } = useExternalCargoDrag(
    sceneApi,
    sceneRef,
    setSelected,
    setYardVisible,
  );
  const {
    toggleHidden,
    showAll,
    dropCargo,
    smartAction,
    apply,
    changeStatus,
    deleteCargo,
    autoLoad,
    nextUnload,
    resetUnload,
    exportPlan,
    nudge,
  } = usePlanActions({
    plan,
    current,
    explode,
    snap,
    commit,
    say,
    t,
    setSelected,
    setYardVisible,
    setLastHandling,
  });
  const choose = (id: string) => {
    if (sceneFocus?.id !== id) setSceneFocus(null);
    setSelected(id);
    setTab("inspector");
  };
  const scrollTo = (element: HTMLElement | null) => element?.scrollIntoView({
    block: "start",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
  const openScene = () => {
    setSceneRequested(true);
    scrollTo(sceneNavigation.current);
  };
  const locatePack = (id: string, trigger: HTMLElement) => {
    const pack = plan.cargo.find(item => item.id === id);
    if (!pack || pack.hidden) return;
    setSelected(id);
    setExplode(false);
    if (pack.status === "loaded") setLayer(pack.y < 0.01 ? "lower" : "upper");
    else setYardVisible(true);
    setSceneFocus({ id });
    returnToCargo.current = trigger;
    openScene();
  };
  const backToCargo = () => {
    setTab("cargo");
    requestAnimationFrame(() => {
      const trigger = returnToCargo.current;
      const target = trigger?.isConnected && trigger.getClientRects().length ? trigger : cargoPanel.current;
      target?.focus({ preventScroll: true });
      scrollTo(target);
      returnToCargo.current = null;
    });
  };
  const inspector = (
    <Inspector
      onSmart={() => current && smartAction(current.id)}
      plan={plan}
      onToggle={() => current && toggleHidden(current.id)}
      cargo={current}
      onApply={apply}
      onNudge={nudge}
      onLoad={() => current && changeStatus(current.id, "loaded")}
      onUnload={() => current && changeStatus(current.id, "unloaded")}
      onStage={() => {
        if (!current || !changeStatus(current.id, "staged")) return;
        setExplode(false);
        setTab("cargo");
        if (!current.hidden) setSceneFocus({ id: current.id });
        requestAnimationFrame(openScene);
      }}
      onDelete={deleteCargo}
      onSettle={() =>
        current && apply({ ...current, y: settleHeight(current, plan.cargo) })
      }
    />
  );
  return (
    <LengthUnitContext.Provider value={lengthUnit}>
      <div
        className={`app-shell ${externalDrag ? "external-drag-active" : ""}`}
      >
        <header className="app-header">
          <a
            className="brand"
            href="#"
            onClick={(e) => e.preventDefault()}
            aria-label="UniLoad Plan by UNIME"
          >
            <Brand />
          </a>
          <div className="header-divider" />
          <div className="workspace-name">
            {t("装车规划工作台")}
            <span>
              {t(team ? "团队工作区" : "本地原型")}
              <span className="tiny-dot" />
            </span>
          </div>
          <div className="header-actions">
            <LanguageSwitch />
            <label className="global-unit">
              <span>{t("输入单位")}</span>
              <select
                aria-label={t("统一尺寸输入单位")}
                value={lengthUnit}
                onChange={(e) =>
                  setLengthUnit(e.target.value as LengthPreference)
                }
              >
                <option value="auto">{t("默认")}</option>
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="m">m</option>
              </select>
            </label>
            {!team && <span className="saved">
              <span className="dot live" />
              {t(
                saveState === "saved"
                  ? "已保存到本机"
                  : "本机保存失败，请导出备份",
              )}
            </span>}
            <button
              className="icon-btn"
              aria-label={t("使用帮助")}
              onClick={() => setHelp(true)}
            >
              <CircleHelp size={19} />
            </button>
            <button
              className="icon-btn desktop-only"
              aria-label={t("导入方案")}
              onClick={() => importRef.current?.click()}
            >
              <FileInput size={18} />
            </button>
            <button
              className="icon-btn desktop-only"
              aria-label={t("打印装载清单")}
              onClick={() => window.print()}
            >
              <Printer size={18} />
            </button>
            <button
              className="primary export-btn"
              aria-label={t("导出方案")}
              onClick={exportPlan}
            >
              <Download size={15} />
              <span>{t("导出方案")}</span>
            </button>
            <span className="avatar desktop-only">LP</span>
          </div>
        </header>
        <div className="project-bar">
          <button type="button" className="text-button project-drawer-toggle" aria-controls="project-explorer" aria-expanded={projectDrawer} onClick={() => setProjectDrawer(!projectDrawer)}>
            <FolderOpen size={17} />{t("项目")}
          </button>
          <div className="breadcrumbs">
            <span>{team?.company ?? t("我的工作区")}</span>
            <ChevronRight size={13} />
            <PlanTitle title={plan.title} onRename={(title) => commit({ ...plan, title })} />
            <span className="draft-pill">{t("草稿")}</span>
          </div>
          <div className="step-nav">
            <button
              className={tab !== "delivery" && tab !== "checks" ? "active" : ""}
              onClick={() => setTab("cargo")}
            >
              <span>01</span>
              {t("装载布局")}
            </button>
            <i />
            <button
              className={tab === "delivery" ? "active" : ""}
              onClick={() => setTab("delivery")}
            >
              <span>02</span>
              {t("配送顺序")}
            </button>
            <i />
            <button
              className={tab === "checks" ? "active" : ""}
              onClick={() => setTab("checks")}
            >
              <span>03</span>
              {t("检查与复核")}
            </button>
          </div>
          <button
            className="text-button reset-project"
            onClick={() => setResetConfirm(true)}
          >
            <RotateCcw size={13} />
            {t("重置示例")}
          </button>
        </div>
        {team && <div className="team-toolbar">
          <span role={saveState === "failed" ? "alert" : "status"}>{team.status}</span>
          {team.saveButton}
          <button className="text-button" type="button" onClick={team.onReload}>{t("重新加载团队方案")}</button>
          <button className="text-button" type="button" disabled={!team.canRestore} onClick={() => {
            if (window.confirm(t("确认恢复团队工作区的上一个版本？"))) team.onRestorePrevious();
          }}>{t("恢复上一版本")}</button>
        </div>}
        <nav className="workspace-tabs" aria-label={t("Workspace panels")}>
          {tabs
            .filter((item) => item.id !== "inspector")
            .map((item) => (
              <button
                key={item.id}
                className={
                  tab === item.id ||
                  (tab === "inspector" && item.id === "cargo")
                    ? "active"
                    : ""
                }
                onClick={() => setTab(item.id)}
              >
                <item.icon size={18} />
                {item.label}
              </button>
            ))}
        </nav>
        <main
          className={`workspace mobile-${tab}`}
          style={
            { "--manifest-width": `${manifestWidth}px` } as React.CSSProperties
          }
        >
          <ProjectExplorer
            workspace={workspace}
            open={projectDrawer}
            selectedOrder={currentOrder?.key ?? ""}
            onClose={() => setProjectDrawer(false)}
            onBackup={() => setBackupDialog(true)}
            onSwitch={(id, order) => {
              if (id === workspace.activeId) {
                if (order) selectOrder(order);
                return true;
              }
              if (onSwitchProject(id, order)) return true;
              say(storageError);
              return false;
            }}
            onCreate={(title, folder) => {
              if (onCreateProject(title, folder)) return true;
              say(storageError);
              return false;
            }}
          />
          <aside className="left-panel">
            <div className="panel-scroll">
              <div
                hidden={tab !== "cargo" && tab !== "inspector"}
                className="cargo-panel-container"
                ref={cargoPanel}
                tabIndex={-1}
              >
                <CargoList
                  onSmart={smartAction}
                  plan={plan}
                  orders={orders}
                  selectedOrder={currentOrder}
                  onOrderSelect={selectOrder}
                  onAddOrder={(reference, address) => {
                    try {
                      const id = randomId();
                      if (!commit(addProjectOrder(plan, id, reference, address))) return false;
                      selectOrder(id);
                      return true;
                    } catch (error) {
                      say(t(error instanceof Error ? error.message : "无法保存订单"));
                      return false;
                    }
                  }}
                  onToggle={toggleHidden}
                  onShowAll={showAll}
                  onDragStart={startCardDrag}
                  selected={selected}
                  onSelect={setSelected}
                  onDetails={choose}
                  onImport={() => importRef.current?.click()}
                  onConfirmOrderLines={(lines, mode) => {
                    if (!commit(mergeOrderLines(plan, lines, mode)))
                      throw new Error("Order import could not be saved.");
                  }}
                  onFocusScene={() => {
                    setSceneFocus(null);
                    setLayer("all");
                    openScene();
                  }}
                  onLocate={locatePack}
                  onPrintLabels={setPrintLabelIds}
                  onApplyPacking={(packs, holds) => {
                    const next = packs.reduce(
                      (draft, pack) =>
                        appendOrderPackage(
                          draft,
                          {
                            ...pack,
                            id: "P-" + randomId().slice(0, 8).toUpperCase(),
                          },
                          randomId,
                        ),
                      plan,
                    );
                    if (!commit(updateWarehousePackingHolds(next, holds)))
                      throw new Error("Packing proposal could not be saved.");
                    if (packs.length) setYardVisible(true);
                    say(t(packs.length ? `${packs.length} packs added to the staging yard` : "Warehouse review list updated."));
                  }}
                  onAdd={(c) => {
                    try {
                      if (
                        !commit(appendOrderPackage(plan, c, () => randomId()))
                      )
                        return false;
                    } catch (err) {
                      say(
                        t(
                          err instanceof Error
                            ? err.message
                            : "Package could not be saved.",
                        ),
                      );
                      return false;
                    }
                    setSelected(c.id);
                    say(t("已添加到待装区，可在详情中装车"));
                    return true;
                  }}
                />
              </div>
              <div hidden={tab !== "vehicle"} className="feature-panel">
                <VehiclePanel
                  vehicle={plan.vehicle}
                  onChange={changeVehicle}
                  onError={say}
                />
              </div>
              <div hidden={tab !== "delivery"} className="feature-panel">
                <DeliveryPanel
                  plan={plan}
                  onChange={commit}
                  onError={say}
                  onNext={nextUnload}
                  onReset={resetUnload}
                  onOpenManifest={() => setDriverManifestOpen(true)}
                />
              </div>
              <div hidden={tab !== "checks"} className="feature-panel">
                <ChecksPanel
                  plan={plan}
                  warnings={warnings}
                  onSelect={locatePack}
                  onChange={commit}
                  onBalanceTargetChange={(balanceTargetPct) => {
                    if (
                      balanceTargetPct !==
                      (plan.balanceTargetPct ?? DEFAULT_BALANCE_TARGET)
                    )
                      commit({ ...plan, balanceTargetPct });
                  }}
                />
              </div>
            </div>
            <div
              {...separatorProps}
              className="panel-resizer"
              role="separator"
              aria-label={t("Resize product panel")}
              aria-orientation="vertical"
              aria-valuemin={320}
              aria-valuemax={600}
              aria-valuenow={Math.round(manifestWidth)}
              tabIndex={0}
            >
              <span>⋮</span>
            </div>
          </aside>
          <section className="center-workspace">
            <div ref={sceneNavigation} className="scene-navigation" data-focused={Boolean(sceneFocus)}>
              <button type="button" className="secondary scene-back" onClick={backToCargo}>
                <ArrowLeft size={16} />{t("Back to cargo")}
              </button>
              {sceneFocus && <button type="button" className="secondary" onClick={() => {
                setSceneFocus(null);
                setLayer("all");
              }}><Box size={16} />{t("Show whole layout")}</button>}
            </div>
            <section className="scene-card" ref={sceneRef}>
              <div className="scene-topbar">
                <div>
                  <span className="eyebrow">LOAD CONFIGURATION</span>
                  <h1>{t("Load layout")}</h1>
                  <p>{t("双击 / 双击触控可自动装卸；拖拽仍可用。")}</p>
                </div>
                <button
                  className="icon-btn"
                  aria-label={t("全屏场景")}
                  onClick={() => {
                    if (document.fullscreenElement) document.exitFullscreen();
                    else
                      sceneRef.current
                        ?.requestFullscreen?.()
                        .catch(() => say(t("当前浏览器不支持全屏")));
                  }}
                >
                  <Expand size={17} />
                </button>
              </div>
              <div className="scene-meta">
                <span>
                  <Truck size={13} />
                  {plan.vehicle.plate}
                </span>
                <span>
                  {fmt(plan.vehicle.length)} × {fmt(plan.vehicle.width)}{" "}
                  {t("m 车板")}
                </span>
                <span className="reference-pill">{t("参考车辆")}</span>
              </div>
              {sceneRequested ? <Suspense
                fallback={
                  <div className="scene-loading">
                    <LoaderCircle size={25} className="spin" />
                    {t("正在构建 3D 场景…")}
                  </div>
                }
              >
                <TruckScene
                  labelDensity={labelDensity}
                  plan={plan}
                  selected={selected}
                  focus={sceneFocus}
                  selectedLot={currentOrder?.lotId ?? null}
                  view={view}
                  mode={mode}
                  layer={layer}
                  explode={explode}
                  snap={snap}
                  yardVisible={yardVisible}
                  onReady={(api) => {
                    sceneApi.current = api;
                  }}
                  onDropCargo={dropCargo}
                  onSmartAction={smartAction}
                  onSelect={choose}
                  onMove={(c) => {
                    setSelected(c.id);
                    apply(c);
                  }}
                  onError={say}
                />
              </Suspense> : (
                <div className="scene-loading">
                  <button className="secondary" onClick={() => setSceneRequested(true)}>{t("Load 3D view")}</button>
                </div>
              )}
              <div className="scene-side-tools">
                <button
                  className={yardVisible ? "active" : ""}
                  aria-label={t("切换待装区显示")}
                  title={yardVisible ? t("只看货车") : t("显示待装区")}
                  onClick={() => setYardVisible(!yardVisible)}
                >
                  <Package size={17} />
                </button>
                <button
                  className={explode ? "active" : ""}
                  aria-label={t("切换分层展开")}
                  title={t("分层展开（仅展示）")}
                  onClick={() => {
                    setExplode(!explode);
                    if (!explode) setMode("orbit");
                  }}
                >
                  <Layers3 size={17} />
                </button>
                <button
                  aria-label={t("查看操作帮助")}
                  title={t("操作帮助")}
                  onClick={() => setHelp(true)}
                >
                  <MousePointer2 size={17} />
                </button>
              </div>
              <div className="layer-control">
                <button
                  className="yard-focus-button"
                  onClick={() => setYardVisible(!yardVisible)}
                >
                  <Package size={12} />
                  {yardVisible ? t("货车 + 待装区") : t("聚焦货车")}
                </button>
                <Layers3 size={13} />
                <select
                  aria-label={t("显示货物层级")}
                  value={layer}
                  onChange={(e) => setLayer(e.target.value as Layer)}
                >
                  <option value="all">{t("全部层级")}</option>
                  <option value="lower">{t("仅下层")}</option>
                  <option value="upper">{t("仅上层")}</option>
                </select>
                <select
                  aria-label={t("Package labels")}
                  value={labelDensity}
                  onChange={(e) =>
                    setLabelDensity(e.target.value as LabelDensity)
                  }
                >
                  <option value="id">{t("IDs only")}</option>
                  <option value="compact">{t("Selected details")}</option>
                  <option value="detail">{t("All details")}</option>
                </select>
                {explode && <span>{t("分解展示 · 非实际层高")}</span>}
                {plan.cargo.some((c) => c.hidden) && (
                  <button className="hidden-scene-badge" onClick={showAll}>
                    {t("已隐藏")}
                    {plan.cargo.filter((c) => c.hidden).length}{" "}
                    {t("包 · 显示全部")}
                  </button>
                )}
              </div>
              <div className="view-toolbar">
                <div className="view-switch">
                  {(
                    [
                      { id: "perspective", label: t("全景"), icon: Box },
                      { id: "top", label: t("俯视"), icon: Grid2X2 },
                      { id: "rear", label: t("车尾"), icon: PanelRight },
                      { id: "side", label: t("侧视"), icon: Truck },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      className={view === v.id ? "active" : ""}
                      onClick={() => setView(v.id)}
                    >
                      <v.icon size={15} />
                      <span>{v.label}</span>
                    </button>
                  ))}
                </div>
                <span className="toolbar-separator" />
                <button
                  className={`tool-btn ${mode === "move" ? "active" : ""}`}
                  disabled={explode}
                  onClick={() => setMode(mode === "move" ? "orbit" : "move")}
                  title={t("观察与移动模式切换")}
                >
                  <Move size={16} />
                  <span>{mode === "move" ? t("移动") : t("观察")}</span>
                </button>
                <button
                  className={`tool-btn ${snap ? "active" : ""}`}
                  onClick={() => setSnap(!snap)}
                  aria-pressed={snap}
                >
                  <Magnet size={16} />
                  <span>{t("吸附")}</span>
                </button>
                <span className="toolbar-separator" />
                <button
                  className="icon-btn"
                  aria-label={t("撤销")}
                  disabled={!history.past.length}
                  onClick={undo}
                >
                  <Undo2 size={16} />
                </button>
                <button
                  className="icon-btn"
                  aria-label={t("重做")}
                  disabled={!history.future.length}
                  onClick={redo}
                >
                  <Redo2 size={16} />
                </button>
              </div>
              <div className="scene-caption">
                <span className="axis-symbol">↖</span>
                <span>{t("左右以车尾面向车头为准")}</span>
                <span className="scene-gesture">
                  {mode === "move"
                    ? t("拖到待装区暂存 · 拖到车板装车")
                    : t("拖动旋转 · 可从清单拖入")}
                </span>
              </div>
            </section>
            {lastHandling && (
              <section
                className="handling-result"
                aria-label={t("自动操作结果")}
              >
                <div>
                  <Sparkles size={15} />
                  <strong>{t("自动操作结果")}</strong>
                  <span>{lastHandling.targetId}</span>
                </div>
                <ul>
                  {lastHandling.moves.map((m) => (
                    <li key={m.id}>
                      <button onClick={() => choose(m.id)}>{m.id}</button>
                      <span>
                        {t(
                          m.action === "loaded"
                            ? "已装车"
                            : m.action === "unloaded"
                              ? "已卸"
                              : m.action === "relocated"
                                ? "已重新摆放"
                                : "留在待装区",
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  className="secondary"
                  onClick={undo}
                  aria-label={t("一步撤销本次装卸")}
                >
                  <Undo2 size={13} />
                  {t("撤销")}
                </button>
              </section>
            )}
            <div className="load-summary">
              <div>
                <span className="summary-icon">
                  <Package size={18} />
                </span>
                <span>
                  {t("已装包装")}
                  <strong>
                    {loaded.length}
                    <small>
                      {" "}
                      / {plan.cargo.length} {t("包")}
                    </small>
                  </strong>
                </span>
              </div>
              <div>
                <span className="summary-icon">
                  <Layers3 size={18} />
                </span>
                <span>
                  {mass.complete ? t("录入货重") : t("参考估算")}
                  <strong>
                    {(mass.kg / 1000).toFixed(2)}
                    <small> t</small>
                  </strong>
                </span>
              </div>
              <button
                className="summary-review"
                onClick={() => setTab("checks")}
              >
                <span className="summary-icon amber">
                  <ClipboardCheck size={18} />
                </span>
                <span>
                  {t("待复核事项")}
                  <strong>
                    {warnings.length}
                    <small>
                      {" "}
                      {t("项")}
                      {errors ? t(` · ${errors} 项冲突`) : ""}
                    </small>
                  </strong>
                </span>
                <ChevronRight size={16} />
              </button>
              <button className="auto-button" onClick={autoLoad}>
                <Sparkles size={15} />
                <span>{t("Balance and load staged cargo")}</span>
              </button>
            </div>
            {tab !== "checks" && <LoadBalanceSummary plan={plan} />}
            <section className="delivery-strip">
              <div className="strip-heading">
                <h2>
                  <MapPin size={15} />
                  {t("配送顺序")}
                </h2>
                <span>{t("装载与卸货相互关联")}</span>
                <button
                  className="text-button"
                  onClick={() => setTab("delivery")}
                >
                  {t("管理地址与 Note")}
                  <ArrowRight size={13} />
                </button>
              </div>
              <div className="stops-row">
                {deliveryStops(plan).map(({ key, address, orders }, i) => {
                  const ids = new Set(orders.map(order => order.id));
                  const first = orders[0];
                  const cargo = plan.cargo.filter((c) => ids.has(c.lot)),
                    done = cargo.filter((c) => c.status === "unloaded").length;
                  return (
                    <button
                      className={`stop-card ${first.id}`}
                      key={key}
                      onClick={() => setTab("delivery")}
                    >
                      <span
                        className="stop-number"
                        style={{ color: colorForLot(first.id) }}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <strong>
                          {orders.length > 1 ? t(`${orders.length} 张订单`) : first.name}
                          <small>{t(`第 ${i + 1} 站`)}</small>
                        </strong>
                        <span>
                          {address || t("地址待填写")}
                          {orders.some(order => order.orderRef) && ` · ${orders.map(order => order.orderRef || order.name).join(", ")}`}
                        </span>
                        <p>
                          <Package size={12} />
                          {cargo.length} {t("包")}
                          {done > 0 ? t(` · 已卸 ${done} 包`) : ""}
                          {orders.length === 1 && <span className="stop-note">{first.note}</span>}
                        </p>
                      </div>
                      <ChevronRight size={15} />
                    </button>
                  );
                })}
              </div>
            </section>
            <footer className="workspace-footer">
              <span>
                <ShieldCheck size={12} />
                {t("规划辅助原型 · 轴荷、承压、固定与吊装需人工复核")}
              </span>
              <span>
                {t(team ? "团队工作区" : "本机工作区")} <span className="tiny-dot" />
              </span>
            </footer>
          </section>
          <aside
            className={`right-panel inspector-drawer ${tab === "inspector" ? "is-open" : ""}`}
            aria-label={t("Package details")}
            aria-hidden={tab !== "inspector"}
            inert={tab !== "inspector"}
          >
            <button
              className="inspector-close"
              aria-label={t("Close package details")}
              onClick={() => setTab("cargo")}
            >
              <X size={19} />
              {t("Back to cargo")}
            </button>
            <div className="panel-scroll">{inspector}</div>
          </aside>
        </main>
        <nav className="mobile-nav" aria-label={t("手机工作面板")}>
          {tabs.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? "active" : ""}
              onClick={() => setTab(t.id)}
            >
              <t.icon size={20} />
              <span>{t.label}</span>
              {t.id === "checks" && <i>{warnings.length}</i>}
            </button>
          ))}
        </nav>
        <input
          ref={importRef}
          type="file"
          hidden
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const imported = parsePlan(await f.text());
              if (!onRecover()) {
                say(storageError);
                return;
              }
              if (!commit(imported)) return;
              setOrderKey("");
              setSelected(imported.cargo[0]?.id ?? null);
              say(t("方案已导入，请查看装载检查"));
            } catch (err) {
              say(err instanceof Error ? err.message : t("导入失败"));
            }
            e.target.value = "";
          }}
        />
        {backupDialog && <WorkspaceBackupDialog workspace={workspace} team={Boolean(team)}
          onClose={() => setBackupDialog(false)} onRestore={onRestoreWorkspace} />}
        {externalDrag && (
          <div
            className="external-drag-ghost"
            style={{ left: externalDrag.x + 12, top: externalDrag.y - 32 }}
          >
            <Package size={16} />
            <strong>{externalDrag.id}</strong>
            <span>{t("拖到货车 / 待装区松开")}</span>
          </div>
        )}
        {toast && (
          <div className="toast" role="status">
            <span>
              <Check size={16} />
            </span>
            {t(toast)}
            <button aria-label={t("关闭提示")} onClick={() => setToast("")}>
              <X size={14} />
            </button>
          </div>
        )}
        {help && (
          <div className="modal-backdrop" onClick={() => setHelp(false)}>
            <section
              className="help-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="help-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="icon-btn close-modal"
                aria-label={t("关闭帮助")}
                onClick={() => setHelp(false)}
              >
                <X size={20} />
              </button>
              <span className="eyebrow">GET STARTED</span>
              <h2 id="help-title">{t("从一包货物开始。")}</h2>
              <ol>
                <li>
                  <strong>{t("选择车辆与货物")}</strong>
                  <p>
                    {t("参考车板可改尺寸。点击包装标签或货物清单查看详情。")}
                  </p>
                </li>
                <li>
                  <strong>{t("观察，或精确移动")}</strong>
                  <p>
                    {t(
                      "默认拖动旋转。切换“移动”后拖动包装到货车或待装区；清单右侧手柄支持手机拖入。点击详情按钮也可转移。输入框单位可换算。",
                    )}
                  </p>
                </li>
                <li>
                  <strong>{t("先装后送，先卸先送")}</strong>
                  <p>
                    {t(
                      "可添加多条配送记录及同地址订单，使用上移／下移调整顺序；货物可改所属单。隐藏只影响显示，不取消承托。",
                    )}
                  </p>
                </li>
                <li>
                  <strong>{t("智能装卸")}</strong>
                  <p>
                    {t(
                      "智能操作会先把阻挡货物暂存，卸下目标，再按可用支撑位置重新装回；放不下的保留在待装区。",
                    )}
                  </p>
                </li>
                <li>
                  <strong>{t("每次卸货后重新检查")}</strong>
                  <p>
                    {t(
                      "检查页显示支撑缺口与数据不足；不会自动认证稳定性或吊装安全。",
                    )}
                  </p>
                </li>
              </ol>
              <div className="help-actions">
                <button
                  className="secondary"
                  onClick={() =>
                    say(
                      t(
                        exportRecoveryBackup()
                          ? "Recovery backup exported"
                          : "No recovery backup is available",
                      ),
                    )
                  }
                >
                  {t("Export recovery backup")}
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    setHelp(false);
                    importRef.current?.click();
                  }}
                >
                  <FileInput size={15} />
                  {t("导入方案")}
                </button>
                <button className="secondary" onClick={() => window.print()}>
                  <Printer size={15} />
                  {t("打印清单")}
                </button>
                <button className="primary" onClick={() => setHelp(false)}>
                  {t("开始规划")}
                  <ArrowRight size={15} />
                </button>
              </div>
              <p className="hint">
                {t(
                  "方案只保存在当前浏览器。跨设备请导出 JSON，再在另一台设备导入；当前没有云端同步。",
                )}
              </p>
            </section>
          </div>
        )}
        {resetConfirm && (
          <div className="modal-backdrop">
            <section
              className="help-modal compact"
              role="dialog"
              aria-modal="true"
              aria-labelledby="reset-title"
            >
              <h2 id="reset-title">{t("恢复五包货物示例？")}</h2>
              <p>{t("当前方案会被替换，你可以随后撤销恢复。")}</p>
              <div className="help-actions">
                <button
                  className="secondary"
                  onClick={() => setResetConfirm(false)}
                >
                  {t("取消")}
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    if (!onRecover()) {
                      say(storageError);
                      return;
                    }
                    if (!commit(createSeed())) return;
                    setOrderKey("");
                    setSelected("L1-A");
                    setResetConfirm(false);
                    setLayer("all");
                    setExplode(false);
                  }}
                >
                  {t("恢复示例")}
                </button>
              </div>
            </section>
          </div>
        )}
        {vehiclePreview && (
          <Suspense fallback={<p role="status" className="toast">{t("Checking the new vehicle…")}</p>}>
            <VehicleChangeDialog
              {...vehiclePreview}
              current={plan}
              onClose={() => setVehiclePreview(null)}
              onApply={(next) => {
                if (!commit(next)) return;
                setVehiclePreview(null);
                setYardVisible(true);
                say(t("Vehicle and load layout updated."));
              }}
            />
          </Suspense>
        )}
        {printLabelIds ? (
          <>
            <PackageLabelsDialog
              plan={plan}
              ids={printLabelIds}
              onClose={() => setPrintLabelIds(null)}
            />
            <section
              className="print-sheet print-label-sheet"
              aria-hidden="true"
            >
              <PackageLabels plan={plan} ids={printLabelIds} />
            </section>
          </>
        ) : (
          <PrintManifest plan={plan} />
        )}
        {driverManifestOpen && (
          <DriverManifestDialog plan={plan} publication={team?.publication} onClose={() => setDriverManifestOpen(false)} />
        )}
        <LoadingAlarm warnings={ruleWarnings} onLocate={locatePack} onDetails={() => setTab("checks")} />
      </div>
    </LengthUnitContext.Provider>
  );
}
