import type { DriverManifest } from "../../domain/driverManifest";
import { useI18n } from "../../i18n/I18n";

export function DriverManifestContent({ manifest }: { manifest: DriverManifest }) {
  const { t } = useI18n();
  return (
    <>
      {!manifest.stops.length && <p>{t("添加配送订单后即可查看司机清单。")}</p>}
      {manifest.stops.map(({ key, address, orders }, index) => (
        <section key={key} className="driver-stop">
          <div className="driver-stop-heading">
            <h3>{t(`Stop ${index + 1}`)} · {address}</h3>
          </div>
          {orders.map(order => (
            <div key={order.id} className="driver-order">
              <h4>{[order.reference, order.customer].filter(Boolean).join(" · ")}</h4>
              {order.note && <p className="driver-stop-note">{order.note}</p>}
              {order.packs.length ? (
                <ul>
                  {order.packs.map(pack => (
                    <li key={pack.id}>
                      <div><strong>{pack.id}</strong><span>{pack.name}</span></div>
                      <span className={`driver-status driver-status-${pack.status}`}>
                        {t(pack.status === "loaded" ? "Loaded" : pack.status === "staged" ? "Staged" : "Unloaded")}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p>{t("这条配送记录还没有货包。")}</p>}
            </div>
          ))}
        </section>
      ))}
      {manifest.note && <p className="driver-stop-note">{manifest.note}</p>}
    </>
  );
}
