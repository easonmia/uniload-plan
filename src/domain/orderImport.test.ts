import { describe, expect, it } from "vitest";
import { readSheet } from "read-excel-file/node";
import {
  createPackageDraft,
  packageFromDraft,
} from "../features/cargo/usePackageDraft";
import { createSeed } from "./seed";
import { checkedPlan } from "./storage";
import {
  asOrderCell,
  cellText,
  mergeOrderLines,
  previewOrderRows,
  remainingPieces,
  suggestOrderMapping,
} from "./orderImport";
import type { Cell } from "./orderImport";

describe("Excel order import", () => {
  it("reads the delivered XLSX, reconciles units and retains missing values", async () => {
    const file = decodeURIComponent(
      new URL("../../public/examples/order-import-demo.xlsx", import.meta.url)
        .pathname,
    );
    const cells = (await readSheet(file, { trim: false })).map((row) =>
      row.map(asOrderCell),
    );
    const rows = previewOrderRows(
      cells,
      0,
      suggestOrderMapping(cells[0].map(cellText)),
      "demo.xlsx",
      "Order lines",
    );
    expect(rows).toHaveLength(7);
    expect(rows.filter((row) => row.line && !row.issues.length)).toHaveLength(
      5,
    );
    expect(rows[0].line).toMatchObject({
      sku: "1015615",
      pieces: 24,
      length: 4.8,
      width: 0.09,
      height: 0.045,
      source: { row: 2 },
    });
    expect(rows[2]).toMatchObject({
      issues: ["breakdown"],
      line: { quantity: 600.6, unit: "LM", pieces: null },
    });
    expect(rows[3]).toMatchObject({
      issues: ["pallet"],
      line: { quantity: 30, pallet: true },
    });

    const plan = checkedPlan(
      mergeOrderLines(
        createSeed(),
        rows.map((row) => row.line!),
      ),
    );
    const line = plan.orderLines![0];
    plan.lots[0].orderRef = line.order;
    const draft = {
      ...createPackageDraft(),
      kind: "custom" as const,
      orderLineId: line.id,
      productCode: line.sku,
      quantity: 20,
      length: 4.8,
      unitW: 90,
      unitH: 45,
    };
    plan.cargo[0] = packageFromDraft(draft, plan.lots[0].id, "linked");
    expect(
      packageFromDraft(
        { ...draft, quantity: 2, perLayer: 13 },
        plan.lots[0].id,
        "split",
      ),
    ).toMatchObject({ width: 0.18, perLayer: 2, quantity: 2 });
    expect(remainingPieces(checkedPlan(plan), line)).toBe(4);
    expect(mergeOrderLines(plan, [line]).orderLines).toHaveLength(7);
    expect(() => mergeOrderLines(plan, [{ ...line, pieces: 25 }])).toThrow(
      /already has packages/,
    );
    expect(() =>
      checkedPlan({ ...plan, cargo: [{ ...plan.cargo[0], length: 2.4 }] }),
    ).toThrow();
    plan.cargo[0].quantity = 25;
    expect(() => checkedPlan(plan)).toThrow();
  });

  it("preserves textual identifiers, rejects ambiguous numeric IDs and checks LM balance", () => {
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
    ];
    const rows: Cell[][] = [
      headers,
      ["0007", "1", "00123", "Timber", 4.8, "LM", 2.4, 90, 45, 2],
      ["0007", "2", 123, "Timber", 4.8, "LM", 2.4, 90, 45, 2],
      ["0007", "3", "00123", "Timber", 4.8, "LM", 2.4, 90, 45, 3],
      [],
      ["0007", "4", "00090", "Timber", 1, "EA", 6, 90, 45, null],
    ];
    const result = previewOrderRows(
      rows,
      0,
      suggestOrderMapping(headers),
      "orders.xlsx",
      "Sheet1",
    );
    expect(result[0].line).toMatchObject({ order: "0007", sku: "00123" });
    expect(result[1]).toMatchObject({ issues: ["identifiers"] });
    expect(result[2]).toMatchObject({ issues: ["quantity"] });
    expect(result[3].line?.source.row).toBe(6);
  });
});
