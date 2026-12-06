import { Copy, StickyNote, Trash2 } from "lucide-react";
import { addressKey, assignDeliveryStop, changeDeliveryAddress } from "../../domain/deliveryStops";
import type { DeliveryStop } from "../../domain/deliveryStops";
import { colorForLot, removeStop } from "../../domain/delivery";
import { packageOrderLineIds } from "../../domain/orderImport";
import type { Lot, Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";

export function DeliveryOrderCard({
  order,
  stop,
  stops,
  plan,
  onChange,
  onCopy,
  onError,
}: {
  order: Lot;
  stop: DeliveryStop;
  stops: DeliveryStop[];
  plan: Plan;
  onChange: (plan: Plan) => void;
  onCopy: () => void;
  onError: (message: string) => void;
}) {
  const { t } = useI18n();
  const packs = plan.cargo.filter(pack => pack.lot === order.id);
  const address = addressKey(order.address);
  const shared = stop.orders.length > 1;
  const matches = stops.filter(item =>
    item.key !== stop.key && address && addressKey(item.address) === address);
  const patch = (changes: Partial<Lot>) => onChange({
    ...plan,
    lots: plan.lots.map(item => item.id === order.id ? { ...item, ...changes } : item),
  });

  return (
    <div className="delivery-edit" style={{ "--lot-color": colorForLot(order.id) } as React.CSSProperties}>
      <div className="section-heading">
        <h3>{order.orderRef || order.name}</h3>
        <div className="stop-controls">
          <button className="icon-btn" aria-label={`${order.name} · ${t("同地址新建订单")}`} title={t("同地址新建订单")} onClick={onCopy}>
            <Copy size={15} />
          </button>
          <button className="icon-btn" aria-label={t(`删除${order.name}`)} onClick={() => {
            try {
              onChange(removeStop(plan, order.id));
            } catch (error) {
              onError(t((error as Error).message));
            }
          }}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      {(shared || matches.length > 0) && (
        <label className="field">
          <span>{t("停靠站")}</span>
          <select
            aria-label={`${t("停靠站")} · ${order.orderRef || order.name}`}
            value={shared ? "current" : "separate"}
            onChange={event => {
              const selected = stops.find(item => item.key === event.target.value);
              const target = selected?.orders[0].id;
              onChange(assignDeliveryStop(plan, order.id, target ?? null));
            }}
          >
            {shared && <option value="current">{t("与同址订单同站")}</option>}
            <option value="separate">{t("单独停靠")}</option>
            {matches.map(item => (
              <option key={item.key} value={item.key}>
                {t(`加入第 ${stops.indexOf(item) + 1} 站`)} · {item.orders.map(member => member.orderRef || member.name).join(", ")}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="field-grid">
        <label className="field">
          <span>{t("配送名称")}</span>
          <input aria-label={t(`${order.name}名称`)} value={order.name} maxLength={60}
            onChange={event => patch({ name: event.target.value })} />
        </label>
        <label className="field">
          <span>{t("订单编号")}</span>
          <input aria-label={t(`${order.name}订单编号`)} placeholder={t("例如 SO-001")}
            readOnly={packs.some(pack => packageOrderLineIds(pack).length > 0)}
            value={order.orderRef ?? ""} maxLength={100}
            onChange={event => patch({ orderRef: event.target.value })} />
        </label>
      </div>
      <label className="field">
        <span>{t("Customer")}</span>
        <input aria-label={`${order.name} ${t("Customer")}`} value={order.customerName ?? ""}
          maxLength={200} placeholder={t("Customer name")}
          onChange={event => patch({ customerName: event.target.value })} />
      </label>
      <label className="field">
        <span>{t("地址 / 工地名称")}</span>
        <input key={order.address} aria-label={t(`${order.name}地址`)}
          defaultValue={order.address} maxLength={300}
          onBlur={event => {
            if (event.currentTarget.value !== order.address)
              onChange(changeDeliveryAddress(plan, order, event.currentTarget.value));
          }}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
          }} />
        {shared && <small>{t("修改地址后，此订单会单独停靠。")}</small>}
      </label>
      <label className="field">
        <span><StickyNote size={12} /> {t("给司机的 Note")}</span>
        <textarea aria-label={t(`${order.name}司机备注`)} value={order.note} maxLength={1500}
          onChange={event => patch({ note: event.target.value })} />
      </label>
      <p className="hint">
        {t("关联")}{packs.length} {t("包货物 ·")} {order.orderRef || t("订单编号可后补")}
      </p>
    </div>
  );
}
