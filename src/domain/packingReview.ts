import { compositionFacts, layerFootprint, layersFitBelow } from "./packageComposition";
import { packageOrderLineIds } from "./orderImport";
import type { PackingLimits } from "./orderPacking";
import { inferPackingMaterial, isSheetMaterial } from "./packingMaterial";
import type { PackingMaterial } from "./packingMaterial";
import type { Cargo, Plan } from "./types";

export interface PackingDraft {
  cargo: Cargo;
  material: PackingMaterial;
}

export function combinePackingDrafts(plan: Plan, drafts: PackingDraft[], limits: PackingLimits): Cargo {
  if (drafts.length < 2) throw new Error("Select at least two packages to combine.");
  const selected = drafts.map(draft => draft.cargo);
  const sourceIds = new Set(selected.flatMap(packageOrderLineIds));
  const sources = (plan.orderLines ?? []).filter(line => sourceIds.has(line.id));
  const first = sources[0];
  if (!first || sources.length !== sourceIds.size ||
      sources.some(line => line.order !== first.order || line.address !== first.address))
    throw new Error("Combine packages from the same order and delivery address.");
  const sourceMaterials = sources.map(line => line.packingMaterial ?? inferPackingMaterial(line.name));
  const identified = sources.map(line => inferPackingMaterial(line.name));
  const classified = [...sourceMaterials, ...identified];
  if (classified.includes("timber") && classified.some(isSheetMaterial))
    throw new Error("Timber and sheet goods are packed separately.");
  if (sourceMaterials.includes("small") ||
      (sourceMaterials.includes("cement") && sourceMaterials.some(item => item !== "cement" && item !== "unknown")))
    throw new Error("Confirm compatible materials before combining these packages.");
  const materials = drafts.map(draft => draft.material);
  const main = materials.filter(material => material !== "other");
  const material = main.includes("plaster") ? "plaster" : (main[0] ?? "other");
  if (materials.includes("small") || materials.includes("unknown") ||
      (material === "cement" && materials.includes("other")) ||
      main.some(item => item !== material && !(item === "boards" && material === "plaster")))
    throw new Error("Confirm compatible materials before combining these packages.");

  const base = selected[0];
  if (selected.some(pack => !pack.composition))
    throw new Error("Confirm the piece layout for each selected package.");
  if (selected.some(pack => pack.bearerHeight !== base.bearerHeight || pack.bearerCount !== base.bearerCount || pack.bearerWidth !== base.bearerWidth || (pack.bearerDirection ?? "across") !== (base.bearerDirection ?? "across")))
    throw new Error("Match bearer settings before combining packages.");

  const layers = selected.flatMap(pack => pack.composition!.layers.map(layer =>
    layer.map(group => ({ ...group, orderLineId: group.orderLineId ?? pack.orderLineId })),
  ))
    .map(layer => ({ layer, ...layerFootprint(layer) }))
    .sort((a, b) => Math.abs(b.width - a.width) <= 1e-9 ? b.length - a.length : b.width - a.width)
    .map(({ layer }) => layer);
  if (layers.some(layer => layer.some(group => !group.orderLineId)))
    throw new Error("Package contents must have a source order line.");
  if (!layersFitBelow(layers))
    throw new Error("Each upper layer must fit within the layer below.");

  const composition = { layers };
  const facts = compositionFacts(composition);
  const width = facts.size.width * 1000;
  const tooWide = isSheetMaterial(material) ? width > limits.maxWidthMm + 1e-6 : width >= limits.maxWidthMm - 1e-6;
  if (tooWide || (facts.size.height + base.bearerHeight) * 1000 > limits.maxHeightMm + 1e-6)
    throw new Error("Combined package exceeds the packing limits.");

  const estimated = selected.every(pack => pack.estimatedKg !== null)
    ? selected.reduce((mass, pack) => mass + (pack.estimatedKg ?? 0), 0)
    : null;
  if (estimated !== null && estimated > 100000)
    throw new Error("Combined package weight exceeds the recorded weight limit.");
  const note = [...new Set(selected.map(pack => pack.note).filter(Boolean))].join("\n");
  if (note.length > 1500) throw new Error("Shorten the customer notes before combining packages.");
  return {
    ...base,
    ...facts.size,
    name: [...new Set(sources.map(line => line.name))].join(" + ").slice(0, 60),
    quantity: facts.quantity,
    perLayer: facts.perLayer,
    orderLineId: undefined,
    productCode: undefined,
    packingMaterial: material,
    composition,
    weightKg: null,
    estimatedKg: estimated === null ? null : Number(estimated.toFixed(9)),
    note,
  };
}

export function requiredBearerLengthMm(pack: Cargo) {
  return Math.round((pack.bearerDirection === "along" ? pack.length : pack.width) * 1e6) / 1000;
}

export function matchingBearerLength(pack: Cargo, lengthMm: number) {
  return Math.abs(requiredBearerLengthMm(pack) - lengthMm) < 1e-6;
}
