import { hasUnusedUnassignedLot, UNASSIGNED_LOT } from "./delivery";
import { compositionFacts } from "./packageComposition";
import { orderIssues, packageOrderLineIds, remainingPieces } from "./orderImport";
import { inferPackingMaterial, isSheetMaterial } from "./packingMaterial";
import type { OrderLine } from "./orderImport";
import type { Cargo, PackageComposition, Plan } from "./types";

export interface PackingLimits {
  maxWidthMm: number;
  maxHeightMm: number;
  bearerMm: number;
}

export function validPackingLimits(value: unknown): value is PackingLimits {
  if (typeof value !== "object" || value === null) return false;
  const { maxWidthMm, maxHeightMm, bearerMm } = value as PackingLimits;
  return (
    [maxWidthMm, maxHeightMm, bearerMm].every(Number.isFinite) &&
    maxWidthMm >= 1 &&
    maxWidthMm <= 1200 &&
    maxHeightMm >= 1 &&
    maxHeightMm <= 3000 &&
    bearerMm >= 0 &&
    bearerMm <= 500 &&
    bearerMm < maxHeightMm
  );
}

const deliveryKey = (line: OrderLine) =>
  JSON.stringify([line.order, line.address]);

function matchingDelivery(plan: Plan, line: OrderLine) {
  const sibling = plan.cargo.find((pack) =>
    plan.orderLines?.some(
      (row) =>
        packageOrderLineIds(pack).includes(row.id) &&
        row.order === line.order &&
        row.address === line.address,
    ),
  );
  return (
    plan.lots.find((lot) => lot.id === sibling?.lot) ??
    plan.lots.find(
      (lot) => lot.orderRef === line.order && lot.address === line.address,
    )
  );
}

export function appendOrderPackage(
  plan: Plan,
  cargo: Cargo,
  newId: () => string,
): Plan {
  if (plan.cargo.length >= 100) throw new Error("当前方案最多 100 包");
  const sourceIds = packageOrderLineIds(cargo);
  if (!sourceIds.length) return { ...plan, cargo: [...plan.cargo, cargo] };
  const line = plan.orderLines?.find((row) => row.id === sourceIds[0]);
  if (!line || orderIssues(line).length)
    throw new Error("This order line is not ready to pack.");
  if (cargo.orderLineId && cargo.quantity > remainingPieces(plan, line))
    throw new Error(
      "Package quantity exceeds the remaining pieces on this order line.",
    );
  const existing = matchingDelivery(plan, line);
  if (!existing && plan.lots.length >= 50)
    throw new Error("A plan can hold up to 50 delivery records.");
  const lot = existing ?? {
    id: newId(),
    name: line.order,
    orderRef: line.order,
    address: line.address,
    note: "",
  };
  return {
    ...plan,
    lots: existing
      ? plan.lots
      : hasUnusedUnassignedLot(plan)
        ? plan.lots.map(item => item.id === UNASSIGNED_LOT ? lot : item)
        : [...plan.lots, lot],
    cargo: [...plan.cargo, { ...cargo, lot: lot.id }],
  };
}

