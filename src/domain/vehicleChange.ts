import { autoLoadStaged } from "./autoLoading";
import { assessPlan, dimensions, exceedsRatedPayload, supportRatio, validatePlacement } from "./geometry";
import type { Cargo, Plan, Vehicle } from "./types";

export function needsVehiclePreview(plan: Plan, vehicle: Vehicle) {
  const current = plan.vehicle;
  return plan.cargo.some(pack => pack.status === "loaded") &&
    (current.length !== vehicle.length || current.width !== vehicle.width ||
      current.deckHeight !== vehicle.deckHeight || current.maxHeight !== vehicle.maxHeight ||
      current.payloadKg !== vehicle.payloadKg || current.crane !== vehicle.crane);
}

export function previewVehicleChange(plan: Plan, vehicle: Vehicle) {
  const loaded = plan.cargo.filter(pack => pack.status === "loaded");
  const reasons = new Map<string, string>();

  for (const pack of loaded) {
    const issue = validatePlacement(pack, loaded, vehicle);
    if (issue) reasons.set(pack.id, issue);
  }

  // Walk upward so support changes propagate through the stack.
  const kept: Cargo[] = [];
  for (const pack of [...loaded].sort((a, b) => a.y - b.y)) {
    if (reasons.has(pack.id)) continue;
    const originalSupport = supportRatio(pack, loaded);
    if (supportRatio(pack, kept) + 1e-8 < Math.min(.98, originalSupport)) {
      reasons.set(pack.id, "Original supporting packages are no longer in place.");
    } else kept.push(pack);
  }

  const proposed: Plan = {
    ...plan,
    vehicle,
    cargo: plan.cargo.map(pack => {
      if (reasons.has(pack.id))
        return { ...pack, status: "staged", hidden: false, yardX: undefined, yardZ: undefined };
      if (pack.status !== "loaded" && pack.yardX !== undefined &&
          pack.yardX + dimensions(pack).width > -vehicle.width / 2 - .8 + .001)
        return { ...pack, yardX: undefined, yardZ: undefined };
      return pack;
    }),
  };
  const result = reasons.size
    ? autoLoadStaged(proposed, new Set(reasons.keys())).plan
    : proposed;
  const keptIds: string[] = [];
  const moves = result.cargo.flatMap((pack, index) => {
    const original = plan.cargo[index];
    if (pack.status === "loaded" && original.status === "loaded" &&
        pack.rotated === original.rotated &&
        (["x", "y", "z"] as const).every(axis => Math.abs(pack[axis] - original[axis]) < 1e-8)) {
      keptIds.push(pack.id);
      return [];
    }
    const reason = reasons.get(pack.id);
    if (!reason) return [];
    const fitsEmptyDeck = [false, true].some(rotated =>
      !validatePlacement({ ...pack, rotated, x: 0, y: 0, z: 0 }, [], vehicle)
    );
    return [{
      id: pack.id,
      name: pack.name,
      status: pack.status,
      position: pack.status === "loaded"
        ? { x: pack.x, z: pack.z, y: pack.y }
        : null,
      reason: fitsEmptyDeck ? reason : "Package does not fit on the new deck in either orientation.",
    }];
  });
  const measuredKg = result.cargo.reduce((total, pack) =>
    total + (pack.status === "loaded" ? pack.weightKg ?? 0 : 0), 0);
  return {
    plan: result, moves, keptIds, measuredKg,
    sequenceWarnings: assessPlan(result).filter(warning => warning.code === "sequence"),
    exceedsPayload: exceedsRatedPayload(measuredKg, vehicle),
  };
}

export type VehicleChangePreview = ReturnType<typeof previewVehicleChange>;
