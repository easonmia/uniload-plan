import type { Cargo, PackageSize, Plan } from "./types";
import { packingMaterials } from "./packingMaterial";
import type { PackingMaterial } from "./packingMaterial";
import { layersFitBelow } from "./packageComposition";

export const orderColumns = {
  order: ["Order No", "Order Number", "Order Ref", "订单号"],
  line: ["Line", "Line No", "行号"],
  sku: ["SKU", "Product No", "Product Code", "产品编号"],
  name: ["Description", "Product Name", "商品名称"],
  quantity: ["Ship Qty", "Ship-Qty", "Quantity", "发货数量"],
  unit: ["UOM", "Unit", "单位"],
  length: ["Length (m)", "Piece length (m)"],
  width: ["Width (mm)", "Piece width (mm)"],
  height: ["Thickness (mm)", "Piece thickness (mm)"],
  pieces: ["Piece Count", "件数"],
  weight: ["Est Weight (kg)", "Estimated weight (kg)"],
  packaging: ["Packaging", "包装类型"],
  address: ["Delivery Address", "送货地址"],
} as const;

export type OrderField = keyof typeof orderColumns;
export type Cell = string | number | boolean | Date | null;
export function asOrderCell(value: unknown): Cell {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return value;
  if (value instanceof Date && Number.isFinite(value.getTime())) return value;
  throw new Error("Unsupported Excel cell value.");
}
export type OrderMapping = Partial<Record<OrderField, number>>;
export type ImportIssue =
  | "identifiers"
  | "required"
  | "quantity"
  | "dimensions"
  | "breakdown"
  | "pallet"
  | "duplicate";
export interface OrderLine {
  id: string;
  order: string;
  line: string;
  sku: string;
  name: string;
  quantity: number;
  unit: "EA" | "LM" | "ST" | "BX";
  length: number | null;
  width: number | null;
  height: number | null;
  pieces: number | null;
  estimatedKg: number | null;
  pallet: boolean;
  detailsEdited?: true;
  warehouseHold?: string;
  packingMaterial?: PackingMaterial;
  cutLengths?: { length: number; pieces: number }[];
  measuredPallet?: PackageSize & { weightKg: number };
  address: string;
  source: {
    file: string;
    sheet: string;
    row: number;
    columns: string[];
    cells: string[];
  };
}
export interface PreviewRow {
  row: number;
  line?: OrderLine;
  issues: ImportIssue[];
}

export interface WarehousePackingHold {
  id: string;
  note: string | null;
}

export function updateWarehousePackingHolds(plan: Plan, holds: WarehousePackingHold[]): Plan {
  const changes = new Map(holds.map(hold => [hold.id, hold.note]));
  if (!changes.size || !plan.orderLines) return plan;
  return {
    ...plan,
    orderLines: plan.orderLines.map(line =>
      changes.has(line.id)
        ? { ...line, warehouseHold: changes.get(line.id) ?? undefined }
        : line,
    ),
  };
}

const fields = Object.keys(orderColumns) as OrderField[];
const normalizeHeader = (value: string) =>
  value.toLowerCase().replace(/[\s_-]/g, "");
export const cellText = (cell: Cell | undefined) =>
  cell instanceof Date ? cell.toISOString() : cell == null ? "" : String(cell);
const key = (order: string, line: string) => JSON.stringify([order, line]);

export function suggestOrderMapping(headers: string[]): OrderMapping {
  const mapping: OrderMapping = {};
  for (const field of fields) {
    const aliases = orderColumns[field].map(normalizeHeader);
    const matches = headers.flatMap((header, index) =>
      aliases.includes(normalizeHeader(header)) ? [index] : [],
    );
    if (matches.length === 1) mapping[field] = matches[0];
  }
  return mapping;
}

function numberFrom(cell: Cell | undefined): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  if (typeof cell !== "string" || !/^\d+(?:\.\d+)?$/.test(cell.trim()))
    return null;
  const n = Number(cell);
  return Number.isFinite(n) ? n : null;
}

export function orderIssues(line: OrderLine): ImportIssue[] {
  if (line.pallet) return line.measuredPallet ? [] : ["pallet"];
  const issues: ImportIssue[] = [];
  if (
    line.unit === "LM" &&
    !line.cutLengths &&
    (line.pieces === null || line.length === null)
  )
    issues.push("breakdown");
  if (
    [line.width, line.height].some((n) => n === null) ||
    (line.unit !== "LM" && line.length === null)
  )
    issues.push("dimensions");
  return issues;
}

