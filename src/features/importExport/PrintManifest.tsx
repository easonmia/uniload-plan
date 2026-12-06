import type { Plan } from "../../domain/types";
import { Brand } from "../../components/Brand";
import { deliveryStops } from "../../domain/deliveryStops";
import {
  buildPackageSummary,
  formatPackageSize,
  formatPackageWeight,
} from "../../domain/packageSummary";
import { useI18n } from "../../i18n/I18n";
export function PrintManifest({ plan }: { plan: Plan }) {
  const { t } = useI18n();
  return (
    <section className="print-sheet">
      <Brand />
      <h1>{t("装载与配送清单")}</h1>
      <p>
        {plan.title} · {plan.vehicle.plate} · {plan.vehicle.length} ×{" "}
        {plan.vehicle.width} m
      </p>
      <p>{t("本清单不构成安全认证。轴荷、绑扎、承压与吊装均需复核。")}</p>
      {deliveryStops(plan).map(({ key, address, orders }, index) => (
        <section key={key}>
          <h2>{t(`Stop ${index + 1}`)} · {address || orders[0].name}</h2>
          {orders.map((l) => (
            <div key={l.id}>
              <h3>{[l.name, l.orderRef, l.customerName].filter(Boolean).join(" · ")}</h3>
              {l.note && <p>{l.note}</p>}
          <table>
            <thead>
              <tr>
                {[
                  "Package",
                  "Product code / SKU",
                  "Overall size",
                  "数量",
                  "Timber layer layout",
                  "Pack weight",
                  "Source",
                  "Position X / Z / Y",
                  "Status",
                  "Note",
                ].map((label) => (
                  <th key={label}>{t(label)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {plan.cargo
                .filter((c) => c.lot === l.id)
                .map((c) => {
                  const s = buildPackageSummary(plan, c.id)!;
                  return (
                    <tr key={c.id}>
                      <td>
                        {c.id} {c.name}
                      </td>
                      <td>{s.productCode}</td>
                      <td>{formatPackageSize(s)}</td>
                      <td>{s.quantity}</td>
                      <td>
                        {c.composition?.layers
                          .map((layer) =>
                            layer
                              .map(
                                (group) => `${group.name} × ${group.quantity}`,
                              )
                              .join(" + "),
                          )
                          .join(" / ") ??
                          c.layerCounts?.join(" / ") ??
                          "—"}
                      </td>
                      <td>{t(formatPackageWeight(s))}</td>
                      <td>
                        {t(
                          s.weight.source === "measured"
                            ? "Measured"
                            : s.weight.source === "estimated"
                              ? "Estimated"
                              : "Not measured",
                        )}
                      </td>
                      <td>
                        {c.x} / {c.z} / {c.y} m
                      </td>
                      <td>
                        {t(
                          c.status === "loaded"
                            ? "Loaded"
                            : c.status === "staged"
                              ? "Staged"
                              : "Unloaded",
                        )}
                      </td>
                      <td>{c.note}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
            </div>
          ))}
        </section>
      ))}
      <p>{plan.note}</p>
    </section>
  );
}
