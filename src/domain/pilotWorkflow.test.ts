import { expect, it } from "vitest";
import {
  completeOrderLine,
  mergeOrderLines,
  previewOrderRows,
  suggestOrderMapping,
} from "./orderImport";
import { appendOrderPackage, proposeOrderPacking } from "./orderPacking";
import { previewUnloadStops } from "./stopPreview";
import { checkedPlan } from "./storage";
import { createSeed } from "./seed";
import type { Plan } from "./types";

it("reconciles mixed lengths, stages four packs and one measured pallet, and retains the source", () => {
  const headers = [
    "Order No",
    "Line",
    "SKU",
    "Description",
    "Ship Qty",
    "UOM",
    "Width (mm)",
    "Thickness (mm)",
    "Packaging",
    "Delivery Address",
  ];
  const p = { ...createSeed(), cargo: [] };
  const lines = previewOrderRows(
    [
      headers,
      ["PILOT-A", "01", "A", "Decking", 48, "LM", 90, 21, "", "Demo site A"],
      ["PILOT-B", "01", "B", "Rails", 36, "LM", 100, 50, "", "Demo site B"],
      [
        "PILOT-B",
        "02",
        "C",
        "Bags",
        30,
        "EA",
        null,
        null,
        "Pallet",
        "Demo site B",
      ],
    ],
    0,
    suggestOrderMapping(headers),
    "pilot.xlsx",
    "Orders",
  ).map((row) => row.line!);
  const [deck, rails, bags] = lines;
  let plan: Plan = { ...p, orderLines: lines };
  expect(() =>
    completeOrderLine(plan, deck.id, {
      cutLengths: [{ length: 4.8, pieces: 9 }],
    }),
  ).toThrow();
  plan = completeOrderLine(plan, deck.id, {
    cutLengths: [
      { length: 4.8, pieces: 5 },
      { length: 6, pieces: 4 },
    ],
  });
  plan = completeOrderLine(plan, rails.id, {
    cutLengths: [
      { length: 4, pieces: 3 },
      { length: 6, pieces: 4 },
    ],
  });
  plan = completeOrderLine(plan, bags.id, {
    measuredPallet: {
      length: 1.2,
      width: 1,
      height: 700 * 0.001,
      weightKg: 620,
    },
  });
  expect(mergeOrderLines(plan, lines).orderLines).toEqual(plan.orderLines);
  const limits = { maxWidthMm: 1200, maxHeightMm: 700, bearerMm: 150 };
  const proposed = proposeOrderPacking(plan, limits);
  expect(proposed.pendingLines).toBe(0);
  expect(proposed.packs.map((pack) => pack.length)).toEqual([
    4.8, 6, 4, 6, 1.2,
  ]);
  expect(proposed.packs[4]).toMatchObject({
    quantity: 30,
    weightKg: 620,
    height: 700 * 0.001,
    bearerHeight: 0,
  });
  let stop = 0;
  for (const pack of proposed.packs)
    plan = appendOrderPackage(plan, pack, () => `demo-${++stop}`);
  expect(mergeOrderLines(plan, lines).orderLines).toEqual(plan.orderLines);
  expect(checkedPlan(plan).orderLines?.[0].source).toEqual(deck.source);
  expect(proposeOrderPacking(plan, limits).packs).toEqual([]);
  expect(() =>
    completeOrderLine(plan, deck.id, {
      cutLengths: [{ length: 6, pieces: 8 }],
    }),
  ).toThrow();
});

it("previews an obstructed stop and later unloads without changing the current truck", () => {
  const p = createSeed();
  const base = {
    ...p.cargo[2],
    lot: p.lots[0].id,
    weightKg: 100,
    estimatedKg: null,
  };
  const upper = {
    ...base,
    id: "upper",
    lot: p.lots[1].id,
    y: base.height + base.bearerHeight,
  };
  p.cargo = [base, upper];
  const stops = previewUnloadStops(p);
  expect(stops[0].blocked).toEqual([
    { cargoId: base.id, blockerIds: [upper.id] },
  ]);
  expect(stops[1].unloadIds).toEqual([upper.id]);
  expect(stops[1].balance.leftKg + stops[1].balance.rightKg).toBe(100);
  expect(p.cargo.every((pack) => pack.status === "loaded")).toBe(true);
});
