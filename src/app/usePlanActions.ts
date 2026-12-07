import { autoLoadStaged, findLoadingCandidate } from "../domain/autoLoading";
import type { Dispatch, SetStateAction } from "react";
import { prepareCargoEdit } from "../domain/cargoEdit";
import type { CargoEditOptions } from "../domain/cargoEdit";
import type { Cargo, Plan } from "../domain/types";
import { round, unloadBlockers, validatePlacement } from "../domain/geometry";
import { nextToUnload } from "../domain/delivery";
import { smartHandle } from "../domain/smartHandling";
import type { HandlingResult } from "../domain/smartHandling";
import { parkCargo, transferAtPoint } from "../domain/yard";
interface Options {
  plan: Plan;
  current: Cargo | null;
  explode: boolean;
  snap: boolean;
  commit: (p: Plan) => boolean;
  say: (s: string) => void;
  t: (s: string) => string;
  setSelected: Dispatch<SetStateAction<string | null>>;
  setYardVisible: Dispatch<SetStateAction<boolean>>;
  setLastHandling: Dispatch<
    SetStateAction<Omit<HandlingResult, "plan"> | null>
  >;
}
export function usePlanActions({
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
}: Options) {
  const toggleHidden = (id: string) =>
    commit({
      ...plan,
      cargo: plan.cargo.map((c) =>
        c.id === id ? { ...c, hidden: !c.hidden } : c,
      ),
    });
  const showAll = () =>
    commit({
      ...plan,
      cargo: plan.cargo.map((c) => ({ ...c, hidden: false })),
    });
  const dropCargo = (
    id: string,
    x: number,
    z: number,
    target: "truck" | "yard",
  ) => {
    try {
      const next = transferAtPoint(plan, id, x, z, target, snap);
      if (
        commit({
          ...plan,
          cargo: plan.cargo.map((c) => (c.id === id ? next : c)),
        })
      ) {
        setSelected(id);
        say(
          target === "yard"
            ? t("已移至画面待装区")
            : t("已按放置位置装车，请复核支撑与固定"),
        );
      }
    } catch (e) {
      say((e as Error).message);
    }
  };
  const smartAction = (id: string) => {
    if (explode) {
      say(t("请先关闭分层展开，再放置货物"));
      return;
    }
    try {
      const result = smartHandle(plan, id);
      if (!commit(result.plan)) return;
      setSelected(id);
      setYardVisible(true);
      setLastHandling({
        moves: result.moves,
        targetId: id,
        action: result.action,
      });
      const relocated = result.moves.filter(
          (m) => m.action === "relocated",
        ).length,
        staged = result.moves.filter((m) => m.action === "staged").length;
      say(
        result.action === "load"
          ? t(`已装车 ${id}。`)
          : t(`已卸下 ${id}，重新摆放 ${relocated} 包，暂存 ${staged} 包。`),
      );
    } catch (e) {
      say(t((e as Error).message));
    }
  };
  const apply = (next: Cargo, options: CargoEditOptions = {}): boolean => {
    try {
      const updated = prepareCargoEdit(plan, next, options);
      if (
        !commit({
          ...plan,
          cargo: plan.cargo.map((c) => (c.id === next.id ? updated : c)),
        })
      )
        return false;
      say(t("Package changes applied."));
      return true;
    } catch (e) {
      say(t((e as Error).message));
      return false;
    }
  };
  const changeStatus = (id: string, status: Cargo["status"]) => {
    const c = plan.cargo.find((c) => c.id === id);
    if (!c) return;
    if (status !== "loaded" && c.status === "loaded") {
      const blocked = unloadBlockers(c, plan.cargo);
      if (blocked.length) {
        say(
          t(
            `请先移开 ${blocked.map((c) => c.id).join("、")}，不能直接移除下层货物`,
          ),
        );
        return;
      }
    }
    if (status === "loaded") {
      const candidate = findLoadingCandidate(plan, c);
      if (!candidate) {
        say(
          t(
            "没有找到可容纳且完整支撑的位置；保留在待装区，可手动设置位置与高度",
          ),
        );
        return;
      }
      commit({
        ...plan,
        cargo: plan.cargo.map((o) => (o.id === id ? candidate : o)),
      });
      say(t("已找到候选位置 · 支撑承压与固定仍需复核"));
    } else {
      try {
        const parked = parkCargo(plan, id, status);
        if (
          !commit({
            ...plan,
            cargo: plan.cargo.map((o) => (o.id === id ? parked : o)),
          })
        )
          return;
        setYardVisible(true);
        say(
          status === "unloaded"
            ? t(`${id} 已移到卸货区，请复查剩余载荷`)
            : t("已移到画面待装区"),
        );
        return true;
      } catch (e) {
        say((e as Error).message);
      }
    }
  };
  const deleteCargo = () => {
    if (!current) return;
    if (
      current.status === "loaded" &&
      unloadBlockers(current, plan.cargo).length
    ) {
      say(t("请先移开上层货物"));
      return;
    }
    commit({ ...plan, cargo: plan.cargo.filter((c) => c.id !== current.id) });
    setSelected(null);
    say(t("包装已删除，可撤销恢复"));
  };
  const autoLoad = () => {
    if (!plan.cargo.some((c) => c.status === "staged")) {
      say(t("没有待装货物，请先添加包装或将货物移回待装区"));
      return;
    }
    const result = autoLoadStaged(plan);
    const count = result.loadedIds.length;
    if (count && !commit(result.plan)) return;
    say(
      t(
        `已装 ${count} 包，${result.remaining} 包仍在待装区。自动摆放仅为候选。`,
      ),
    );
  };
  const nextUnload = () => {
    const next = nextToUnload(plan);
    if (!next) {
      say(t("当前站点货物被上方货物挡住，请先调整布局或单独处理并记录 Note"));
      return;
    }
    setSelected(next.id);
    changeStatus(next.id, "unloaded");
  };
  const resetUnload = () => {
    const cargo = plan.cargo.map((c) =>
      c.status === "unloaded" ? { ...c, status: "loaded" as const } : c,
    );
    const error = cargo.find(
      (c) => c.status === "loaded" && validatePlacement(c, cargo, plan.vehicle),
    );
    if (error) {
      say(t("原位置已被占用或车辆尺寸改变，请撤销操作或将货物重新装车"));
      return;
    }
    commit({ ...plan, cargo });
    say(t("已恢复本次模拟卸下的货物"));
  };
  const exportPlan = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(plan)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `loadplan-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    say(t("方案已导出，包含位置、地址和全部 Note"));
  };
  const nudge = (dx: number, dz: number) => {
    if (!current) return;
    apply({ ...current, x: round(current.x + dx), z: round(current.z + dz) });
  };
  return {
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
  };
}
