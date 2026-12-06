import { randomId } from "../../domain/randomId";
import { useEffect, useRef, useState } from "react";
import { PackagePlus, X } from "lucide-react";
import type { Cargo, Plan } from "../../domain/types";
import { deliveryIndices } from "../../domain/deliveryStops";
import {
  Field,
  NumberField,
  OptionalMassField,
} from "../../components/Controls";
import { PackageCompositionEditor } from "./PackageCompositionEditor";
import { remainingPieces } from "../../domain/orderImport";
import { compositionFacts } from "../../domain/packageComposition";
import { TimberLayerEditor } from "./TimberLayerEditor";
import { timberLayerFacts } from "../../domain/timberLayers";
import { packageFromDraft } from "./usePackageDraft";
import type { usePackageDraft } from "./usePackageDraft";
import { useI18n } from "../../i18n/I18n";
interface Props {
  open: boolean;
  plan: Plan;
  model: ReturnType<typeof usePackageDraft>;
  onClose: () => void;
  onAdd: (c: Cargo) => boolean;
}
export function AddPackageForm({ open, plan, model, onClose, onAdd }: Props) {
  const { t } = useI18n(),
    dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const { draft: d, patch, changeKind } = model;
  const orderLine = plan.orderLines?.find((line) => line.id === d.orderLineId);
  const lot = plan.lots.some((l) => l.id === d.lot) ? d.lot : plan.lots[0].id;
  const stops = deliveryIndices(plan);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    else if (!open) dialog.current?.close();
  }, [open]);
  let profile: ReturnType<typeof timberLayerFacts> | null = null;
  try {
    if (d.layerCounts)
      profile = timberLayerFacts(
        d.layerCounts,
        d.unitW / 1000,
        d.unitH / 1000,
        d.length,
      );
  } catch {
    /* Form validation reports invalid profiles on submit. */
  }
  let composed: ReturnType<typeof compositionFacts> | undefined;
  try {
    if (d.composition) composed = compositionFacts(d.composition);
  } catch {
    /* Inline feedback appears in the editor. */
  }
  const perLayer = orderLine ? Math.min(d.perLayer, d.quantity) : d.perLayer;
  const width =
    profile?.width ?? (d.unitW / 1000) * (d.kind === "plywood" ? 1 : perLayer);
  const height = profile
    ? profile.height + d.bearer / 1000
    : d.perLayer > 0
      ? (d.unitH / 1000) * Math.ceil(d.quantity / perLayer) + d.bearer / 1000
      : 0;
  return (
    <dialog
      ref={dialog}
      className="add-package-dialog"
      aria-labelledby="add-package-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          try {
            const c = packageFromDraft(
              d,
              lot,
              `C-${randomId().slice(0, 8).toUpperCase()}`,
            );
            if (orderLine && c.quantity > remainingPieces(plan, orderLine))
              throw new Error(
                "Package quantity exceeds the remaining pieces on this order line.",
              );
            if (onAdd(c)) onClose();
            else
              setError(
                t(
                  "Package not added. Check the 100-package limit and package dimensions.",
                ),
              );
          } catch (err) {
            setError(t((err as Error).message));
          }
        }}
      >
        <header className="package-form-header">
          <div>
            <span className="eyebrow">CARGO WORKSPACE</span>
            <h2 id="add-package-title">{t("Add package")}</h2>
            <p>
              {t(
                "Start with the product. Confirm the overall pack size before adding.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label={t("Close add package")}
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </header>
        <div className="package-form-body">
          {!orderLine && (
            <div className="segmented">
              {(["timber", "plywood", "custom"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={d.kind === kind ? "active" : ""}
                  onClick={() => changeKind(kind)}
                >
                  {t(
                    kind === "timber"
                      ? "Timber"
                      : kind === "plywood"
                        ? "Boards"
                        : "Custom",
                  )}
                </button>
              ))}
            </div>
          )}
          <Field label={t("Product name")}>
            <input
              required
              maxLength={60}
              value={d.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </Field>
          <div className="field-grid">
            <Field label={t("Product code / SKU")}>
              <input
                maxLength={100}
                placeholder={t("Optional")}
                readOnly={!!orderLine}
                value={d.productCode}
                onChange={(e) => patch({ productCode: e.target.value })}
              />
            </Field>
            <Field label={t("Delivery / order")}>
              {orderLine ? (
                <input readOnly value={orderLine.order} />
              ) : (
                <select
                  value={lot}
                  onChange={(e) => patch({ lot: e.target.value })}
                >
                  {plan.lots.map(l => (
                    <option key={l.id} value={l.id}>
                      {stops.has(l.id) ? `${stops.get(l.id)! + 1}. ` : ""}
                      {l.customerName || l.name} ·{" "}
                      {l.orderRef || t("Order not entered")}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          {orderLine && (
            <p className="hint">
              {t("Source row")} {orderLine.source.row} ·{" "}
              {orderLine.source.sheet} · {remainingPieces(plan, orderLine)}{" "}
              {t("pieces available")}
            </p>
          )}
          <h3>{t("Product dimensions & packing")}</h3>
          <div className="field-grid">
            {!d.composition && (
              <>
                <NumberField
                  label={t("单件长度")}
                  disabled={!!orderLine}
                  value={d.length}
                  min={0.01}
                  max={20}
                  onChange={(length) => patch({ length })}
                />
                <NumberField
                  label={t(d.kind === "plywood" ? "单片宽度" : "单件宽度")}
                  disabled={!!orderLine}
                  value={d.unitW}
                  unit="mm"
                  min={1}
                  max={orderLine ? 30000 : 5000}
                  onChange={(unitW) => patch({ unitW })}
                />
                <NumberField
                  label={t("单件厚度")}
                  disabled={!!orderLine}
                  value={d.unitH}
                  unit="mm"
                  min={1}
                  max={orderLine ? 30000 : 4000}
                  onChange={(unitH) => patch({ unitH })}
                />
                <NumberField
                  label={t("数量")}
                  value={profile?.quantity ?? d.quantity}
                  disabled={d.layerCounts !== undefined}
                  unit={t(
                    d.kind === "plywood"
                      ? "片"
                      : d.kind === "timber"
                        ? "根"
                        : "件",
                  )}
                  min={1}
                  max={10000}
                  step={1}
                  onChange={(quantity) =>
                    patch({ quantity: Math.floor(quantity) })
                  }
                />
                <NumberField
                  label={t("每层数量")}
                  value={profile?.perLayer ?? perLayer}
                  disabled={d.layerCounts !== undefined}
                  unit={t(
                    d.kind === "plywood"
                      ? "片"
                      : d.kind === "timber"
                        ? "根"
                        : "件",
                  )}
                  min={1}
                  max={orderLine ? Math.min(1000, d.quantity) : 1000}
                  step={1}
                  onChange={(perLayer) =>
                    patch({ perLayer: Math.floor(perLayer) })
                  }
                />
              </>
            )}
            <NumberField
              label={t("垫木高度")}
              value={d.bearer}
              unit="mm"
              min={0}
              max={500}
              onChange={(bearer) => patch({ bearer })}
            />
          </div>
          {!orderLine && (
            <PackageCompositionEditor
              composition={d.composition}
              seed={{
                name: d.name,
                quantity: d.quantity,
                length: d.length,
                width: d.unitW / 1000,
                height: d.unitH / 1000,
              }}
              perLayer={d.perLayer}
              counts={d.layerCounts}
              bearerHeight={d.bearer / 1000}
              onChange={(composition) =>
                patch({
                  composition,
                  ...(composition ? { layerCounts: undefined } : {}),
                })
              }
            />
          )}
          {!d.composition && d.kind === "timber" && (
            <TimberLayerEditor
              counts={d.layerCounts}
              quantity={d.quantity}
              perLayer={d.perLayer}
              unitWidth={d.unitW / 1000}
              unitHeight={d.unitH / 1000}
              length={d.length}
              onChange={(layerCounts) => {
                try {
                  const f = layerCounts
                    ? timberLayerFacts(
                        layerCounts,
                        d.unitW / 1000,
                        d.unitH / 1000,
                        d.length,
                      )
                    : null;
                  patch({
                    layerCounts,

                    ...(f
                      ? { quantity: f.quantity, perLayer: f.perLayer }
                      : {}),
                  });
                } catch {
                  patch({ layerCounts });
                }
              }}
              onUnitChange={(w, h) =>
                patch({ unitW: w * 1000, unitH: h * 1000 })
              }
            />
          )}
          <OptionalMassField
            label={t("Measured pack weight · including bearers")}
            value={d.weightKg}
            placeholder={t("Leave empty if not measured")}
            onChange={(weightKg) => patch({ weightKg })}
          />
          <p className="hint">
            {t(
              "Unknown weight stays unknown. Density estimates exclude bearers and restraints.",
            )}
          </p>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
        </div>
        <footer className="package-form-footer">
          <div>
            <span>{t("Overall pack size · includes bearers")}</span>
            <strong>
              {d.composition && !composed
                ? "—"
                : [
                    composed?.size.length ?? d.length,
                    composed?.size.width ?? width,
                    composed ? composed.size.height + d.bearer / 1000 : height,
                  ]
                    .map((n) => Number(n.toFixed(4)))
                    .join(" × ") + " m"}
            </strong>
          </div>
          <button className="primary" type="submit">
            <PackagePlus size={18} />
            {t("Add to staging yard")}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
