import { deliveryIndices } from "./deliveryStops";
import {
  dimensions,
  exceedsRatedPayload,
  overlapFootprint,
  suggestPlacement,
  unloadBlockers,
} from "./geometry";
import type { Cargo, Plan, Warning } from "./types";

export const DEFAULT_BALANCE_TARGET = 10;
type LoadingStrategy = "balance" | "left-edge" | "right-edge";
const massOf = (c: Cargo) => c.weightKg ?? c.estimatedKg;
const clampFraction = (value: number) => Math.max(0, Math.min(1, value));

export function sideLoads(cargo: Cargo[], deckWidth: number) {
  let leftKg = 0;
  let rightKg = 0;
  let unknown = 0;
  let estimated = 0;
  for (const c of cargo) {
    if (c.status !== "loaded") continue;
    const mass = massOf(c);
    if (mass === null) {
      unknown++;
      continue;
    }
    if (c.weightKg === null) estimated++;
    const fraction = clampFraction((deckWidth / 2 - c.x) / dimensions(c).width);
    leftKg += mass * fraction;
    rightKg += mass * (1 - fraction);
  }
  const total = leftKg + rightKg;
  const differenceKg = Math.abs(leftKg - rightKg);
  return {
    leftKg,
    rightKg,
    differenceKg,
    differencePct: total ? (differenceKg / total) * 100 : null,
    unknown,
    estimated,
  };
}

export function exceedsBalanceTarget(plan: Plan, differencePct: number | null) {
  return (
    differencePct !== null &&
    differencePct > (plan.balanceTargetPct ?? DEFAULT_BALANCE_TARGET) + 1e-8
  );
}

export function balanceWarnings(plan: Plan): Warning[] {
  const { differencePct } = sideLoads(plan.cargo, plan.vehicle.width);
  return exceedsBalanceTarget(plan, differencePct)
    ? [
        {
          code: "lateral-balance",
          level: "warning",
          title: "Left/right difference exceeds the planning target",
          detail:
            "Review package positions and confirm weights. This is a footprint estimate.",
        },
      ]
    : [];
}

export function findLoadingCandidate(
  plan: Plan,
  cargo: Cargo,
  strategy: LoadingStrategy = "balance",
): Cargo | null {
  const other = plan.cargo.filter((c) => c.id !== cargo.id);
  const loaded = other.filter((c) => c.status === "loaded");
  const measured = loaded.reduce(
    (sum, c) => sum + (c.weightKg ?? 0),
    cargo.weightKg ?? 0,
  );
  const stops = deliveryIndices(plan);
  const stop = stops.get(cargo.lot) ?? -1;
  if (exceedsRatedPayload(measured, plan.vehicle)) return null;
  const accept = (next: Cargo) =>
    !unloadBlockers(next, loaded).length &&
    !loaded.some(
      (c) =>
        c.y < next.y &&
        overlapFootprint(next, c) > 0.0001 &&
        stop > (stops.get(c.lot) ?? -1),
    );
  if (strategy !== "balance") {
    const edge = (width: number) =>
      strategy === "left-edge" ? 0 : plan.vehicle.width - width;
    return suggestPlacement(cargo, other, plan.vehicle, accept, {
      preferredX: edge,
      scoreX: (x, width) => Math.abs(x - edge(width)),
      targetScore: Infinity,
    });
  }
  const mass = massOf(cargo);
  if (mass === null || mass === 0)
    return suggestPlacement(cargo, other, plan.vehicle, accept);
  const sides = sideLoads(loaded, plan.vehicle.width);
  const difference = sides.leftKg - sides.rightKg;
  const center = plan.vehicle.width / 2;
  return suggestPlacement(cargo, other, plan.vehicle, accept, {
    preferredX: (width) =>
      center - clampFraction((1 - difference / mass) / 2) * width,
    scoreX: (x, width) =>
      Math.abs(
        difference + mass * (2 * clampFraction((center - x) / width) - 1),
      ),
    targetScore:
      ((sides.leftKg + sides.rightKg + mass) *
        (plan.balanceTargetPct ?? DEFAULT_BALANCE_TARGET)) /
      100,
  });
}

export function autoLoadStaged(plan: Plan, eligibleIds?: ReadonlySet<string>) {
  const stops = deliveryIndices(plan);
  const staged = plan.cargo
    .filter((c) => c.status === "staged" && (!eligibleIds || eligibleIds.has(c.id)))
    .sort(
      (a, b) =>
        (massOf(b) ?? -1) - (massOf(a) ?? -1) ||
        (stops.get(b.lot) ?? -1) - (stops.get(a.lot) ?? -1),
    );
  const pack = (
    queue: Cargo[],
    strategy: LoadingStrategy,
    keepEdge = false,
  ) => {
    let nextPlan = plan;
    let elevation = 0;
    const loadedIds: string[] = [];
    for (const c of queue) {
      const placed = findLoadingCandidate(
        nextPlan,
        c,
        keepEdge || !loadedIds.length ? strategy : "balance",
      );
      if (!placed) continue;
      nextPlan = {
        ...nextPlan,
        cargo: nextPlan.cargo.map((o) => (o.id === c.id ? placed : o)),
      };
      loadedIds.push(c.id);
      elevation += placed.y;
    }
    return {
      plan: nextPlan,
      loadedIds,
      remaining: staged.length - loadedIds.length,
      elevation,
    };
  };
  let best = pack(staged, "balance");
  const difference = (candidate: Plan) =>
    sideLoads(candidate.cargo, candidate.vehicle.width).differencePct;
  if (
    !best.remaining &&
    !best.elevation &&
    !exceedsBalanceTarget(plan, difference(best.plan))
  )
    return best;
  const longestFirst = [...staged].sort(
    (a, b) => Math.max(b.length, b.width) - Math.max(a.length, a.width),
  );
  // Edge anchors reserve contiguous deck space. Long loads can otherwise be blocked by short ones.
  for (const [queue, strategy, keepEdge] of [
    [staged, "left-edge", false],
    [staged, "right-edge", false],
    [longestFirst, "left-edge", false],
    [longestFirst, "right-edge", false],
    [staged, "left-edge", true],
    [staged, "right-edge", true],
  ] as const) {
    const alternative = pack(queue, strategy, keepEdge);
    const current = difference(best.plan) ?? Infinity;
    const proposed = difference(alternative.plan) ?? Infinity;
    if (
      alternative.remaining < best.remaining ||
      (alternative.remaining === best.remaining &&
        (proposed < current - 1e-8 ||
          ((proposed === current || Math.abs(proposed - current) <= 1e-8) &&
            alternative.elevation < best.elevation)))
    )
      best = alternative;
    if (!best.remaining && !best.elevation && difference(best.plan) === 0)
      break;
  }
  return best;
}