export function proposeOrderPacking(plan: Plan, limits: PackingLimits) {
  const { maxWidthMm, maxHeightMm, bearerMm } = limits;
  if (!validPackingLimits(limits))
    throw new Error(
      "Set a width up to 1,200 mm and a height above the bearer height.",
    );
  const packs: Cargo[] = [];
  const skipped: {
    id: string;
    name: string;
    reason: "limits" | "capacity" | "delivery";
  }[] = [];
  const newDeliveries = new Set<string>();
  let pendingLines = 0;
  for (const line of plan.orderLines ?? []) {
    if (orderIssues(line).length || line.warehouseHold !== undefined) {
      pendingLines++;
      continue;
    }
    if (remainingPieces(plan, line) <= 0) continue;
    const pallet = line.measuredPallet;
    const groups =
      line.cutLengths?.map((group) => ({
        length: group.length,
        remaining: remainingPieces(plan, line, group.length),
      })) ??
      (line.length === null
        ? []
        : [{ length: line.length, remaining: remainingPieces(plan, line) }]);
    const material = line.packingMaterial ?? inferPackingMaterial(line.name);
    const sheet = isSheetMaterial(material);
    const perLayer =
      line.width === null
        ? 0
        : Math.min(
            1000,
            sheet
              ? Math.floor((maxWidthMm / 1000 + 1e-9) / line.width)
              : Math.ceil((maxWidthMm / 1000 - 1e-9) / line.width) - 1,
          );
    const rows =
      line.height === null
        ? 0
        : Math.min(
            100,
            Math.floor(((maxHeightMm - bearerMm) / 1000 + 1e-9) / line.height),
          );
    const limit = perLayer * rows;
    const fits = pallet
      ? pallet.width < maxWidthMm / 1000 - 1e-9 &&
        pallet.height <= maxHeightMm / 1000 + 1e-9
      : limit > 0;
    if (!fits) {
      skipped.push({ id: line.id, name: line.name, reason: "limits" });
      continue;
    }
    const needed = pallet
      ? 1
      : groups.reduce(
          (count, group) => count + Math.ceil(group.remaining / limit),
          0,
        );
    if (needed + packs.length + plan.cargo.length > 100) {
      skipped.push({ id: line.id, name: line.name, reason: "capacity" });
      continue;
    }
    const key = deliveryKey(line);
    if (!newDeliveries.has(key) && !matchingDelivery(plan, line)) {
      if (plan.lots.length + newDeliveries.size >= 50) {
        skipped.push({ id: line.id, name: line.name, reason: "delivery" });
        continue;
      }
      newDeliveries.add(key);
    }
    const common = {
      name: line.name.slice(0, 60),
      lot: "",
      productCode: line.sku,
      orderLineId: line.id,
      packingMaterial: material,
      kind: "custom" as const,
      x: 0,
      y: 0,
      z: 0,
      rotated: false,
      status: "staged" as const,
      note: "",
      bearerWidth: 0.09,
    };
    if (pallet) {
      packs.push({
        ...common,
        length: pallet.length,
        width: pallet.width,
        height: pallet.height,
        weightKg: pallet.weightKg,
        id: `packing-${packs.length + 1}`,
        quantity: line.pieces!,
        perLayer: 1,
        unitWidth: pallet.width,
        unitHeight: pallet.height,
        bearerHeight: 0,
        bearerCount: 0,
        estimatedKg: line.estimatedKg,
      });
      continue;
    }
    const { width, height, pieces } = line;
    if (width === null || height === null || pieces === null) continue;
    for (const group of groups) {
      let remaining = group.remaining;
      while (remaining > 0) {
        const quantity = Math.min(remaining, limit);
        const piece = {
          name: line.name.slice(0, 100),
          length: group.length,
          width,
          height,
        };
        const composition: PackageComposition = {
          layers: Array.from(
            { length: Math.ceil(quantity / perLayer) },
            (_, i) => [
              {
                ...piece,
                quantity: Math.min(perLayer, quantity - i * perLayer),
              },
            ],
          ),
        };
        const facts = compositionFacts(composition);
        const share =
          line.unit === "LM"
            ? (quantity * group.length) / line.quantity
            : quantity / pieces;
        packs.push({
          ...common,
          ...facts.size,
          id: `packing-${packs.length + 1}`,
          quantity,
          perLayer: facts.perLayer,
          unitWidth: width,
          unitHeight: height,
          bearerHeight: bearerMm / 1000,
          bearerCount: bearerMm === 0 ? 0 : 3,
          composition,
          weightKg: null,
          estimatedKg:
            line.estimatedKg === null ? null : line.estimatedKg * share,
        });
        remaining -= quantity;
      }
    }
  }
  return { packs, pendingLines, skipped };
}
