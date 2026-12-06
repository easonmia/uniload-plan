import type { Plan } from "../../domain/types";
import { previewUnloadStops } from "../../domain/stopPreview";
import { useI18n } from "../../i18n/I18n";

export function StopPreviewPanel({ plan }: { plan: Plan }) {
  const { t, language } = useI18n();
  const stops = previewUnloadStops(plan);
  const mass = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  return (
    <details className="route-note">
      <summary>
        <strong>{t("Preview each unload stop")}</strong>
      </summary>
      <p>
        {t(
          "This preview starts from the current truck. Blocked packs remain on board and no cargo is moved.",
        )}
      </p>
      {!stops.length && <p>{t("Add cargo to see the stop preview.")}</p>}
      {stops.map(
        ({ stop, index, unloadIds, blocked, stagedIds, remaining, balance }) => (
          <section className="delivery-edit" key={stop.key}>
            <h3>
              {index + 1}. {stop.address || stop.orders[0].name}
            </h3>
            {stop.orders.map(order => (
              <p key={order.id}>
                {order.orderRef || order.name}{order.note && ` · ${order.note}`}
              </p>
            ))}
            <p>
              {t("Can unload")} · {unloadIds.join(", ") || "—"}
            </p>
            {blocked.map(({ cargoId, blockerIds }) => (
              <p key={cargoId}>
                <strong>{t("Blocked")}</strong> · {cargoId} ←{" "}
                {blockerIds.join(", ")}
              </p>
            ))}
            {stagedIds.length > 0 && (
              <p>
                {t("Still in the yard")} · {stagedIds.join(", ")}
              </p>
            )}
            <p>{t(`${remaining} packs remain on the truck`)}</p>
            <p>
              {t("Remaining left / right")} ·{" "}
              {remaining > 0 && balance.differencePct === null
                ? "—"
                : `${mass.format(balance.leftKg)} / ${mass.format(balance.rightKg)} kg`}
              {balance.differencePct !== null &&
                ` · ${balance.differencePct.toFixed(1)}%`}
            </p>
            {remaining > 0 && (
              <p>
                {t(
                  `${balance.estimated} estimated · ${balance.unknown} missing weights`,
                )}
              </p>
            )}
          </section>
        ),
      )}
    </details>
  );
}
