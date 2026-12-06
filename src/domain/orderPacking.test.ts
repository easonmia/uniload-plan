import { expect, it } from "vitest";
import { createSeed } from "./seed";
import { appendOrderPackage, proposeOrderPacking } from "./orderPacking";
import { previewOrderRows, suggestOrderMapping } from "./orderImport";
import type { Cell } from "./orderImport";
import { checkedPlan } from "./storage";

it("generates traceable packs under the strict width cap and leaves incomplete lines pending", () => {
  const headers = [
    "Order No",
    "Line",
    "SKU",
    "Description",
    "Ship Qty",
    "UOM",
    "Length (m)",
    "Width (mm)",
    "Thickness (mm)",
    "Piece Count",
    "Est Weight (kg)",
    "Packaging",
  ];
  const rows: Cell[][] = [
    headers,
    ["0001", "1", "A", "Timber", 18, "EA", 6, 100, 50, 18, 360, ""],
    ["0001", "2", "B", "Decking", 600.6, "LM", null, 90, 21, null, 720.72, ""],
    ["0001", "3", "C", "Bags", 30, "EA", null, null, null, 30, 603, "Pallet"],
  ];
  const p = createSeed();
  p.cargo = [];
  p.orderLines = previewOrderRows(
    rows,
    0,
    suggestOrderMapping(headers),
    "test.xlsx",
    "Orders",
  ).map((row) => row.line!);
  const result = proposeOrderPacking(p, {
    maxWidthMm: 1200,
    maxHeightMm: 250,
    bearerMm: 150,
  });
  expect(result.pendingLines).toBe(2);
  expect(result.packs).toHaveLength(1);
  const pack = result.packs[0];
  expect(pack).toMatchObject({
    quantity: 18,
    width: 1.1,
    height: 0.1,
    bearerHeight: 0.15,
    estimatedKg: 360,
    weightKg: null,
  });
  expect(pack.composition?.layers.map((layer) => layer[0].quantity)).toEqual([
    11, 7,
  ]);
  const next = checkedPlan(
    appendOrderPackage(p, { ...pack, id: "P-1" }, () => "imported-stop"),
  );
  expect(next.cargo[0].lot).toBe("imported-stop");
  expect(next.cargo[0].orderLineId).toBe(p.orderLines[0].id);
  expect(
    proposeOrderPacking(next, {
      maxWidthMm: 1200,
      maxHeightMm: 250,
      bearerMm: 150,
    }).packs,
  ).toEqual([]);
});

it("does not preview a second new stop when the plan has only one slot left", () => {
  const headers = [
    "Order No",
    "Line",
    "SKU",
    "Description",
    "Ship Qty",
    "UOM",
    "Length (m)",
    "Width (mm)",
    "Thickness (mm)",
  ];
  const rows: Cell[][] = [
    headers,
    ["NEW-1", "1", "A", "Timber", 1, "EA", 6, 100, 50],
    ["NEW-1", "2", "B", "Other timber", 1, "EA", 6, 100, 50],
    ["NEW-2", "1", "A", "Timber", 1, "EA", 6, 100, 50],
  ];
  const p = createSeed();
  p.lots = Array.from({ length: 49 }, (_, i) => ({
    ...p.lots[0],
    id: `old-${i}`,
  }));
  p.cargo = [];
  p.orderLines = previewOrderRows(
    rows,
    0,
    suggestOrderMapping(headers),
    "test.xlsx",
    "Orders",
  ).map((row) => row.line!);
  const result = proposeOrderPacking(p, {
    maxWidthMm: 1200,
    maxHeightMm: 250,
    bearerMm: 150,
  });
  expect(result.packs).toHaveLength(2);
  expect(result.skipped).toMatchObject([
    { id: p.orderLines[2].id, reason: "delivery" },
  ]);
  const next = result.packs.reduce(
    (draft, pack) => appendOrderPackage(draft, pack, () => "new-stop"),
    p,
  );
  expect(checkedPlan(next).lots).toHaveLength(50);
  expect(next.cargo.map((pack) => pack.lot)).toEqual(["new-stop", "new-stop"]);
});