export function previewOrderRows(
  rows: Cell[][],
  headerIndex: number,
  mapping: OrderMapping,
  file: string,
  sheet: string,
): PreviewRow[] {
  const columns = rows[headerIndex].map(cellText);
  const seen = new Set<string>();
  const duplicated = new Set<string>();
  const result: PreviewRow[] = [];
  for (let index = headerIndex + 1; index < rows.length; index++) {
    const raw = rows[index];
    if (!raw.some((cell) => cellText(cell).trim())) continue;
    const cell = (field: OrderField) =>
      mapping[field] === undefined ? undefined : raw[mapping[field]!];
    const str = (field: OrderField) => cellText(cell(field)).trim();
    const issues: ImportIssue[] = [];
    const order = str("order"),
      lineNumber = str("line"),
      sku = str("sku");
    if (
      ["order", "sku"].some(
        (field) => typeof cell(field as OrderField) !== "string",
      )
    )
      issues.push("identifiers");
    if (
      !order ||
      !lineNumber ||
      !sku ||
      !str("name") ||
      order.length > 100 ||
      lineNumber.length > 100 ||
      sku.length > 100 ||
      str("name").length > 2000 ||
      str("address").length > 2000
    )
      issues.push("required");
    const rawUnit = str("unit").toUpperCase();
    const unit =
      rawUnit === "LM" || rawUnit === "ST" || rawUnit === "BX"
        ? rawUnit
        : ["EA", "PCS", "PC"].includes(rawUnit) ? "EA" : null;
    const quantity = numberFrom(cell("quantity"));
    const length = numberFrom(cell("length"));
    const widthMm = numberFrom(cell("width"));
    const heightMm = numberFrom(cell("height"));
    const weight = numberFrom(cell("weight"));
    const explicitPieces = numberFrom(cell("pieces"));
    const pieces = unit === "LM" ? explicitPieces : quantity;
    if (
      !unit ||
      quantity === null ||
      quantity < 0.000001 ||
      quantity > 100000 ||
      (pieces !== null &&
        (!Number.isInteger(pieces) || pieces <= 0 || pieces > 100000)) ||
      (unit !== "LM" &&
        explicitPieces !== null &&
        explicitPieces !== quantity) ||
      (unit === "LM" &&
        length !== null &&
        pieces !== null &&
        Math.abs(quantity - length * pieces) > 0.00001) ||
      (!!str("pieces") && explicitPieces === null)
    )
      issues.push("quantity");
    const validLength = (n: number | null, max: number) =>
      n !== null && n >= (max === 30 ? 0.001 : 1) && n <= max;
    if (
      (!!str("length") && !validLength(length, 30)) ||
      (!!str("width") && !validLength(widthMm, 30000)) ||
      (!!str("height") && !validLength(heightMm, 30000)) ||
      (!!str("weight") && (weight === null || weight < 0 || weight > 100000))
    )
      issues.push("dimensions");
    const id = key(order, lineNumber);
    if (seen.has(id)) duplicated.add(id);
    seen.add(id);
    const preview: PreviewRow = { row: index + 1, issues };
    if (!issues.length && unit && quantity !== null) {
      preview.line = {
        id,
        order,
        line: lineNumber,
        sku,
        name: str("name"),
        quantity,
        unit,
        length,
        width: widthMm === null ? null : widthMm / 1000,
        height: heightMm === null ? null : heightMm / 1000,
        pieces,
        estimatedKg: weight,
        pallet: /^pallet$/i.test(str("packaging")),
        address: str("address"),
        source: {
          file,
          sheet,
          row: index + 1,
          columns,
          cells: columns.map((_, i) => cellText(raw[i])),
        },
      };
      preview.issues = orderIssues(preview.line);
    }
    result.push(preview);
  }
  for (const row of result) {
    if (row.line && duplicated.has(row.line.id)) {
      row.line = undefined;
      row.issues.push("duplicate");
    }
  }
  return result;
}

export function packageOrderLineIds(pack: Cargo): string[] {
  const ids = pack.composition?.layers.flatMap(layer =>
    layer.flatMap(group => group.orderLineId ? [group.orderLineId] : []),
  ) ?? [];
  if (pack.orderLineId) ids.unshift(pack.orderLineId);
  return [...new Set(ids)];
}

export function remainingPieces(plan: Plan, line: OrderLine, length?: number) {
  return (
    (length === undefined
      ? (line.pieces ?? 0)
      : (line.cutLengths?.find((group) => group.length === length)?.pieces ??
        0)) -
    plan.cargo.reduce((sum, pack) => {
      if (pack.orderLineId === line.id && (length === undefined || pack.length === length))
        return sum + pack.quantity;
      return sum + (pack.composition?.layers.flat().reduce(
        (quantity, group) => group.orderLineId === line.id &&
          (length === undefined || group.length === length)
          ? quantity + group.quantity : quantity,
        0,
      ) ?? 0);
    }, 0)
  );
}

type OrderDetails = Pick<
  Partial<OrderLine>,
  | "length"
  | "width"
  | "height"
  | "pieces"
  | "estimatedKg"
  | "cutLengths"
  | "measuredPallet"
  | "packingMaterial"
