import { expect, it } from "vitest";
import { createSeed } from "./seed";
import { cellText, mergeOrderLines, previewOrderRows, remainingPieces, suggestOrderMapping, updateWarehousePackingHolds } from "./orderImport";
import { appendOrderPackage, proposeOrderPacking } from "./orderPacking";
import { combinePackingDrafts, matchingBearerLength, requiredBearerLengthMm } from "./packingReview";
import { inferPackingMaterial } from "./packingMaterial";
import { bearerContactFaces } from "./bearerLayout";
import { checkedPlan } from "./storage";
import type { Cell } from "./orderImport";

const limits = { maxWidthMm: 1200, maxHeightMm: 800, bearerMm: 150 };

function boardOrder() {
  const rows: Cell[][] = [
    ["Order No", "Line", "SKU", "Description", "Ship Qty", "UOM", "Length (m)", "Width (mm)", "Thickness (mm)", "Est Weight (kg)"],
    ["DEMO-A", "1", "PLY-1", "Flooring plywood", 17, "ST", 2.4, 1200, 19, 595],
    ["DEMO-A", "2", "PLY-2", "Plyfloor", 12, "ST", 2.4, 1200, 19, 358.8],
  ];
  const plan = createSeed();
  plan.cargo = [];
  plan.orderLines = previewOrderRows(rows, 0, suggestOrderMapping(rows[0].map(cellText)), "demo.xlsx", "Orders")
    .map(row => row.line!);
  return plan;
}

it("confirms a mixed 1,200 mm board pack without losing either order-line allocation", () => {
  const plan = boardOrder();
  const { packs } = proposeOrderPacking(plan, limits);
  expect(packs).toHaveLength(2);
  const pack = combinePackingDrafts(plan, packs.map(cargo => ({
    cargo, material: inferPackingMaterial(cargo.name),
  })), limits);
  expect(pack).toMatchObject({ quantity: 29, height: .551, width: 1.2, estimatedKg: 953.8, weightKg: null });
  const saved = checkedPlan(appendOrderPackage(plan, pack, () => "pilot-stop"));
  expect(saved.orderLines?.map(line => remainingPieces(saved, line))).toEqual([0, 0]);
  expect(proposeOrderPacking(saved, limits).packs).toEqual([]);
  expect(() => checkedPlan(appendOrderPackage(saved, { ...pack, id: "duplicate" }, () => "other-stop"))).toThrow();
});

it("keeps timber, sheet goods and separate small items from being combined accidentally", () => {
  const plan = boardOrder();
  const { packs } = proposeOrderPacking(plan, limits);
  expect(() => combinePackingDrafts(plan, [
    { cargo: packs[0], material: "timber" },
    { cargo: packs[1], material: "boards" },
  ], limits)).toThrow();
  expect(() => combinePackingDrafts(plan, [
    { cargo: packs[0], material: "small" },
    { cargo: packs[1], material: "boards" },
  ], limits)).toThrow();
});

it("rejects short and overlong bearers and uses the dimension along the chosen direction", () => {
  const { packs: [pack] } = proposeOrderPacking(boardOrder(), limits);
  expect(requiredBearerLengthMm(pack)).toBe(1200);
  expect(matchingBearerLength(pack, 1000)).toBe(false);
  expect(matchingBearerLength(pack, 1200)).toBe(true);
  expect(matchingBearerLength(pack, 1250)).toBe(false);
  expect(requiredBearerLengthMm({ ...pack, bearerDirection: "along" })).toBe(2400);
});

it("accepts boxes as cartons and leaves a box line without measurements pending", () => {
  const rows: Cell[][] = [
    ["Order No", "Line", "SKU", "Description", "Ship Qty", "UOM"],
    ["DEMO-A", "3", "HARDWARE", "Showroom hardware", 15, "BX"],
  ];
  const [row] = previewOrderRows(rows, 0, suggestOrderMapping(rows[0].map(cellText)), "demo.xlsx", "Orders");
  expect(row.line).toMatchObject({ unit: "BX", pieces: 15 });
  expect(row.issues).toContain("dimensions");
  const plan = { ...boardOrder(), orderLines: [row.line!] };
  expect(proposeOrderPacking(plan, limits)).toMatchObject({ pendingLines: 1, packs: [] });
});

