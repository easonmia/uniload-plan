import type { Cargo, Plan } from "./types";
import { dimensions } from "./geometry";
import { packageOrderLineIds } from "./orderImport";
import { deliveryIndices } from "./deliveryStops";

export interface PackageSummary {
  id: string;
  productName: string;
  productCode: string | null;
  customerName: string | null;
  orderReference: string | null;
  deliveryId: string;
  deliveryName: string;
  stopNumber: number;
  outerSize: { length: number; width: number; height: number };
  quantity: number;
  weight: { kg: number | null; source: "measured" | "estimated" | "unknown" };
  status: Cargo["status"];
  hidden: boolean;
}

export function buildPackageSummary(
  plan: Plan,
  cargoId: string,
): PackageSummary | null {
  const c = plan.cargo.find((c) => c.id === cargoId);
  if (!c) return null;
  const lot = plan.lots.find((l) => l.id === c.lot);
  const sourceIds = packageOrderLineIds(c);
  const sourceCodes = plan.orderLines?.filter(line => sourceIds.includes(line.id)).map(line => line.sku) ?? [];
  return {
    id: c.id,
    productName: c.name,
    productCode: c.productCode?.trim() || [...new Set(sourceCodes)].join(" / ") || null,
    customerName: lot?.customerName?.trim() || null,
    orderReference: lot?.orderRef?.trim() || null,
    deliveryId: c.lot,
    deliveryName: lot?.name ?? "",
    stopNumber: (deliveryIndices(plan).get(c.lot) ?? -1) + 1,
    outerSize: dimensions(c),
    quantity: c.quantity,
    status: c.status,
    hidden: c.hidden ?? false,
    weight:
      c.weightKg !== null
        ? { kg: c.weightKg, source: "measured" }
        : c.estimatedKg !== null
          ? { kg: c.estimatedKg, source: "estimated" }
          : { kg: null, source: "unknown" },
  };
}

export function formatPackageSize(s: PackageSummary): string {
  const d = s.outerSize;
  return (
    [d.length, d.width, d.height]
      .map((value) => Number(value.toFixed(9)))
      .join(" × ") + " m"
  );
}
export function formatPackageWeight(s: PackageSummary): string {
  return s.weight.kg === null
    ? "Not recorded"
    : `${new Intl.NumberFormat("en-NZ", { maximumFractionDigits: 1 }).format(s.weight.kg)} kg`;
}
