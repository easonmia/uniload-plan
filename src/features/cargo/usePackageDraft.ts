import { useState } from "react";
import type { Cargo, PackageComposition } from "../../domain/types";
import { compositionFacts } from "../../domain/packageComposition";
import { timberLayerFacts } from "../../domain/timberLayers";
import { round } from "../../domain/geometry";
export interface PackageDraft {
  kind: Cargo["kind"];
  name: string;
  productCode: string;
  lot: string;
  length: number;
  unitW: number;
  unitH: number;
  quantity: number;
  perLayer: number;
  bearer: number;
  weightKg: number | null;
  layerCounts?: number[];
  composition?: PackageComposition;
  orderLineId?: string;
}
export function createPackageDraft(): PackageDraft {
  return {
    kind: "timber",
    name: "H1 timber · 100 × 50",
    productCode: "",
    lot: "",
    length: 6,
    unitW: 100,
    unitH: 50,
    quantity: 104,
    perLayer: 8,
    bearer: 150,
    weightKg: null,
  };
}
export function packageFromDraft(
  d: PackageDraft,
  lot: string,
  id: string,
): Cargo {
  if (
    !d.name.trim() ||
    ![d.length, d.unitW, d.unitH, d.quantity, d.perLayer].every(
      (n) => Number.isFinite(n) && n > 0,
    ) ||
    !Number.isInteger(d.quantity) ||
    !Number.isInteger(d.perLayer) ||
    !Number.isFinite(d.bearer) ||
    d.bearer < 0
  )
    throw new Error("Check the package dimensions and quantity.");
  const composed = d.composition ? compositionFacts(d.composition) : null;
  const layers =
    d.layerCounts !== undefined
      ? timberLayerFacts(
          d.layerCounts,
          d.unitW / 1000,
          d.unitH / 1000,
          d.length,
        )
      : null;
  if (layers && d.kind !== "timber")
    throw new Error("Custom layers are only available for timber.");
  const perLayer = d.orderLineId
    ? Math.min(d.perLayer, d.quantity)
    : d.perLayer;
  const size = d.orderLineId ? (n: number) => Number(n.toFixed(9)) : round;
  const width =
    layers?.width ??
    size((d.unitW / 1000) * (d.kind === "plywood" ? 1 : perLayer));
  const height =
    layers?.height ?? size((d.unitH / 1000) * Math.ceil(d.quantity / perLayer));
  return {
    id,
    name: d.name.trim(),
    productCode: d.productCode.trim() || undefined,
    ...(d.orderLineId ? { orderLineId: d.orderLineId } : {}),
    lot,
    kind: d.kind,
    length: composed?.size.length ?? d.length,
    width: composed?.size.width ?? width,
    height: composed?.size.height ?? height,
    quantity: composed?.quantity ?? layers?.quantity ?? d.quantity,
    unitWidth: d.unitW / 1000,
    unitHeight: d.unitH / 1000,
    perLayer: composed?.perLayer ?? layers?.perLayer ?? perLayer,
    ...(d.composition ? { composition: d.composition } : {}),
    ...(d.layerCounts ? { layerCounts: [...d.layerCounts] } : {}),
    bearerHeight: d.bearer / 1000,
    bearerCount: 3,
    bearerWidth: 0.09,
    weightKg: d.weightKg,
    estimatedKg:
      composed || d.kind === "custom"
        ? null
        : layers
          ? layers.volume * 500
          : d.length * width * height * (d.kind === "plywood" ? 593 : 500),
    x: 0,
    y: 0,
    z: 0,
    rotated: false,
    status: "staged",
    note: "",
  };
}
export function patchPackageDraft(
  d: PackageDraft,
  p: Partial<PackageDraft>,
): PackageDraft {
  const changed = (key: keyof PackageDraft) => {
    const a = d[key],
      b = p[key];
    return (
      key in p &&
      (typeof a === "number" && typeof b === "number"
        ? Math.abs(a - b) > 1e-9
        : JSON.stringify(a) !== JSON.stringify(b))
    );
  };
  if (!Object.keys(p).some((key) => changed(key as keyof PackageDraft)))
    return d;
  const physical = (
    [
      "length",
      "unitW",
      "unitH",
      "quantity",
      "perLayer",
      "bearer",
      "layerCounts",
      "composition",
      "kind",
    ] as const
  ).some(changed);
  const next = { ...d, ...p, ...(physical ? { weightKg: null } : {}) };
  if (next.orderLineId) next.perLayer = Math.min(next.perLayer, next.quantity);
  return next;
}
export function usePackageDraft() {
  const [draft, setDraft] = useState(createPackageDraft);
  const patch = (p: Partial<PackageDraft>) =>
    setDraft((d) => patchPackageDraft(d, p));
  const changeKind = (kind: Cargo["kind"]) =>
    setDraft((d) =>
      kind === d.kind
        ? d
        : kind === "plywood"
          ? {
              ...d,
              kind,
              layerCounts: undefined,
              composition: undefined,
              name: "Plywood · 17 mm",
              length: 2.4,
              unitW: 1200,
              unitH: 17,
              quantity: 5,
              perLayer: 1,
              weightKg: null,
            }
          : {
              ...createPackageDraft(),
              lot: d.lot,
              kind,
              name:
                kind === "custom" ? "Custom package" : "H1 timber · 100 × 50",
            },
    );
  return { draft, patch, changeKind, replaceDraft: setDraft };
}