it("keeps held order lines out of later suggestions until released", () => {
  const plan = boardOrder();
  const [held] = plan.orderLines!;
  const updated = updateWarehousePackingHolds(plan, [{ id: held.id, note: "Wait for site confirmation" }]);
  const reimported = checkedPlan(mergeOrderLines(updated, plan.orderLines!));
  expect(reimported.orderLines?.[0].warehouseHold).toBe("Wait for site confirmation");
  expect(remainingPieces(reimported, held)).toBe(17);
  expect(proposeOrderPacking(reimported, limits).packs.map(pack => pack.quantity)).toEqual([12]);
  const released = updateWarehousePackingHolds(reimported, [{ id: held.id, note: null }]);
  expect(proposeOrderPacking(released, limits).packs.map(pack => pack.quantity)).toEqual([17, 12]);
});

it("uses material estimates and requests a new measured mass after combining packs", () => {
  const plan = boardOrder();
  const { packs } = proposeOrderPacking(plan, limits);
  const combined = combinePackingDrafts(plan, packs.map(cargo => ({
    cargo: { ...cargo, weightKg: 650 },
    material: "boards",
  })), limits);
  expect(combined.weightKg).toBeNull();
  expect(combined.estimatedKg).toBe(953.8);
});

it("changes the projected contact strips when the confirmed bearers change direction", () => {
  const { packs: [pack] } = proposeOrderPacking(boardOrder(), limits);
  expect(bearerContactFaces({ ...pack, bearerDirection: "across" })).toHaveLength(3);
  expect(bearerContactFaces({ ...pack, bearerDirection: "across" })[0]).toMatchObject({ width: 1.2, length: .09 });
  expect(bearerContactFaces({ ...pack, bearerDirection: "along" })[0]).toMatchObject({ width: .09, length: 2.4 });
});

it("combines different timber widths and lengths when the lower layer covers the upper layer", () => {
  const plan = boardOrder();
  plan.orderLines = plan.orderLines!.map((line, index) => ({
    ...line,
    name: index === 0 ? "Timber beams" : "Timber battens",
    unit: "EA",
    quantity: 2,
    pieces: 2,
    length: index === 0 ? 6 : 4.8,
    width: index === 0 ? .18 : .045,
    height: .04,
  }));
  const { packs } = proposeOrderPacking(plan, limits);
  const combined = combinePackingDrafts(plan, packs.map(cargo => ({ cargo, material: "timber" })), limits);
  expect(combined).toMatchObject({ length: 6, width: .36, quantity: 4 });
  expect(combined.composition?.layers.map(layer => layer[0].length)).toEqual([6, 4.8]);
  expect(checkedPlan(appendOrderPackage(plan, combined, () => "pilot-stop")).cargo[0].quantity).toBe(4);
});

it("blocks a merge when one layer is longer and the other is wider", () => {
  const plan = boardOrder();
  plan.orderLines = plan.orderLines!.map((line, index) => ({
    ...line,
    name: "Timber beams",
    unit: "EA",
    quantity: 1,
    pieces: 1,
    length: index === 0 ? 6 : 4.8,
    width: index === 0 ? .08 : .22,
    height: .04,
  }));
  const { packs } = proposeOrderPacking(plan, limits);
  expect(() => combinePackingDrafts(plan, packs.map(cargo => ({ cargo, material: "timber" })), limits))
    .toThrow("Each upper layer must fit within the layer below.");
});

it("requires an explicit compatible classification for other items mixed with timber", () => {
  const plan = boardOrder();
  plan.orderLines = plan.orderLines!.map((line, index) => ({
    ...line,
    name: index === 0 ? "Timber rail" : "Sample item",
    unit: index === 0 ? "EA" : "BX",
    quantity: 1,
    pieces: 1,
    length: index === 0 ? 3 : 1,
    width: index === 0 ? .22 : .1,
    height: .04,
  }));
  const { packs } = proposeOrderPacking(plan, limits);
  expect(() => combinePackingDrafts(plan, [
    { cargo: packs[0], material: "timber" },
    { cargo: packs[1], material: "unknown" },
  ], limits)).toThrow("Confirm compatible materials before combining these packages.");
  const merged = combinePackingDrafts(plan, [
    { cargo: packs[1], material: "other" },
    { cargo: packs[0], material: "timber" },
  ], limits);
  expect(merged.packingMaterial).toBe("timber");
  const saved = checkedPlan(appendOrderPackage(plan, merged, () => "pilot-stop"));
  expect(saved.orderLines?.map(line => remainingPieces(saved, line))).toEqual([0, 0]);
});
