import { expect, it } from "vitest";
import { autoLoadStaged, sideLoads } from "./autoLoading";
import { createSeed } from "./seed";

it("prioritizes heavier cargo and finds a floor placement that balances both sides", () => {
  const p = createSeed();
  const make = (
    id: string,
    weightKg: number | null,
    estimatedKg: number | null,
  ) => ({
    ...p.cargo[0],
    id,
    status: "staged" as const,
    x: 0,
    y: 0,
    z: 0,
    length: 2,
    width: 1,
    height: 0.3,
    bearerHeight: 0,
    weightKg,
    estimatedKg,
  });
  p.cargo = [
    make("light", 100, 900),
    make("unknown", null, null),
    make("heavy", null, 500),
  ];
  const result = autoLoadStaged(p);
  expect(result.loadedIds[0]).toBe("heavy");
  expect(result.plan.cargo.find((c) => c.id === "heavy")).toMatchObject({
    x: 0.75,
    y: 0,
    status: "loaded",
  });
  const balance = sideLoads(result.plan.cargo, p.vehicle.width);
  expect(balance.leftKg + balance.rightKg).toBe(600);
  expect(balance.unknown).toBe(1);
  expect(balance.estimated).toBe(1);
  expect(p.cargo.every((c) => c.status === "staged")).toBe(true);
});

it("keeps existing placements and does not place later deliveries over earlier ones", () => {
  const p = createSeed();
  p.vehicle = { ...p.vehicle, width: 1, length: 2 };
  const base = {
    ...p.cargo[0],
    x: 0,
    y: 0,
    z: 0,
    width: 1,
    length: 2,
    height: 0.3,
    bearerHeight: 0,
  };
  const later = {
    ...base,
    id: "later",
    lot: p.lots[1].id,
    status: "staged" as const,
    weightKg: 800,
  };
  p.cargo = [base, later];
  const result = autoLoadStaged(p);
  expect(result.plan.cargo[0]).toEqual(base);
  expect(result.plan.cargo[1].status).toBe("staged");
  expect(result.loadedIds).toHaveLength(0);
});

it("uses available space on the lighter side without moving already loaded cargo", () => {
  const p = createSeed();
  const base = {
    ...p.cargo[0],
    x: 0,
    y: 0,
    z: 0,
    width: 1,
    length: 2,
    height: 0.3,
    bearerHeight: 0,
    weightKg: 500,
  };
  p.cargo = [base, { ...base, id: "staged", status: "staged", weightKg: 500 }];
  const result = autoLoadStaged(p);
  expect(result.plan.cargo[0]).toEqual(base);
  expect(result.plan.cargo[1].x).toBeGreaterThanOrEqual(1.25);
  expect(sideLoads(result.plan.cargo, p.vehicle.width).differenceKg).toBe(0);
});

it("tries an edge-first layout when centering would strand a second long package", () => {
  const p = createSeed();
  p.vehicle = { ...p.vehicle, maxHeight: p.vehicle.deckHeight + 0.31 };
  const base = {
    ...p.cargo[0],
    x: 0,
    y: 0,
    z: 0,
    width: 1.1,
    length: 6.5,
    height: 0.3,
    bearerHeight: 0,
    weightKg: 100,
    status: "staged" as const,
  };
  p.cargo = [base, { ...base, id: "second", lot: p.lots[1].id }];
  const result = autoLoadStaged(p);
  expect(result.loadedIds).toHaveLength(2);
  expect(sideLoads(result.plan.cargo, p.vehicle.width).differenceKg).toBe(0);
});

it("can use fully supported stacking when floor placement misses the balance target", () => {
  const p = createSeed();
  p.vehicle.length = 4;
  const base = {
    ...p.cargo[0],
    x: 0,
    y: 0,
    z: 0,
    width: 1,
    length: 2,
    height: 0.3,
    bearerHeight: 0,
    weightKg: 100,
  };
  p.cargo = [
    base,
    { ...base, id: "right", x: 1.5, length: 4, weightKg: 10 },
    { ...base, id: "stage", status: "staged", weightKg: 90 },
  ];
  const result = autoLoadStaged(p);
  expect(result.plan.cargo[2]).toMatchObject({
    x: 1.5,
    y: 0.3,
    status: "loaded",
  });
  expect(sideLoads(result.plan.cargo, p.vehicle.width).differenceKg).toBe(0);
});

it("tries the exact support height of a fractional-millimetre composed pack", () => {
  const p = createSeed();
  p.vehicle = { ...p.vehicle, length: 2, width: 1 };
  const piece = {
    name: "Beam",
    length: 2,
    width: 1,
    height: 0.1502,
    quantity: 1,
  };
  const base = {
    ...p.cargo[0],
    x: 0,
    y: 0,
    z: 0,
    length: 2,
    width: 1,
    height: 0.3004,
    bearerHeight: 0,
    weightKg: 100,
    composition: { layers: [[piece], [piece]] },
  };
  p.cargo = [base, { ...base, id: "stage", status: "staged" }];
  expect(autoLoadStaged(p).plan.cargo[1]).toMatchObject({
    status: "loaded",
    y: 0.3004,
  });
});

it("prefers an equally balanced side-by-side layout over stacking at the centre", () => {
  const p = createSeed();
  const pack = {
    ...p.cargo[0],
    x: 0,
    y: 0,
    z: 0,
    width: 0.8,
    length: 6,
    height: 0.65,
    bearerHeight: 0.15,
    weightKg: 600,
    status: "staged" as const,
  };
  p.cargo = [pack, { ...pack, id: "stage" }];
  const result = autoLoadStaged(p);
  expect(result.loadedIds).toHaveLength(2);
  expect(result.plan.cargo.map((c) => c.y)).toEqual([0, 0]);
  expect(sideLoads(result.plan.cargo, p.vehicle.width).differenceKg).toBe(0);
});
