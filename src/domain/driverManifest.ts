import { deliveryStops } from "./deliveryStops";
import { assessPlan } from "./geometry";
import type { Plan } from "./types";

export function publicationIssue(plan: Plan): string | null {
  if (!plan.cargo.some(pack => pack.status === "loaded"))
    return "Load at least one package before publishing.";
  return assessPlan(plan).some(warning => warning.level === "error")
    ? "Resolve loading errors before publishing."
    : null;
}

export function driverManifest(plan: Plan) {
  return {
    title: plan.title,
    plate: plan.vehicle.plate,
    note: plan.note,
    stops: deliveryStops(plan).map(({ key, address, orders }) => ({
      key,
      address: address || orders[0].name,
      orders: orders.map(order => ({
        id: order.id,
        reference: order.orderRef || order.name,
        customer: order.customerName ?? "",
        note: order.note,
        packs: plan.cargo.filter(pack => pack.lot === order.id)
          .map(({ id, name, status }) => ({ id, name, status })),
      })),
    })),
  };
}

export type DriverManifest = ReturnType<typeof driverManifest>;
export interface PublishedManifest extends DriverManifest {
  projectId: string;
  publishedAt: string;
}
