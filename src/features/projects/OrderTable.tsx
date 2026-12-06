import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { colorForLot } from "../../domain/delivery";
import { useI18n } from "../../i18n/I18n";
import type { ProjectOrder } from "./projectOrders";

export function ProjectOrders({ orders, selected, onSelect, onAdd }: {
  orders: ProjectOrder[];
  selected: string;
  onSelect: (key: string) => void;
  onAdd: (reference: string, address: string) => boolean;
}) {
  const { t, language } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reference, setReference] = useState("");
  const [address, setAddress] = useState("");
  const format = new Intl.NumberFormat(language === "zh" ? "zh-CN" : "en-NZ", { maximumFractionDigits: 1 });

  return (
    <section className="project-orders" aria-labelledby="project-orders-heading">
      <header>
        <h3 id="project-orders-heading">{t("订单列表")} <span>{orders.length}</span></h3>
        <button type="button" className="text-button" onClick={() => {
          setReference("");
          setAddress("");
          dialog.current?.showModal();
        }}><Plus size={16} />{t("添加订单")}</button>
      </header>
      {orders.length > 0 ? <>
        <div className="project-orders-scroll">
          <table>
            <thead><tr><th scope="col">{t("订单")}</th><th scope="col">{t("配送站点")}</th><th scope="col">{t("包数")}</th><th scope="col">{t("货包重量")}</th></tr></thead>
            <tbody>
              {orders.map(order => <tr key={order.key} className={selected === order.key ? "active" : ""}>
                <td><button type="button" aria-pressed={selected === order.key} onClick={() => onSelect(order.key)}>
                  <span className="project-order-color" style={{ background: order.lotId ? colorForLot(order.lotId) : "#919d96" }} />
                  <span>{order.reference || t(order.name)}</span>
                </button></td>
                <td title={order.address || undefined}>
                  {order.sequence === null ? t("待分包") : `${t("Stop")} ${order.sequence}`}
                  {order.address && <small>{order.address}</small>}
                </td>
                <td>{order.packs.length}{order.sourceLines > 0 && <small>{t("{0} 行订单明细").replace("{0}", String(order.sourceLines))}</small>}</td>
                <td>{order.packs.length > order.unknown ? `${format.format(order.kg)} kg` : "—"}
                  {order.unknown > 0 && <small>{t("含未录入重量")}</small>}
                  {order.estimated && <small>{t("Estimated")}</small>}
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {selected && <button type="button" className="text-button project-order-clear" onClick={() => onSelect("")}>{t("查看全部货包")}</button>}
      </> : <p>{t("导入 Excel 或添加订单开始。")}</p>}
      <dialog ref={dialog} className="help-modal compact plan-title-dialog" aria-labelledby="new-order-heading">
        <h2 id="new-order-heading">{t("添加订单")}</h2>
        <form onSubmit={event => {
          event.preventDefault();
          if (reference.trim() && onAdd(reference.trim(), address.trim())) dialog.current?.close();
        }}>
          <label>{t("订单编号")}<input required maxLength={100} value={reference} onChange={event => setReference(event.target.value)} /></label>
          <label>{t("交货地址")}<input maxLength={2000} value={address} onChange={event => setAddress(event.target.value)} /></label>
          <div className="help-actions">
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>{t("取消")}</button>
            <button type="submit" className="primary" disabled={!reference.trim()}>{t("添加订单")}</button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
