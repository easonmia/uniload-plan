import { sideLoads } from "./autoLoading";
import { unloadBlockers } from "./geometry";
import { deliveryStops } from "./deliveryStops";
import type { Plan } from "./types";

export function previewUnloadStops(plan: Plan) {
  let aboard = plan.cargo.filter((pack) => pack.status === "loaded");
  return deliveryStops(plan).flatMap((stop, index) => {
    const orders = new Set(stop.orders.map(order => order.id));
    const expected = plan.cargo.filter(
      (pack) => orders.has(pack.lot) && pack.status !== "unloaded",
    );
    if (!expected.length) return [];
    const unloadIds: string[] = [];
    const blocked: { cargoId: string; blockerIds: string[] }[] = [];
    const due = aboard
      .filter((pack) => orders.has(pack.lot))
      .sort((a, b) => b.y - a.y);
    for (const pack of due) {
      const blockerIds = unloadBlockers(pack, aboard).map(
        (blocker) => blocker.id,
      );
      if (blockerIds.length) blocked.push({ cargoId: pack.id, blockerIds });
      else {
        unloadIds.push(pack.id);
        aboard = aboard.filter((item) => item.id !== pack.id);
      }
    }
    return [
      {
        stop,
        index,
        unloadIds,
        blocked,
        stagedIds: expected
          .filter((pack) => pack.status === "staged")
          .map((pack) => pack.id),
        remaining: aboard.length,
        balance: sideLoads(aboard, plan.vehicle.width),
      },
    ];
  });
}
