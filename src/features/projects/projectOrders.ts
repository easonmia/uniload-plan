import { deliveryIndices, hasUnusedUnassignedLot, UNASSIGNED_LOT } from "../../domain/deliveryStops";
import type { Cargo, Plan } from "../../domain/types";

export interface ProjectOrder {
  key: string;
  reference: string;
  name: string;
  address: string;
  lotId: string | null;
  sequence: number | null;
  packs: Cargo[];
  kg: number;
  unknown: number;
  estimated: boolean;
  sourceLines: number;
}

export function sourceOrderKey(reference: string, address: string): string {
  return "source:" + JSON.stringify([reference, address]);
}

export function projectOrders(plan: Plan): ProjectOrder[] {
  const rows: ProjectOrder[] = [];
  const byOrderAndAddress = new Map<string, ProjectOrder>();
  const indices = deliveryIndices(plan);
  for (const lot of plan.lots) {
    const packs = plan.cargo.filter(pack => pack.lot === lot.id);
    if (lot.id === UNASSIGNED_LOT && hasUnusedUnassignedLot(plan)) continue;
    const row: ProjectOrder = {
      key: lot.id, reference: lot.orderRef || "", name: lot.name, address: lot.address,
      lotId: lot.id, sequence: (indices.get(lot.id) ?? -1) + 1, packs,
      kg: packs.reduce((total, pack) => total + (pack.weightKg ?? pack.estimatedKg ?? 0), 0),
      unknown: packs.filter(pack => pack.weightKg === null && pack.estimatedKg === null).length,
      estimated: packs.some(pack => pack.weightKg === null && pack.estimatedKg !== null),
      sourceLines: 0,
    };
    rows.push(row);
    const key = sourceOrderKey(row.reference, row.address);
    if (row.reference && !byOrderAndAddress.has(key)) byOrderAndAddress.set(key, row);
  }
  for (const line of plan.orderLines ?? []) {
    const key = sourceOrderKey(line.order, line.address);
    let row = byOrderAndAddress.get(key);
    if (!row) {
      row = { key, reference: line.order, name: line.order, address: line.address,
        lotId: null, sequence: null, packs: [], kg: 0, unknown: 0, estimated: false, sourceLines: 0 };
      rows.push(row);
      byOrderAndAddress.set(key, row);
    }
    row.sourceLines++;
  }
  return rows;
}

export function addProjectOrder(plan: Plan, id: string, reference: string, address: string): Plan {
  const lot = { id, name: reference, orderRef: reference, address, note: "" };
  if (hasUnusedUnassignedLot(plan)) {
    return { ...plan, lots: plan.lots.map(item => item.id === UNASSIGNED_LOT ? lot : item) };
  }
  if (plan.lots.length >= 50) throw new Error("A plan can hold up to 50 delivery records.");
  return { ...plan, lots: [...plan.lots, lot] };
}
