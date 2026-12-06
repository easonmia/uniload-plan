import { packageOrderLineIds } from "../../domain/orderImport";
import type { Cargo, Plan } from "../../domain/types";
export function filterPackages(
  plan: Plan,
  query: string,
  deliveryId: string,
  status: Cargo["status"] | "all",
): Cargo[] {
  const q = query.trim().toLocaleLowerCase();
  return plan.cargo.filter((c) => {
    if (
      (deliveryId && c.lot !== deliveryId) ||
      (status !== "all" && c.status !== status)
    )
      return false;
    if (!q) return true;
    const lot = plan.lots.find((l) => l.id === c.lot);
    const sourceIds = packageOrderLineIds(c);
    const sourceCodes = plan.orderLines?.filter(line => sourceIds.includes(line.id)).map(line => line.sku) ?? [];
    return (
      [
        c.id,
        c.name,
        c.productCode,
        ...sourceCodes,
        ...(c.composition?.layers.flat().map((group) => group.name) ?? []),
        lot?.name,
        lot?.orderRef,
        lot?.customerName,
      ].some((v) => v?.toLocaleLowerCase().includes(q))
    );
  });
}
