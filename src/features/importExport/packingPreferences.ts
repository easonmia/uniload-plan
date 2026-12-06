import { validPackingLimits } from "../../domain/orderPacking";
import type { PackingLimits } from "../../domain/orderPacking";

const key = "loadplan.packing-defaults";
const defaults: PackingLimits = {
  maxWidthMm: 1200,
  maxHeightMm: 600,
  bearerMm: 150,
};

export function readPackingDefaults(
  storage?: Pick<Storage, "getItem">,
): PackingLimits {
  try {
    const saved: unknown = JSON.parse(
      (storage ?? localStorage).getItem(key) ?? "null",
    );
    if (validPackingLimits(saved)) return saved;
  } catch {
    // Private browsing or malformed preferences can make storage unavailable.
  }
  return { ...defaults };
}

export function savePackingDefaults(
  limits: PackingLimits,
  storage?: Pick<Storage, "setItem">,
) {
  if (!validPackingLimits(limits)) return false;
  try {
    (storage ?? localStorage).setItem(key, JSON.stringify(limits));
    return true;
  } catch {
    return false;
  }
}
