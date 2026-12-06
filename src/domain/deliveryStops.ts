import type { Lot, Plan } from "./types";
import { randomId } from "./randomId";

export const UNASSIGNED_LOT = "unassigned";

export interface DeliveryStop {
  key: string;
  address: string;
  orders: Lot[];
}

export function hasUnusedUnassignedLot(plan: Plan): boolean {
  return plan.lots.some(lot => lot.id === UNASSIGNED_LOT && !lot.orderRef &&
    !lot.address && !lot.note && !lot.customerName && lot.name === "Unassigned") &&
    !plan.cargo.some(pack => pack.lot === UNASSIGNED_LOT);
}

export function addressKey(address: string): string {
  return address.trim().replace(/\s+/g, " ").toLowerCase();
}

export function deliveryStops(plan: Plan): DeliveryStop[] {
  const hideUnassigned = hasUnusedUnassignedLot(plan);
  const groups = new Map<string, DeliveryStop>();
  for (const order of plan.lots) {
    if (hideUnassigned && order.id === UNASSIGNED_LOT) continue;
    const key = order.stopId ? `stop:${order.stopId}` : `order:${order.id}`;
    const stop = groups.get(key);
    if (stop) stop.orders.push(order);
    else groups.set(key, { key, address: order.address.trim(), orders: [order] });
  }
  return [...groups.values()];
}

export function deliveryIndices(plan: Plan): ReadonlyMap<string, number> {
  return new Map(deliveryStops(plan).flatMap(({ orders }, index) =>
    orders.map(order => [order.id, index] as const)));
}

function endOfStop(orders: Lot[], stopId: string): number {
  return orders.reduce((end, order, index) => order.stopId === stopId ? index + 1 : end, 0);
}

export function assignDeliveryStop(
  plan: Plan,
  orderId: string,
  targetId: string | null,
  createId = randomId,
): Plan {
  const order = plan.lots.find(item => item.id === orderId);
  if (!order || orderId === targetId) return plan;
  if (targetId === null) {
    if (!order.stopId) return plan;
    const lots = plan.lots.filter(item => item.id !== orderId);
    const index = endOfStop(lots, order.stopId) || plan.lots.indexOf(order);
    lots.splice(index, 0, { ...order, stopId: undefined });
    return { ...plan, lots };
  }
  const target = plan.lots.find(item => item.id === targetId);
  if (!target || !addressKey(order.address) || addressKey(order.address) !== addressKey(target.address))
    throw new Error("Choose an order with the same delivery address.");
  if (order.stopId && order.stopId === target.stopId) return plan;
  const stopId = target.stopId ?? createId();
  const lots = plan.lots
    .filter(item => item.id !== orderId)
    .map(item => item.id === targetId ? { ...item, stopId } : item);
  lots.splice(endOfStop(lots, stopId), 0, { ...order, stopId });
  return { ...plan, lots };
}

export function changeDeliveryAddress(plan: Plan, order: Lot, address: string): Plan {
  const next = addressKey(order.address) === addressKey(address)
    ? plan
    : assignDeliveryStop(plan, order.id, null);
  return { ...next, lots: next.lots.map(item => item.id === order.id ? { ...item, address } : item) };
}
