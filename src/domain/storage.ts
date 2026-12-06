import { validateImportedOrderLines } from "./orderImport";
import { validatePackageComposition } from "./packageComposition";
import { validateTimberProfile } from "./timberLayers";
import { packingMaterials } from "./packingMaterial";
import { addressKey } from "./deliveryStops";
import type { Cargo, Plan } from "./types";
const numeric = (x: unknown, min = 0, max = 100) =>
  typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;
const str = (x: unknown, max = 2000) =>
  typeof x === "string" && x.length <= max;
export function parsePlan(raw: string): Plan {
  if (raw.length > 2_000_000) throw new Error("文件过大");
  const p = JSON.parse(raw);
  const fail = () => {
    throw new Error("方案格式无效：请导入本系统导出的 JSON 文件");
  };
  if (
    !p ||
    p.schema !== 1 ||
    !str(p.title) ||
    !str(p.note) ||
    (p.deckOnlySkus !== undefined && !str(p.deckOnlySkus, 500)) ||
    (p.balanceTargetPct !== undefined &&
      !numeric(p.balanceTargetPct, 0, 100)) ||
    !Array.isArray(p.cargo) ||
    p.cargo.length > 100 ||
    !p.vehicle ||
    !Array.isArray(p.lots) ||
    p.lots.length < 1 ||
    p.lots.length > 50
  )
    return fail();
  const v = p.vehicle;
  if (
    !["name", "plate", "brand", "color", "logo"].every((k) =>
      str(v[k], k === "logo" ? 1_000_000 : 2000),
    ) ||
    !/^#[0-9a-f]{6}$/i.test(v.color) ||
    typeof v.crane !== "boolean" ||
    !["length", "width", "deckHeight", "cabHeight", "maxHeight"].every((k) =>
      numeric(v[k], 0.1, 30),
    ) ||
    !(v.payloadKg === null || numeric(v.payloadKg, 1, 100000))
  )
    return fail();
  if (v.logo && !/^data:image\/(png|jpeg|webp);base64,/.test(v.logo))
    return fail();
  const lotIds = new Set<string>();
  const sharedAddresses = new Map<string, string>();
  for (const l of p.lots) {
    if (
      !l ||
      !str(l.id, 100) ||
      !l.id ||
      lotIds.has(l.id) ||
      ![l.name, l.address, l.note].every((x) => str(x)) ||
      (l.orderRef !== undefined && !str(l.orderRef, 100)) ||
      (l.customerName !== undefined && !str(l.customerName, 200)) ||
      (l.stopId !== undefined && (!str(l.stopId, 100) || !l.stopId.trim()))
    )
      return fail();
    lotIds.add(l.id);
    if (l.stopId !== undefined) {
      const address = addressKey(l.address);
      const existing = sharedAddresses.get(l.stopId);
      if (!address || (existing !== undefined && existing !== address)) return fail();
      sharedAddresses.set(l.stopId, address);
    }
  }
  const ids = new Set();
  for (const c of p.cargo as Cargo[]) {
    if (
      !c ||
      !str(c.id, 100) ||
      !c.id ||
      ids.has(c.id) ||
      !str(c.name) ||
      !str(c.note) ||
      !lotIds.has(c.lot) ||
      !["timber", "plywood", "custom"].includes(c.kind) ||
      !["loaded", "staged", "unloaded"].includes(c.status) ||
      typeof c.rotated !== "boolean"
    )
      return fail();
    ids.add(c.id);
    try {
      validateTimberProfile(c);
      validatePackageComposition(c);
    } catch {
      return fail();
    }
    if (c.productCode !== undefined && !str(c.productCode, 100)) return fail();
    if (c.packingMaterial !== undefined && !Object.hasOwn(packingMaterials, c.packingMaterial)) return fail();
    if (
      (c.hidden !== undefined && typeof c.hidden !== "boolean") ||
      (c.yardX !== undefined && !numeric(c.yardX, -2000, 0)) ||
      (c.yardZ !== undefined && !numeric(c.yardZ, 0, 2000))
    )
      return fail();
    if (
      ![
        "length",
        "width",
        "height",
        "unitWidth",
        "unitHeight",
        "bearerWidth",
      ].every((k) => numeric(c[k as keyof Cargo], 0.001, 30)) ||
      !["x", "y", "z", "bearerHeight"].every((k) =>
        numeric(c[k as keyof Cargo], 0, 100),
      ) ||
      !["quantity", "perLayer"].every(
        (k) =>
          numeric(c[k as keyof Cargo], 1, 100000) &&
          Number.isInteger(c[k as keyof Cargo]),
      ) ||
      !numeric(c.bearerCount, 0, 20) ||
      !Number.isInteger(c.bearerCount) ||
      (c.bearerDirection !== undefined && !["across", "along"].includes(c.bearerDirection)) ||
      ![c.weightKg, c.estimatedKg].every(
        (n) => n === null || numeric(n, 0, 100000),
      )
    )
      return fail();
  }

  if (!validateImportedOrderLines(p)) return fail();
  for (const lot of p.lots)
    if (lot.customerName !== undefined)
      lot.customerName = lot.customerName.trim() || undefined;
  for (const cargo of p.cargo)
    if (cargo.productCode !== undefined)
      cargo.productCode = cargo.productCode.trim() || undefined;
  return p as Plan;
}
export const STORAGE_KEY = "loadplan.studio.v1";
export function checkedPlan(p: Plan): Plan {
  return parsePlan(JSON.stringify(p));
}
