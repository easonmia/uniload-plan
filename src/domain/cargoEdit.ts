import type { Cargo, Plan } from "./types";
import { unloadBlockers, validatePlacement } from "./geometry";
import { prepareYardEdit } from "./yard";
import {
  compositionFacts,
  validatePackageComposition,
} from "./packageComposition";
import { timberLayerFacts, validateTimberProfile } from "./timberLayers";
export interface CargoEditOptions {
  weightReconfirmed?: boolean;
}
export function cargoShapeChanged(a: Cargo, b: Cargo): boolean {
  return (
    (
      [
        "x",
        "y",
        "z",
        "length",
        "width",
        "height",
        "bearerHeight",
        "bearerCount",
        "bearerWidth",
        "bearerDirection",
        "rotated",
        "kind",
        "unitWidth",
        "unitHeight",
        "perLayer",
        "quantity",
      ] as const
    ).some((key) => a[key] !== b[key]) ||
    JSON.stringify(a.layerCounts) !== JSON.stringify(b.layerCounts) ||
    JSON.stringify(a.composition) !== JSON.stringify(b.composition)
  );
}
export function prepareCargoEdit(
  plan: Plan,
  next: Cargo,
  options: CargoEditOptions = {},
): Cargo {
  const old = plan.cargo.find((c) => c.id === next.id);
  if (!old) throw new Error("Package not found.");
  validateTimberProfile(next);
  validatePackageComposition(next);
  const changed = cargoShapeChanged(old, next);
  if (
    changed &&
    old.status === "loaded" &&
    unloadBlockers(old, plan.cargo).length
  )
    throw new Error("请先移开上层货物，再调整下层包装的位置或尺寸");
  if (!next.name.trim()) throw new Error("包装名称不能为空");
  if (next.status === "loaded") {
    const err = validatePlacement(next, plan.cargo, plan.vehicle);
    if (err) throw new Error(err);
  } else if (
    ![next.length, next.width, next.height].every(
      (n) => Number.isFinite(n) && n > 0,
    )
  )
    throw new Error("请输入有效的包装尺寸");
  const materialChange =
    (
      [
        "length",
        "width",
        "height",
        "kind",
        "quantity",
        "unitWidth",
        "unitHeight",
        "perLayer",
        "bearerHeight",
        "bearerCount",
        "bearerWidth",
        "bearerDirection",
      ] as const
    ).some((key) => old[key] !== next[key]) ||
    JSON.stringify(old.layerCounts) !== JSON.stringify(next.layerCounts) ||
    JSON.stringify(old.composition) !== JSON.stringify(next.composition);
  const updated = materialChange
    ? {
        ...next,
        weightKg: options.weightReconfirmed ? next.weightKg : null,
        estimatedKg: next.layerCounts
          ? timberLayerFacts(
              next.layerCounts,
              next.unitWidth,
              next.unitHeight,
              next.length,
            ).volume * 500
          : null,
      }
    : next;
  return prepareYardEdit(plan, updated);
}
/** Unchanged blur/unit conversions must not invalidate an existing measured mass. */
export function patchCargoDraft(c: Cargo, patch: Partial<Cargo>): Cargo {
  const changed = Object.entries(patch).some(([key, value]) => {
    const old = c[key as keyof Cargo];
    return typeof value === "number" && typeof old === "number"
      ? Math.abs(value - old) > 1e-9
      : JSON.stringify(value) !== JSON.stringify(old);
  });
  if (!changed) return c;
  let next: Cargo = { ...c, ...patch, weightKg: null, estimatedKg: null };
  if (next.composition) {
    try {
      const { size, quantity, perLayer } = compositionFacts(next.composition);
      next = { ...next, ...size, quantity, perLayer };
    } catch {
      /* The editor keeps invalid drafts available for correction. */
    }
  } else if (next.layerCounts)
    try {
      const f = timberLayerFacts(
        next.layerCounts,
        next.unitWidth,
        next.unitHeight,
        next.length,
      );
      next = {
        ...next,
        quantity: f.quantity,
        perLayer: f.perLayer,
        width: f.width,
        height: f.height,
        estimatedKg: f.volume * 500,
      };
    } catch {
      /* Keep invalid draft editable; commit validation rejects it. */
    }
  return next;
}
