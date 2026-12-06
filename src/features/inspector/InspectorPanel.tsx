import { packageOrderLineIds } from "../../domain/orderImport";
import { useI18n } from "../../i18n/I18n";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CornerDownLeft,
  Eye,
  EyeOff,
  Layers,
  Move,
  Package,
  RotateCw,
  StickyNote,
  Trash2,
  Truck,
  Unplug,
} from "lucide-react";
import { PackageCompositionEditor } from "../cargo/PackageCompositionEditor";
import { validatePackageComposition } from "../../domain/packageComposition";
import { TimberLayerEditor } from "../cargo/TimberLayerEditor";
import { validateTimberProfile } from "../../domain/timberLayers";
import { patchCargoDraft } from "../../domain/cargoEdit";
import type { CargoEditOptions } from "../../domain/cargoEdit";
import { PackageSummary } from "./PackageSummary";
import { colorForLot } from "../../domain/delivery";
import { deliveryIndices } from "../../domain/deliveryStops";
import type { Cargo, Plan } from "../../domain/types";
import { round } from "../../domain/geometry";
import {
  Field,
  NumberField,
  OptionalMassField,
} from "../../components/Controls";
interface Props {
  onSmart: () => void;
  plan: Plan;
  onToggle: () => void;
  cargo: Cargo | null;
  onApply: (c: Cargo, options?: CargoEditOptions) => boolean;
  onNudge: (dx: number, dz: number) => void;
  onLoad: () => void;
  onUnload: () => void;
  onStage: () => void;
  onDelete: () => void;
  onSettle: () => void;
}
export default function Inspector({
  onSmart,
  plan,
  onToggle,
  cargo,
  onApply,
  onNudge,
  onLoad,
  onUnload,
  onStage,
  onDelete,
  onSettle,
}: Props) {
  const { t } = useI18n();
  const stops = deliveryIndices(plan);

  const [draft, setDraft] = useState(cargo),
    [step, setStep] = useState(0.05),
    [weightReconfirmed, setWeightReconfirmed] = useState(false),
    [editError, setEditError] = useState("");
  useEffect(() => {
    setDraft(cargo);
    setWeightReconfirmed(false);
    setEditError("");
  }, [cargo]);
  if (!cargo || !draft)
    return (
      <div className="empty-inspector">
        <Package size={34} />
        <h3>{t("选择一包货物")}</h3>
        <p>
          {t("点击车上的包装或左侧货物清单，查看尺寸、调整位置和填写备注。")}
        </p>
      </div>
    );
  const orderLinked = packageOrderLineIds(draft).length > 0;
  const c = draft,
    patch = (p: Partial<Cargo>) => setDraft((o) => (o ? { ...o, ...p } : o));
  const physicalPatch = (p: Partial<Cargo>) => {
    const next = patchCargoDraft(c, p);
    if (next === c) return;
    setDraft(next);
    setWeightReconfirmed(false);
    setEditError("");
  };
  const changed = JSON.stringify(c) !== JSON.stringify(cargo);
  const applyDraft = () => {
    try {
      validateTimberProfile(c);
      validatePackageComposition(c);
      setEditError(
        onApply(c, { weightReconfirmed })
          ? ""
          : "Package changes could not be applied. Check dimensions and upper cargo.",
      );
    } catch (e) {
      setEditError((e as Error).message);
    }
  };
  return (
    <>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">PACKAGE INSPECTOR</span>
          <h2>{t("包装详情")}</h2>
        </div>
        <span
          className="lot-badge dynamic-lot"
          style={{ "--lot-color": colorForLot(c.lot) } as React.CSSProperties}
        >
          {plan.lots.find((l) => l.id === c.lot)?.name}
        </span>
      </div>
      <div
        className={`package-hero ${c.lot}`}
        style={{ "--lot-color": colorForLot(c.lot) } as React.CSSProperties}
      >
        <div
          className={`bundle-illustration ${c.kind === "plywood" ? "ply" : ""}`}
        >
          <i />
          <i />
          <i />
          <i />
          <i />
          <b />
          <b />
        </div>
        <span>{c.id}</span>
      </div>
      <div className="selected-name">
        <strong>{c.name}</strong>
        <span>
          {c.status === "loaded"
            ? t("已装车")
            : c.status === "staged"
              ? t("等待装车")
              : t("模拟已卸货")}{" "}
          · {c.quantity} {c.kind === "plywood" ? t("片") : t("件")}
        </span>
      </div>
      <PackageSummary plan={plan} cargo={c} />
      <div className="visibility-row">
        <button className="secondary" onClick={onToggle}>
          {c.hidden ? <EyeOff size={14} /> : <Eye size={14} />}{" "}
          {c.hidden ? t("显示此货物") : t("隐藏此货物")}
        </button>
        <span>{t("隐藏不改变占位")}</span>
      </div>
      <Field label={t("Product name")}>
        <input
          value={c.name}
          maxLength={60}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Field>
      <div className="field-grid">
        <Field label={t("Product type")}>
          <select
            disabled={orderLinked}
            value={c.kind}
            onChange={(e) =>
              physicalPatch({
                kind: e.target.value as Cargo["kind"],
                layerCounts: undefined,
              })
            }
          >
            <option value="timber">{t("Timber")}</option>
            <option value="plywood">{t("Boards")}</option>
            <option value="custom">{t("Custom")}</option>
          </select>
        </Field>
        <NumberField
          label={t("数量")}
          value={c.quantity}
          unit={t(
            c.kind === "plywood" ? "片" : c.kind === "timber" ? "根" : "件",
          )}
          min={1}
          max={100000}
          step={1}
          disabled={
            orderLinked || c.layerCounts !== undefined || !!c.composition
          }
          onChange={(n) => physicalPatch({ quantity: Math.floor(n) })}
        />
      </div>
      {orderLinked && (
        <p className="hint">
          {t(
            "The source item and allocation are linked to an imported order line.",
          )}
        </p>
      )}
      <Field label={t("Product code / SKU")}>
        <input
          readOnly={orderLinked}
          value={c.productCode ?? (plan.orderLines ?? []).filter(line => packageOrderLineIds(c).includes(line.id)).map(line => line.sku).join(" / ")}
          maxLength={100}
          onChange={(e) => patch({ productCode: e.target.value })}
        />
      </Field>
      <Field label={t("所属配送单")}>
        <select
          aria-label={t("所属配送单")}
          disabled={orderLinked}
          value={c.lot}
          onChange={(e) => patch({ lot: e.target.value })}
        >
          {plan.lots.map(l => (
            <option key={l.id} value={l.id}>
              {stops.has(l.id) ? `${stops.get(l.id)! + 1}. ` : ""}{l.name}
              {l.orderRef ? ` · ${l.orderRef}` : ""}
            </option>
          ))}
        </select>
      </Field>
      <div className="section-heading">
        <h3>
          <Move size={14} />
          {t("精确位置")}
        </h3>
        <span>{t("距左 / 前 / 底面")}</span>
      </div>
      <div className="position-fields">
        <NumberField
          label={t("左侧 X")}
          value={c.x * 1000}
          unit="mm"
          max={15000}
          step={10}
          onChange={(n) => patch({ x: round(n / 1000) })}
        />
        <NumberField
          label={t("前端 Z")}
          value={c.z * 1000}
          unit="mm"
          max={15000}
          step={10}
          onChange={(n) => patch({ z: round(n / 1000) })}
        />
        <NumberField
          label={t("底部 Y")}
          value={c.y * 1000}
          unit="mm"
          max={5000}
          step={10}
          onChange={(n) => patch({ y: round(n / 1000) })}
        />
      </div>
      <div className="placement-actions">
        <button
          className="secondary"
          onClick={() => onApply({ ...cargo, rotated: !cargo.rotated })}
        >
          <RotateCw size={14} />
          {t("旋转 90°")}
        </button>
        <button className="secondary" onClick={onSettle}>
          <CornerDownLeft size={14} />
          {t("落到支撑面")}
        </button>
      </div>
      {c.status === "loaded" && (
        <div className="nudge-control">
          <div>
            <span>{t("微调位置")}</span>
            <select
              aria-label={t("移动步长")}
              value={step}
              onChange={(e) => setStep(Number(e.target.value))}
            >
              <option value={0.01}>{t("10 mm / 次")}</option>
              <option value={0.05}>{t("50 mm / 次")}</option>
              <option value={0.1}>{t("100 mm / 次")}</option>
            </select>
          </div>
          <div className="nudge-buttons">
            <button
              aria-label={t("向车头移动")}
              onClick={() => onNudge(0, -step)}
            >
              <ArrowUp size={16} />
            </button>
            <button
              aria-label={t("向左移动")}
              onClick={() => onNudge(-step, 0)}
            >
              <ArrowLeft size={16} />
            </button>
            <span>{t("车尾视角")}</span>
            <button aria-label={t("向右移动")} onClick={() => onNudge(step, 0)}>
              <ArrowRight size={16} />
            </button>
            <button
              aria-label={t("向车尾移动")}
              onClick={() => onNudge(0, step)}
            >
              <ArrowDown size={16} />
            </button>
          </div>
        </div>
      )}
      <details className="editor-details" open>
        <summary>
          <Layers size={14} />
          {t("包装与垫木参数")}
          <span>{t("编辑")}</span>
        </summary>
        <div className="details-body">
          <div className="field-grid">
            <NumberField
              label={t("包装长度")}
              disabled={orderLinked || !!c.composition}
              value={c.length}
              min={0.01}
              max={20}
              onChange={(n) => physicalPatch({ length: n })}
            />
            <NumberField
              label={t("包装净宽")}
              disabled={c.layerCounts !== undefined || !!c.composition}
              value={c.width * 1000}
              unit="mm"
              min={1}
              max={5000}
              step={1}
              onChange={(n) => physicalPatch({ width: round(n / 1000) })}
            />
            <NumberField
              label={t("包装净高")}
              disabled={c.layerCounts !== undefined || !!c.composition}
              value={c.height * 1000}
              unit="mm"
              min={1}
              max={4000}
              step={1}
              onChange={(n) => physicalPatch({ height: round(n / 1000) })}
            />
            <NumberField
              label={t("垫木高度")}
              value={c.bearerHeight * 1000}
              unit="mm"
              max={500}
              step={1}
              onChange={(n) => physicalPatch({ bearerHeight: round(n / 1000) })}
            />
            <NumberField
              label={t("垫木数量")}
              value={c.bearerCount}
              unit={t("根")}
              max={12}
              step={1}
              onChange={(n) => physicalPatch({ bearerCount: Math.floor(n) })}
            />
            <NumberField
              label={t("垫木截面宽")}
              value={c.bearerWidth * 1000}
              unit="mm"
              min={1}
              max={500}
              step={1}
              onChange={(n) => physicalPatch({ bearerWidth: round(n / 1000) })}
            />
          </div>
          {!orderLinked && !c.layerCounts && !c.composition && (
            <div className="field-grid">
              <NumberField
                label={t("每层数量")}
                value={c.perLayer}
                unit={t("件")}
                min={1}
                max={100000}
                step={1}
                onChange={(n) => physicalPatch({ perLayer: Math.floor(n) })}
              />
              <NumberField
                label={t("Piece width")}
                value={c.unitWidth * 1000}
                unit="mm"
                min={1}
                max={5000}
                onChange={(n) => physicalPatch({ unitWidth: n / 1000 })}
              />
              <NumberField
                label={t("Piece thickness")}
                value={c.unitHeight * 1000}
                unit="mm"
                min={1}
                max={4000}
                onChange={(n) => physicalPatch({ unitHeight: n / 1000 })}
              />
            </div>
          )}
          {!orderLinked && (
            <PackageCompositionEditor
              composition={c.composition}
              seed={{
                name: c.name,
                quantity: c.quantity,
                length: c.length,
                width: c.unitWidth,
                height: c.unitHeight,
              }}
              perLayer={c.perLayer}
              counts={c.layerCounts}
              bearerHeight={c.bearerHeight}
              existingSize={{
                length: c.length,
                width: c.width,
                height: c.height,
              }}
              onChange={(composition) =>
                physicalPatch({
                  composition,
                  ...(composition ? { layerCounts: undefined } : {}),
                })
              }
            />
          )}
          {!c.composition && c.kind === "timber" && (
            <TimberLayerEditor
              counts={c.layerCounts}
              quantity={c.quantity}
              perLayer={c.perLayer}
              unitWidth={c.unitWidth}
              unitHeight={c.unitHeight}
              length={c.length}
              onChange={(layerCounts) => physicalPatch({ layerCounts })}
              onUnitChange={(unitWidth, unitHeight) =>
                physicalPatch({ unitWidth, unitHeight })
              }
            />
          )}
          <p className="hint">
            {t(
              c.composition
                ? "Change the contents or measured dimensions to resize this package."
                : c.layerCounts
                  ? "Layer counts determine net width, height and quantity. Measured mass must be reconfirmed after physical changes."
                  : "Overall dimensions are edited independently. Physical changes clear old mass; enter a new measured mass if available.",
            )}
          </p>
          <OptionalMassField
            label={t("实测整包重量 · 含垫木")}
            value={c.weightKg}
            placeholder={
              c.estimatedKg
                ? t(`参考 ${Math.round(c.estimatedKg)} kg，待实测`)
                : t("待确认")
            }
            onChange={(weightKg) => {
              patch({ weightKg });
              setWeightReconfirmed(true);
            }}
          />
        </div>
      </details>
      <div className="section-heading">
        <h3>
          <StickyNote size={14} />
          {t("货物 Note")}
        </h3>
        <span>{t("随方案保存")}</span>
      </div>
      <textarea
        aria-label={t("货物备注")}
        placeholder={t("例如：从左侧吊卸，禁止压货…")}
        value={c.note}
        maxLength={1500}
        onChange={(e) => patch({ note: e.target.value })}
      />
      {editError && (
        <p role="alert" className="form-error">
          {t(editError)}
        </p>
      )}
      <button className="primary full" onClick={applyDraft} disabled={!changed}>
        <Check size={15} />
        {changed ? t("应用修改") : t("修改已应用")}
      </button>
      <div className="cargo-actions">
        <button className="smart-handle-button full" onClick={onSmart}>
          <Truck size={15} />
          {t("智能装卸")}
        </button>
        {c.status === "staged" ? (
          <>
            <button
              className="secondary full"
              onClick={() =>
                onApply({ ...draft, status: "loaded" }, { weightReconfirmed })
              }
            >
              <Truck size={15} />
              {t("按填写位置装车")}
            </button>
            <button className="secondary full" onClick={onLoad}>
              {t("自动寻找装车位置")}
            </button>
          </>
        ) : c.status === "loaded" ? (
          <>
            <button className="secondary full" onClick={onUnload}>
              <Package size={15} />
              {t("模拟卸下这一包")}
            </button>
            <button className="text-button" onClick={onStage}>
              <Unplug size={13} />
              {t("放到画面待装区")}
            </button>
          </>
        ) : (
          <button className="secondary full" onClick={onLoad}>
            {t("重新装车")}
          </button>
        )}
        <button className="text-button danger" onClick={onDelete}>
          <Trash2 size={13} />
          {t("删除包装")}
        </button>
      </div>
      <p className="hint">
        {t(
          "位置以站在车尾、面向车头为准。尺寸冲突会阻止应用；上层支撑与承压仍需实际核验。",
        )}
      </p>
    </>
  );
}
