import { dimensions, overlapFootprint } from "./geometry";
import type { Plan, Warning } from "./types";

export function loadingRuleWarnings(plan: Plan): Warning[] {
  const skuList = new Set((plan.deckOnlySkus ?? "").toLowerCase().split(",").map(sku => sku.trim()).filter(Boolean));
  const loaded = plan.cargo.filter(pack => pack.status === "loaded");
  return loaded.flatMap<Warning>(pack => {
    if (pack.y <= 0.0001) return [];
    const sku = pack.productCode?.trim().toLowerCase();
    const warnings: Warning[] = [];
    if (sku && skuList.has(sku)) warnings.push({
      code: "deck-only", level: "warning", cargoId: pack.id,
      title: "Package must lie on the deck",
      detail: "Move the package to deck level and review the loading sequence.",
    });
    const lower = loaded.find(base => base.id !== pack.id &&
      Math.abs(base.y + dimensions(base).height - pack.y) < 0.001 &&
      overlapFootprint(base, pack) > 0.0001);
    if (lower) warnings.push({
      code: "stack-capacity-unknown", level: "info", cargoId: pack.id,
      title: "Confirm lower package capacity",
      detail: "The lower package capacity has not been verified.",
    });
    return warnings;
  });
}
