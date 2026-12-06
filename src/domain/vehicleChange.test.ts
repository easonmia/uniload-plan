import { expect, it } from "vitest";
import { createSeed } from "./seed";
import { previewVehicleChange } from "./vehicleChange";

it("identifies the two long packages in a 5 m vehicle preview and preserves existing cargo that fits", () => {
  const source = createSeed();
  const base = { ...source.cargo[2], y: 0, z: 0 };
  const [first, second, third, fourth, pallet] = [
    { ...base, id: "long-a", x: 0, width: .4 },
    { ...base, id: "long-b", x: .45, width: .4 },
    { ...base, id: "short-a", x: .9, length: 4.8, width: .4 },
    { ...base, id: "short-b", x: 1.35, length: 4, width: .4 },
    { ...base, id: "pallet", x: 1.8, length: 1.2, width: .65, weightKg: 620 },
  ];
  const waiting = { ...pallet, id: "waiting", status: "staged" as const };
  const plan = { ...source, cargo: [first, second, third, fourth, pallet, waiting] };
  const preview = previewVehicleChange(plan, { ...plan.vehicle, length: 5 });
  expect(preview.moves.filter(move => move.status === "staged").map(move => move.id)).toEqual(["long-a", "long-b"]);
  expect(preview.plan.cargo.slice(2)).toEqual([third, fourth, pallet, waiting]);
  expect(preview.measuredKg).toBe(620);
  expect(plan.cargo[0].status).toBe("loaded");
});

it("relocates a top package if its supporting package moves out of the deck", () => {
  const plan = createSeed();
  const base = { ...plan.cargo[2], id: "base", x: 0, z: 0, length: 6 };
  const top = { ...base, id: "top", length: 4, y: .69 };
  plan.cargo = [base, top];
  const preview = previewVehicleChange(plan, { ...plan.vehicle, length: 5 });
  expect(preview.moves.find(move => move.id === "top")).toMatchObject({
    status: "loaded",
    reason: "Original supporting packages are no longer in place.",
  });
  expect(preview.plan.cargo.find(pack => pack.id === "top")?.y).toBe(0);
});

it("flags a lower payload rating if the measured mass of retained packages already exceeds it", () => {
  const plan = createSeed();
  plan.cargo = [{ ...plan.cargo[2], weightKg: 620 }];
  const preview = previewVehicleChange(plan, { ...plan.vehicle, payloadKg: 500 });
  expect(preview.exceedsPayload).toBe(true);
  expect(preview.plan.cargo[0]).toEqual(plan.cargo[0]);
});

it("reports a pre-existing stop conflict without moving a geometrically valid stack", () => {
  const plan = createSeed();
  const base = { ...plan.cargo[2], lot: "lot1", x: 0, z: 0 };
  const upper = { ...base, id: "upper", lot: "lot2", y: .69 };
  plan.cargo = [base, upper];
  const preview = previewVehicleChange(plan, { ...plan.vehicle, crane: false });
  expect(preview.plan.cargo).toEqual([base, upper]);
  expect(preview.moves).toEqual([]);
  expect(preview.sequenceWarnings).toMatchObject([{ cargoId: base.id }]);
});

it("counts a package as kept if the new support lets it return to its original position", () => {
  const plan = createSeed();
  const base = { ...plan.cargo[2], id: "base", x: .5, z: 0, width: 2, weightKg: 1000 };
  const upper = { ...base, id: "upper", x: .75, width: .5, y: .69, weightKg: 500 };
  plan.cargo = [base, upper];
  const preview = previewVehicleChange(plan, { ...plan.vehicle, width: 2 });
  expect(preview.moves.map(move => move.id)).toEqual(["base"]);
  expect(preview.keptIds).toEqual(["upper"]);
});

it("accepts measured decimals exactly at the rated payload", () => {
  const plan = createSeed();
  plan.cargo = [
    { ...plan.cargo[2], weightKg: 600.1 },
    { ...plan.cargo[3], weightKg: 620.2 },
  ];
  expect(previewVehicleChange(plan, { ...plan.vehicle, payloadKg: 1220.3 }).exceedsPayload).toBe(false);
});