>;

export function completeOrderLine(
  plan: Plan,
  id: string,
  details: OrderDetails,
) {
  const line = plan.orderLines?.find((row) => row.id === id);
  if (!line || plan.cargo.some(pack => packageOrderLineIds(pack).includes(id)))
    throw new Error(
      "Remove the linked packages before changing order details.",
    );
  const next: OrderLine = { ...line, ...details, detailsEdited: true };
  if (details.cutLengths?.length) {
    next.length = null;
    next.pieces = details.cutLengths.reduce(
      (sum, group) => sum + group.pieces,
      0,
    );
  }
  const updated = {
    ...plan,
    orderLines: plan.orderLines!.map((row) => (row.id === id ? next : row)),
  };
  if (orderIssues(next).length || !validateImportedOrderLines(updated))
    throw new Error(
      "Check the dimensions and reconcile the length groups to the source LM total.",
    );
  return updated;
}

export function mergeOrderLines(
  plan: Plan,
  lines: OrderLine[],
  mode: "workbook" | "details" = "workbook",
): Plan {
  const merged = new Map(
    (plan.orderLines ?? []).map((line) => [line.id, line]),
  );
  for (const incoming of lines) {
    const previous = merged.get(incoming.id);
    const line = mode === "workbook" && previous?.warehouseHold !== undefined
      ? { ...incoming, warehouseHold: previous.warehouseHold }
      : incoming;
    if (
      mode === "workbook" &&
      previous?.detailsEdited &&
      JSON.stringify([previous.source.columns, previous.source.cells]) ===
        JSON.stringify([line.source.columns, line.source.cells])
    )
      continue;
    if (previous && plan.cargo.some(pack => packageOrderLineIds(pack).includes(line.id))) {
      const { source: _previousSource, ...old } = previous;
      const { source: _newSource, ...next } = line;
      if (JSON.stringify(old) !== JSON.stringify(next))
        throw new Error(
          "An imported line already has packages. Remove those packages before changing the line.",
        );
      continue;
    }
    merged.set(line.id, line);
  }
  if (merged.size > 500)
    throw new Error("A plan can hold up to 500 imported order lines.");
  return { ...plan, orderLines: [...merged.values()] };
}

