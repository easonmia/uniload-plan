import {
  buildPackageSummary,
  formatPackageSize,
  formatPackageWeight,
} from "../../domain/packageSummary";
import type { Cargo, Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";
export function PackageSummary({ plan, cargo }: { plan: Plan; cargo: Cargo }) {
  const { t } = useI18n(),
    s = buildPackageSummary(
      {
        ...plan,
        cargo: plan.cargo.map((c) => (c.id === cargo.id ? cargo : c)),
      },
      cargo.id,
    );
  if (!s) return null;
  return (
    <dl className="package-summary">
      <div>
        <dt>{t("Order")}</dt>
        <dd>{s.orderReference || t("Order not entered")}</dd>
      </div>
      <div>
        <dt>{t("Customer")}</dt>
        <dd>{s.customerName || t("Not entered")}</dd>
      </div>
      <div>
        <dt>{t("Product code / SKU")}</dt>
        <dd>{s.productCode || t("Not entered")}</dd>
      </div>
      <div>
        <dt>{t("Overall size")}</dt>
        <dd>{formatPackageSize(s)}</dd>
      </div>
      <div className="package-summary-mass">
        <dt>{t("Pack weight")}</dt>
        <dd>
          {t(formatPackageWeight(s))}
          <small>
            {t(
              s.weight.source === "measured"
                ? "Measured"
                : s.weight.source === "estimated"
                  ? "Estimated"
                  : "Not measured",
            )}
          </small>
        </dd>
      </div>
    </dl>
  );
}
