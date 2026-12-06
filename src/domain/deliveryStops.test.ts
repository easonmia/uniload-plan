import { expect, it } from "vitest";
import { nextToUnload, reorderStop } from "./delivery";
import { assessPlan, dimensions } from "./geometry";
import { buildPackageSummary } from "./packageSummary";
import { assignDeliveryStop, deliveryStops } from "./deliveryStops";
import { createSeed } from "./seed";
import { previewUnloadStops } from "./stopPreview";
import { checkedPlan } from "./storage";

function sameAddressPlan() {
  const plan = createSeed();
  const [first, other] = plan.lots;
  plan.lots.push({
    ...first,
    id: "order-three",
    orderRef: "SO-003",
    address: `  ${first.address.toUpperCase()}  `,
    note: "Ring on arrival",
  });
  const base = { ...plan.cargo[2], lot: first.id, weightKg: 100 };
  plan.cargo = [
    base,
    { ...base, id: "upper", lot: "order-three", y: base.y + dimensions(base).height },
    { ...base, id: "other", lot: other.id, z: 5 },
  ];
  return plan;
}

it("combines a visit explicitly, showing both orders and unloading the top pack first", () => {
  const plan = sameAddressPlan();
  expect(deliveryStops(plan)).toHaveLength(3);
  expect(nextToUnload(plan)).toBeNull();
  expect(assessPlan(plan).some(warning => warning.code === "sequence")).toBe(true);

  const combined = checkedPlan(assignDeliveryStop(plan, "order-three", "lot1", () => "shared"));
  const [first, second] = deliveryStops(combined);
  expect(first.orders.map(order => order.id)).toEqual(["lot1", "order-three"]);
  expect(second.orders.map(order => order.id)).toEqual(["lot2"]);
  expect(combined.cargo).toEqual(plan.cargo);
  expect(combined.lots.find(order => order.id === "order-three")?.note).toBe("Ring on arrival");
  expect(buildPackageSummary(combined, "upper")).toMatchObject({ stopNumber: 1, orderReference: "SO-003" });
  expect(nextToUnload(combined)?.id).toBe("upper");
  expect(assessPlan(combined).some(warning => warning.code === "sequence")).toBe(false);
  expect(previewUnloadStops(combined)[0]).toMatchObject({
    unloadIds: ["upper", plan.cargo[0].id],
    blocked: [],
    remaining: 1,
  });
});

it("reorders whole stops, splits an order and rejects inconsistent addresses", () => {
  const plan = sameAddressPlan();
  expect(() => assignDeliveryStop(plan, "lot2", "lot1", () => "shared")).toThrow();
  const combined = assignDeliveryStop(plan, "order-three", "lot1", () => "shared");
  const reordered = checkedPlan(reorderStop(combined, "order-three", 1));
  expect(reordered.lots.map(order => order.id)).toEqual(["lot2", "lot1", "order-three"]);
  const split = checkedPlan(assignDeliveryStop(reordered, "lot1", null, () => "unused"));
  expect(deliveryStops(split).map(stop => stop.orders.length)).toEqual([1, 1, 1]);
  expect(split.cargo).toEqual(plan.cargo);
  expect(() => checkedPlan({
    ...combined,
    lots: combined.lots.map(order => order.id === "order-three" ? { ...order, address: "Different address" } : order),
  })).toThrow();
});
