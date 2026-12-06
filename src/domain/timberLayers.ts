import type { Cargo } from "./types";
const rounded = (n: number) => Math.round(n * 1e6) / 1e6;
export function timberLayerFacts(
  counts: number[],
  unitWidth: number,
  unitHeight: number,
  length: number,
) {
  if (
    !Array.isArray(counts) ||
    !counts.length ||
    counts.length > 100 ||
    !counts.every((n) => Number.isInteger(n) && n >= 1 && n <= 1000) ||
    ![unitWidth, unitHeight, length].every(
      (n) => Number.isFinite(n) && n >= 0.001 && n <= 30,
    )
  )
    throw new Error("Enter 1–100 layers with 1–1000 pieces per layer.");
  const quantity = counts.reduce((sum, n) => sum + n, 0),
    width = rounded(Math.max(...counts) * unitWidth),
    height = rounded(counts.length * unitHeight);
  if (width > 30 || height > 30)
    throw new Error("Layer dimensions exceed the 30 m package limit.");
  return {
    quantity,
    width,
    height,
    perLayer: Math.max(...counts),
    volume: rounded(quantity * unitWidth * unitHeight * length),
  };
}
export function validateTimberProfile(c: Cargo): void {
  if (c.layerCounts === undefined) return;
  if (c.kind !== "timber")
    throw new Error("Custom layers are only available for timber.");
  const f = timberLayerFacts(
    c.layerCounts,
    c.unitWidth,
    c.unitHeight,
    c.length,
  );
  if (
    c.quantity !== f.quantity ||
    c.perLayer !== f.perLayer ||
    Math.abs(c.width - f.width) > 1e-6 ||
    Math.abs(c.height - f.height) > 1e-6
  )
    throw new Error(
      "Layer counts must match the package quantity and dimensions.",
    );
}
export function timberSupportRect(c: Cargo, face: "top" | "bottom") {
  const pieceCount =
    c.layerCounts?.[face === "top" ? c.layerCounts.length - 1 : 0];
  const width =
    pieceCount !== undefined &&
    (face === "top" || c.bearerHeight === 0 || c.bearerCount === 0)
      ? rounded(pieceCount * c.unitWidth)
      : c.width;
  const inset = rounded((c.width - width) / 2);
  return c.rotated
    ? { x: c.x, z: rounded(c.z + inset), width: c.length, length: width }
    : { x: rounded(c.x + inset), z: c.z, width, length: c.length };
}
/** Local solids share the same metric profile as validation and support. */
export function timberLayerBoxes(c: Cargo) {
  return (c.layerCounts ?? []).map((count, index) => ({
    count,
    width: rounded(count * c.unitWidth),
    height: c.unitHeight,
    length: c.length,
    y: rounded(c.bearerHeight + (index + 0.5) * c.unitHeight),
  }));
}
/** Preserve quantity exactly, or reject conversion rather than truncating it. */
export function uniformTimberLayers(
  quantity: number,
  perLayer: number,
): number[] {
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    !Number.isInteger(perLayer) ||
    perLayer < 1 ||
    perLayer > 1000 ||
    Math.ceil(quantity / perLayer) > 100
  )
    throw new Error(
      "This arrangement exceeds 100 layers or 1000 pieces per layer. Change the distribution first; the quantity has been kept.",
    );
  return Array.from({ length: Math.ceil(quantity / perLayer) }, (_, i) =>
    Math.min(perLayer, quantity - i * perLayer),
  );
}
