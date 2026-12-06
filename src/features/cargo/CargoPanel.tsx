import type { WarehousePackingHold } from "../../domain/orderImport";
import { useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import {
  Eye,
  FileInput,
  PackagePlus,
  Search,
  Box,
  Printer,
} from "lucide-react";
import type { Cargo, Plan } from "../../domain/types";
import { buildPackageSummary } from "../../domain/packageSummary";
import { colorForLot } from "../../domain/delivery";
import { deliveryIndices } from "../../domain/deliveryStops";
import { useI18n } from "../../i18n/I18n";
import { CargoCard } from "./CargoCard";
import { AddPackageForm } from "./AddPackageForm";
import { OrderImportDialog } from "../importExport/OrderImportDialog";
import { orderIssues, remainingPieces } from "../../domain/orderImport";
import type { OrderLine } from "../../domain/orderImport";
import { createPackageDraft, usePackageDraft } from "./usePackageDraft";
import { filterPackages } from "./filterPackages";
import { ProjectOrders } from "../projects/OrderTable";
import type { ProjectOrder } from "../projects/projectOrders";
interface Props {
  plan: Plan;
  orders: ProjectOrder[];
  selectedOrder: ProjectOrder | undefined;
  onOrderSelect: (key: string) => void;
  onAddOrder: (reference: string, address: string) => boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onDetails: (id: string) => void;
  onSmart: (id: string) => void;
  onAdd: (c: Cargo) => boolean;
  onToggle: (id: string) => void;
  onShowAll: () => void;
  onDragStart: (e: PointerEvent, id: string) => void;
  onImport: () => void;
  onConfirmOrderLines: (
    lines: OrderLine[],
    mode?: "workbook" | "details",
  ) => void;
  onApplyPacking: (packs: Cargo[], holds: WarehousePackingHold[]) => void;
  onFocusScene: () => void;
  onLocate: (id: string, trigger: HTMLElement) => void;
  onPrintLabels: (ids: string[]) => void;
}
export default function CargoPanel({
  plan,
  orders,
  selectedOrder,
  onOrderSelect,
  onAddOrder,
  selected,
  onSelect,
  onDetails,
  onSmart,
  onAdd,
  onToggle,
  onShowAll,
  onDragStart,
  onImport,
  onConfirmOrderLines,
  onApplyPacking,
  onFocusScene,
  onLocate,
  onPrintLabels,
}: Props) {
  const { t } = useI18n(),
    model = usePackageDraft();
  const [importing, setImporting] = useState<"preview" | "review" | null>(null);
  const [adding, setAdding] = useState(false),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState<Cargo["status"] | "all">("all");
  const stops = deliveryIndices(plan);
  const pending = (plan.orderLines ?? []).filter(line => orderIssues(line).length || line.warehouseHold !== undefined).length;
  const visible = filterPackages(
    plan,
    query,
    selectedOrder?.lotId ?? "",
    status,
  ).filter(() => !selectedOrder || selectedOrder.lotId !== null);
  return (
    <section className="cargo-workspace" aria-label={t("Cargo workspace")}>
      <header className="cargo-workspace-header">
        <div>
          <h2>{t("Cargo & packages")}</h2>
          <button className="cargo-mobile-scene" onClick={onFocusScene}>
            <Box size={16} />
            {t("Show truck")}
          </button>
          <p>
            {plan.cargo.length} {t("packs")} · {plan.lots.length}{" "}
            {t("delivery records")}
          </p>
        </div>
        <div className="cargo-primary-actions">
          <button
            className="primary"
            onClick={() => {
              if (model.draft.orderLineId)
                model.replaceDraft(createPackageDraft());
              if (selectedOrder?.lotId) model.patch({ lot: selectedOrder.lotId });
              setAdding(true);
            }}
          >
            <PackagePlus size={19} />
            {t("Add package")}
          </button>
          <button
            className="secondary"
            onClick={() => setImporting("preview")}
            title={t("Excel order import")}
          >
            <FileInput size={18} />
            {t("Import orders")}
          </button>
        </div>
        {pending > 0 && <button type="button" className="secondary" onClick={() => setImporting("review")}>
          <FileInput size={16} />{t("Review pending order lines")} ({pending})
        </button>}
        <label className="cargo-search">
          <Search size={18} />
          <input
            aria-label={t("Search packages")}
            placeholder={t("Search product, order or customer")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="cargo-filters">
          <select
            aria-label={t("Filter orders")}
            value={selectedOrder?.key ?? ""}
            onChange={(e) => onOrderSelect(e.target.value)}
          >
            <option value="">{t("All orders")}</option>
            {orders.map((order) => (
              <option key={order.key} value={order.key}>
                {order.reference || t(order.name)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Filter load status")}
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
          >
            <option value="all">{t("All statuses")}</option>
            <option value="loaded">{t("Loaded")}</option>
            <option value="staged">{t("Staged")}</option>
            <option value="unloaded">{t("Unloaded")}</option>
          </select>
        </div>
        <button
          className="text-button cargo-print-labels"
          disabled={!visible.length}
          onClick={() => onPrintLabels(visible.map((pack) => pack.id))}
        >
          <Printer size={15} />
          {t("Preview package labels")} ({visible.length})
        </button>
        {plan.cargo.some((c) => c.hidden) && (
          <button className="show-all-btn" onClick={onShowAll}>
            <Eye size={15} />
            {t("Show hidden packages")} (
            {plan.cargo.filter((c) => c.hidden).length})
          </button>
        )}
      </header>
      <div className="cargo-workspace-list">
        <ProjectOrders orders={orders} selected={selectedOrder?.key ?? ""} onSelect={onOrderSelect} onAdd={onAddOrder} />
        {plan.lots.map(lot => {
          const cargo = visible.filter((c) => c.lot === lot.id);
          if (!cargo.length) return null;
          const stopNumber = (stops.get(lot.id) ?? -1) + 1;
          return (
            <section
              className="cargo-order-group"
              key={lot.id}
              style={{ "--lot-color": colorForLot(lot.id) } as CSSProperties}
            >
              <header>
                <span className="lot-square dynamic-lot">
                  {String(stopNumber).padStart(2, "0")}
                </span>
                <div>
                  <strong>{lot.customerName || lot.name}</strong>
                  <span>
                    {lot.orderRef || t("Order not entered")} · {t("Stop")}{" "}
                    {stopNumber}
                  </span>
                </div>
                <small>{cargo.length}</small>
              </header>
              {cargo.map((c) => (
                <CargoCard
                  key={c.id}
                  cargo={c}
                  summary={buildPackageSummary(plan, c.id)!}
                  selected={selected === c.id}
                  onSelect={() => onSelect(c.id)}
                  onDetails={() => onDetails(c.id)}
                  onLocate={trigger => onLocate(c.id, trigger)}
                  onSmart={() => onSmart(c.id)}
                  onToggle={() => onToggle(c.id)}
                  onDragStart={onDragStart}
                />
              ))}
            </section>
          );
        })}
        {!visible.length && (
          <div className="cargo-empty">
            <Search size={26} />
            <strong>{t("No packages match")}</strong>
            <p>{t("Try another search or clear the filters.")}</p>
            <button
              className="secondary"
              onClick={() => {
                setQuery("");
                onOrderSelect("");
                setStatus("all");
              }}
            >
              {t("Clear filters")}
            </button>
          </div>
        )}
      </div>
      <footer className="cargo-workspace-footer">
        {t("Drag a pack to the truck or staging yard")}
      </footer>
      <OrderImportDialog
        plan={plan}
        open={importing !== null}
        reviewOnOpen={importing === "review"}
        onClose={() => setImporting(null)}
        onConfirm={onConfirmOrderLines}
        onApplyPacking={(packs, holds) => {
          onApplyPacking(packs, holds);
          setQuery("");
          onOrderSelect("");
          setStatus("all");
        }}
        onRestore={() => {
          setImporting(null);
          onImport();
        }}
        onDraft={(line) => {
          if (
            line.length === null ||
            line.width === null ||
            line.height === null
          )
            return;
          const quantity = Math.min(10000, remainingPieces(plan, line));
          if (quantity <= 0) return;
          model.replaceDraft({
            ...createPackageDraft(),
            kind: "custom",
            name: line.name.slice(0, 60),
            productCode: line.sku,
            orderLineId: line.id,
            quantity,
            length: line.length,
            unitW: line.width * 1000,
            unitH: line.height * 1000,
            perLayer: Math.max(
              1,
              Math.min(1000, quantity, Math.floor(1.199 / line.width)),
            ),
          });
          setImporting(null);
          setAdding(true);
        }}
      />
      <AddPackageForm
        open={adding}
        plan={plan}
        model={model}
        onClose={() => setAdding(false)}
        onAdd={(c) => {
          const added = onAdd(c);
          if (added) {
            setQuery("");
            onOrderSelect("");
            setStatus("all");
          }
          return added;
        }}
      />
    </section>
  );
}