export function validateImportedOrderLines(plan: Plan) {
  const lines = plan.orderLines ?? [];
  if (
    (plan.orderLines !== undefined && !Array.isArray(plan.orderLines)) ||
    lines.length > 500
  )
    return false;
  const text = (value: unknown, max: number) =>
    typeof value === "string" && value.length <= max;
  const number = (value: unknown, min: number, max: number) =>
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max;
  const byId = new Map<string, OrderLine>();
  for (const line of lines) {
    if (
      !line ||
      !text(line.order, 100) ||
      !line.order ||
      !text(line.line, 100) ||
      !line.line ||
      line.id !== key(line.order, line.line) ||
      byId.has(line.id) ||
      !text(line.sku, 100) ||
      !line.sku ||
      !text(line.name, 2000) ||
      !line.name ||
      !text(line.address, 2000) ||
      typeof line.pallet !== "boolean" ||
      (line.warehouseHold !== undefined && !text(line.warehouseHold, 1500)) ||
      (line.packingMaterial !== undefined && !Object.hasOwn(packingMaterials, line.packingMaterial)) ||
      (line.detailsEdited !== undefined && line.detailsEdited !== true) ||
      !["EA", "LM", "ST", "BX"].includes(line.unit) ||
      !number(line.quantity, 0.000001, 100000) ||
      (line.pieces !== null &&
        (!Number.isInteger(line.pieces) || !number(line.pieces, 1, 100000))) ||
      (line.unit !== "LM" && line.pieces !== line.quantity) ||
      ![line.length, line.width, line.height].every(
        (n) => n === null || number(n, 0.001, 30),
      ) ||
      (line.estimatedKg !== null && !number(line.estimatedKg, 0, 100000)) ||
      (line.unit === "LM" &&
        line.pieces !== null &&
        line.length !== null &&
        Math.abs(line.quantity - line.length * line.pieces) > 0.00001)
    )
      return false;
    if (line.cutLengths !== undefined) {
      const groups = line.cutLengths;
      if (
        line.pallet ||
        line.unit !== "LM" ||
        line.length !== null ||
        !Array.isArray(groups) ||
        groups.length < 1 ||
        groups.length > 100 ||
        groups.some(
          (group) =>
            !group ||
            !number(group.length, 0.001, 30) ||
            !Number.isInteger(group.pieces) ||
            !number(group.pieces, 1, 100000),
        ) ||
        new Set(groups.map((group) => group.length)).size !== groups.length ||
        groups.reduce((total, group) => total + group.pieces, 0) !==
          line.pieces ||
        Math.abs(
          groups.reduce(
            (total, group) => total + group.length * group.pieces,
            0,
          ) - line.quantity,
        ) > 0.00001
      )
        return false;
    }
    if (line.measuredPallet !== undefined) {
      const pallet = line.measuredPallet;
      if (
        !line.pallet ||
        line.unit === "LM" ||
        !pallet ||
        ![pallet.length, pallet.width, pallet.height].every((n) =>
          number(n, 0.001, 30),
        ) ||
        !number(pallet.weightKg, 0.001, 100000)
      )
        return false;
    }
    const s = line.source;
    if (
      !s ||
      !text(s.file, 250) ||
      !text(s.sheet, 100) ||
      !Number.isInteger(s.row) ||
      !number(s.row, 2, 1000) ||
      !Array.isArray(s.columns) ||
      !Array.isArray(s.cells) ||
      s.columns.length !== s.cells.length ||
      s.columns.length > 60 ||
      !s.columns.every((cell) => text(cell, 200)) ||
      !s.cells.every((cell) => text(cell, 2000))
    )
      return false;
    byId.set(line.id, line);
  }
  const allocated = new Map<string, number>();
  const allocate = (line: OrderLine, length: number, pieces: number) => {
    const group = line.cutLengths?.find(group => group.length === length);
    const allocationKey = group ? JSON.stringify([line.id, group.length]) : line.id;
    const total = (allocated.get(allocationKey) ?? 0) + pieces;
    if (total > (group?.pieces ?? line.pieces ?? 0)) return false;
    allocated.set(allocationKey, total);
    return true;
  };
  for (const cargo of plan.cargo) {
    const groups = cargo.composition?.layers.flat() ?? [];
    if (groups.some(group => group.orderLineId !== undefined)) {
      if (cargo.orderLineId !== undefined || cargo.kind !== "custom" || cargo.layerCounts ||
          !layersFitBelow(cargo.composition!.layers)) return false;
      const lot = plan.lots.find(item => item.id === cargo.lot);
      let orderAddress: string | undefined;
      for (const group of groups) {
        const line = group.orderLineId === undefined ? undefined : byId.get(group.orderLineId);
        if (!line || line.pallet || orderIssues(line).length || lot?.orderRef !== line.order ||
          (orderAddress !== undefined && line.address !== orderAddress) ||
          (line.cutLengths ? !line.cutLengths.some(cut => cut.length === group.length) : line.length !== group.length) ||
          line.width !== group.width || line.height !== group.height ||
          !allocate(line, group.length, group.quantity)) return false;
        orderAddress = line.address;
      }
      continue;
    }
    if (cargo.orderLineId === undefined) continue;
    const line = byId.get(cargo.orderLineId);
    if (
      !line ||
      orderIssues(line).length ||
      cargo.productCode !== line.sku ||
      plan.lots.find((lot) => lot.id === cargo.lot)?.orderRef !== line.order ||
      cargo.kind !== "custom" ||
      cargo.layerCounts
    )
      return false;
    const pallet = line.measuredPallet;
    if (pallet) {
      if (
        allocated.has(line.id) ||
        cargo.quantity !== line.pieces ||
        cargo.composition ||
        cargo.bearerHeight !== 0 ||
        cargo.bearerCount !== 0 ||
        Math.abs(cargo.length - pallet.length) > 1e-9 ||
        Math.abs(cargo.width - pallet.width) > 1e-9 ||
        Math.abs(cargo.height - pallet.height) > 1e-9
      )
        return false;
      allocated.set(line.id, cargo.quantity);
      continue;
    }
    const group = line.cutLengths?.find((item) => item.length === cargo.length);
    const length = line.cutLengths ? group?.length : line.length;
    if (
      length == null ||
      line.width === null ||
      line.height === null ||
      Math.abs(cargo.length - length) > 1e-9 ||
      Math.abs(cargo.unitWidth - line.width) > 1e-9 ||
      Math.abs(cargo.unitHeight - line.height) > 1e-9 ||
      cargo.perLayer > cargo.quantity ||
      cargo.width + 1e-9 < cargo.perLayer * line.width ||
      cargo.height + 1e-9 <
        Math.ceil(cargo.quantity / cargo.perLayer) * line.height
    )
      return false;
    const { width, height } = line;
    const layers = cargo.composition?.layers;
    if (
      layers?.some(
        ([group, ...others], i) =>
          others.length > 0 ||
          Math.abs(group.length - length) > 1e-9 ||
          Math.abs(group.width - width) > 1e-9 ||
          Math.abs(group.height - height) > 1e-9 ||
          (i > 0 && group.quantity > layers[i - 1][0].quantity),
      )
    )
      return false;
    if (!allocate(line, cargo.length, cargo.quantity)) return false;
  }
  return true;
}
