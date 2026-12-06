import type { Cargo, Plan } from "./types";
import { unloadBlockers } from "./geometry";
import { parkCargo } from "./yard";
import { findLoadingCandidate } from "./autoLoading";
export interface HandlingMove {
  id: string;
  action: "loaded" | "unloaded" | "relocated" | "staged";
}
export interface HandlingResult {
  plan: Plan;
  moves: HandlingMove[];
  targetId: string;
  action: "load" | "unload";
}
/** A pure transaction: callers commit the final plan once, enabling one-step undo. */
export function smartHandle(plan: Plan, id: string): HandlingResult {
  const target = plan.cargo.find((c) => c.id === id);
  if (!target) throw new Error("Package not found.");
  let work: Plan = { ...plan, cargo: plan.cargo.map((c) => ({ ...c })) };
  const moves: HandlingMove[] = [];
  const replace = (c: Cargo) => {
    work = { ...work, cargo: work.cargo.map((o) => (o.id === c.id ? c : o)) };
  };
  if (target.status !== "loaded") {
    const placed = findLoadingCandidate(work, target);
    if (!placed)
      throw new Error(
        "No valid loading position is available. The package remains in the yard.",
      );
    replace({ ...placed, hidden: false });
    return {
      plan: work,
      moves: [{ id, action: "loaded" }],
      targetId: id,
      action: "load",
    };
  }
  const visited = new Set<string>(),
    blockers: Cargo[] = [];
  const visit = (c: Cargo) => {
    for (const above of unloadBlockers(c, work.cargo)) {
      if (visited.has(above.id)) continue;
      visited.add(above.id);
      visit(above);
      blockers.push(above);
    }
  };
  visit(target);
  blockers.sort((a, b) => b.y - a.y);
  for (const c of blockers) replace(parkCargo(work, c.id));
  replace(parkCargo(work, id, "unloaded"));
  moves.push({ id, action: "unloaded" });
  // Put original lower blockers back first so later blockers can use their new support.
  for (const c of [...blockers].reverse()) {
    const staged = work.cargo.find((o) => o.id === c.id)!;
    const placed = findLoadingCandidate(work, staged);
    if (placed) {
      replace({ ...placed, hidden: false });
      moves.push({ id: c.id, action: "relocated" });
    } else moves.push({ id: c.id, action: "staged" });
  }
  return { plan: work, moves, targetId: id, action: "unload" };
}
