import type { PackageSummary } from "../domain/packageSummary";
import {
  formatPackageSize,
  formatPackageWeight,
} from "../domain/packageSummary";
export type LabelDensity = "compact" | "detail" | "id";
export function buildPackageLabel(
  s: PackageSummary,
  density: LabelDensity,
): string[] {
  if (density === "id") return [s.id];
  const order = s.orderReference ?? "Order not entered";
  const short =
    density === "compact" && order.length > 22
      ? `${order.slice(0, 19)}…`
      : order;
  const source =
    s.weight.source === "unknown"
      ? ""
      : s.weight.source === "measured"
        ? " · Measured"
        : " · Estimated";
  return [
    `${s.id} · ${short}`,
    formatPackageSize(s),
    `${formatPackageWeight(s)}${source}`,
  ];
}
