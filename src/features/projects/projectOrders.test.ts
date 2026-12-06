import { expect, it } from "vitest";
import { previewOrderRows } from "../../domain/orderImport";
import { addProjectOrder, projectOrders } from "./projectOrders";
import { createEmptyProjectPlan } from "./workspaceStorage";

it("keeps orders at the same address distinct, including unpacked Excel orders", () => {
  const empty = createEmptyProjectPlan("Pilot");
  const manual = addProjectOrder(empty, "manual", "SO-1", "Site A");
  const rows = [
    ["Order", "Line", "SKU", "Product", "Qty", "Unit", "Address"],
    ["SO-1", "1", "A", "Beam", 4, "EA", "Site A"],
    ["SO-2", "1", "B", "Post", 2, "EA", "Site A"],
  ];
  const orderLines = previewOrderRows(rows, 0, {
    order: 0, line: 1, sku: 2, name: 3, quantity: 4, unit: 5, address: 6,
  }, "demo.xlsx", "Orders").flatMap(row => row.line ? [row.line] : []);
  expect(orderLines).toHaveLength(2);
  expect(projectOrders({ ...manual, orderLines }).map(({ reference, lotId, sourceLines }) =>
    [reference, lotId, sourceLines])).toEqual([["SO-1", "manual", 1], ["SO-2", null, 1]]);
  expect(manual.lots).toHaveLength(1);
});
