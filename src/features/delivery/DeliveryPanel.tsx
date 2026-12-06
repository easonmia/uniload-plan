import { randomId } from "../../domain/randomId";
import { useI18n } from "../../i18n/I18n";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  Plus,
  Printer,
  RotateCcw,
} from "lucide-react";
import { StopPreviewPanel } from "./StopPreviewPanel";
import type { Plan } from "../../domain/types";
import { reorderStop } from "../../domain/delivery";
import { deliveryStops, hasUnusedUnassignedLot, UNASSIGNED_LOT } from "../../domain/deliveryStops";
import { DeliveryOrderCard } from "./DeliveryOrderCard";
import "./delivery.css";
export default function DeliveryPanel({
  plan,
  onChange,
  onNext,
  onReset,
  onError,
  onOpenManifest,
}: {
  plan: Plan;
  onChange: (p: Plan) => void;
  onNext: () => void;
  onReset: () => void;
  onError: (s: string) => void;
  onOpenManifest: () => void;
}) {
  const { t } = useI18n();

  const stops = deliveryStops(plan);
  const total = plan.cargo.filter((c) => c.status !== "staged").length,
    done = plan.cargo.filter((c) => c.status === "unloaded").length;
  const add = (copyId?: string) => {
    const replacePlaceholder = hasUnusedUnassignedLot(plan);
    if (!replacePlaceholder && plan.lots.length >= 50) {
      onError(t("当前方案最多 50 条配送记录"));
      return;
    }
    const original = plan.lots.find((order) => order.id === copyId);
    const order = {
      id: randomId(),
      name: original ? t(`${original.name} · 新单`) : t(`配送 ${stops.length + 1}`),
      address: original?.address ?? "",
      orderRef: "",
      customerName: original?.customerName ?? "",
      note: "",
    };
    onChange({
      ...plan,
      lots: replacePlaceholder
        ? plan.lots.map(item => item.id === UNASSIGNED_LOT ? order : item)
        : [...plan.lots, order],
    });
  };
  return (
    <>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">DELIVERY SEQUENCE</span>
          <h2>{t("配送与订单")}</h2>
        </div>
        <button
          className="icon-btn outlined"
          aria-label={t("新增配送记录")}
          onClick={() => add()}
        >
          <Plus size={17} />
        </button>
      </div>
      <button type="button" className="secondary driver-manifest-trigger" onClick={onOpenManifest}>
        <Printer size={17} />
        {t("司机清单")}
      </button>
      <div className="route-note">
        <strong>{t(`${stops.length} 站 · ${stops.reduce((count, stop) => count + stop.orders.length, 0)} 张订单`)}</strong>
        <small>{t("同地址订单可归到同一站。调序时整站移动。")}</small>
      </div>
      <StopPreviewPanel plan={plan} />
      {stops.map((stop, index) => (
        <section className="delivery-visit" key={stop.key}>
          <div className="section-heading">
            <h3>
              <span className="lot-square">{index + 1}</span>
              {stop.address || t("地址待填写")}
            </h3>
            <div className="stop-controls">
              <button className="icon-btn" aria-label={t(`上移第 ${index + 1} 站`)}
                disabled={index === 0} onClick={() => onChange(reorderStop(plan, stop.orders[0].id, -1))}>
                <ArrowUp size={16} />
              </button>
              <button className="icon-btn" aria-label={t(`下移第 ${index + 1} 站`)}
                disabled={index === stops.length - 1} onClick={() => onChange(reorderStop(plan, stop.orders[0].id, 1))}>
                <ArrowDown size={16} />
              </button>
            </div>
          </div>
          {stop.orders.map(order => (
            <DeliveryOrderCard key={order.id} order={order} stop={stop} stops={stops} plan={plan}
              onChange={onChange} onError={onError} onCopy={() => add(order.id)} />
          ))}
        </section>
      ))}
      <button className="dashed-btn" onClick={() => add()}>
        <Plus size={15} />
        {t("新增地址 / 配送单")}
      </button>
      <div className="section-heading">
        <h3>{t("卸货模拟")}</h3>
        <span>
          {done} / {total} {t("包")}
        </span>
      </div>
      <div className="progress-track">
        <i style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <button
        className="primary full"
        onClick={onNext}
        disabled={!plan.cargo.some((c) => c.status === "loaded")}
      >
        <ArrowDownToLine size={16} />
        {t("按站点卸下一包")}
      </button>
      <button className="secondary full" onClick={onReset} disabled={!done}>
        <RotateCcw size={14} />
        {t("恢复模拟卸货")}
      </button>
      <p className="hint">
        {t(
          "按上方当前顺序送货；调序后重新检查上方遮挡。隐藏货物仍参与检查，不能直接抽走承托货物。",
        )}
      </p>
      <label className="field">
        <span>{t("整趟配送备注")}</span>
        <textarea
          aria-label={t("配送总备注")}
          maxLength={1500}
          value={plan.note}
          onChange={(e) => onChange({ ...plan, note: e.target.value })}
        />
      </label>
    </>
  );
}
