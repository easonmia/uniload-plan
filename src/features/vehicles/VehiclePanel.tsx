import { useI18n } from "../../i18n/I18n";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ImagePlus, Info } from "lucide-react";
import type { Vehicle } from "../../domain/types";
import {
  Field,
  NumberField,
  OptionalMassField,
  TruckThumb,
} from "../../components/Controls";
export default function VehiclePanel({
  vehicle,
  onChange,
  onError,
}: {
  vehicle: Vehicle;
  onChange: (v: Vehicle) => void;
  onError: (s: string) => void;
}) {
  const { t } = useI18n();

  const [v, setV] = useState(vehicle),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => setV(vehicle), [vehicle]);
  const patch = (p: Partial<Vehicle>) => setV((c) => ({ ...c, ...p }));
  const presets = [
    {
      name: t("随车吊 · 标准车板"),
      length: 6.5,
      crane: true,
      sub: t("6.5 m · 吊臂后置于驾驶室"),
    },
    {
      name: t("平板车 · 标准车板"),
      length: 6.5,
      crane: false,
      sub: t("6.5 m · 无吊臂"),
    },
    {
      name: t("随车吊 · 加长车板"),
      length: 8,
      crane: true,
      sub: t("8.0 m · 参考尺寸"),
    },
  ];
  return (
    <>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">VEHICLE LIBRARY</span>
          <h2>{t("选择运输车辆")}</h2>
        </div>
        <span className="count-tag">03</span>
      </div>
      <div className="vehicle-list">
        {presets.map((p, i) => (
          <button
            key={p.name}
            className={`vehicle-card ${vehicle.crane === p.crane && vehicle.length === p.length ? "selected" : ""}`}
            onClick={() => onChange({ ...v, name: p.name, length: p.length, crane: p.crane })}
          >
            <TruckThumb crane={p.crane} long={i === 2} color={v.color} />
            <div>
              <strong>{p.name}</strong>
              <span>{p.sub}</span>
            </div>
            {vehicle.crane === p.crane && vehicle.length === p.length ? (
              <span className="tick">
                <Check size={12} />
              </span>
            ) : (
              <ChevronDown size={14} />
            )}
          </button>
        ))}
      </div>
      <div className="section-heading">
        <h3>{t("车辆参数")}</h3>
        <span>{t("可自定义")}</span>
      </div>
      <div className="field-grid">
        <NumberField
          label={t("车板长度")}
          value={v.length}
          min={1}
          max={15}
          onChange={(length) => patch({ length })}
        />
        <NumberField
          label={t("车板宽度")}
          value={v.width}
          min={0.5}
          max={5}
          onChange={(width) => patch({ width })}
        />
        <NumberField
          label={t("车板离地")}
          value={v.deckHeight}
          min={0.2}
          max={3}
          onChange={(deckHeight) => patch({ deckHeight })}
        />
        <NumberField
          label={t("车头参考高")}
          value={v.cabHeight}
          min={1}
          max={5}
          onChange={(cabHeight) => patch({ cabHeight })}
        />
        <NumberField
          label={t("离地总高上限")}
          value={v.maxHeight}
          min={1}
          max={6}
          onChange={(maxHeight) => patch({ maxHeight })}
        />
        <OptionalMassField
          label={t("额定载货量")}
          value={v.payloadKg}
          onChange={(payloadKg) => patch({ payloadKg })}
        />
      </div>
      <div className="section-heading">
        <h3>{t("品牌与标识")}</h3>
        <span>{t("多品牌通用")}</span>
      </div>
      <Field label={t("车身文字")}>
        <input
          value={v.brand}
          maxLength={30}
          onChange={(e) => patch({ brand: e.target.value })}
        />
      </Field>
      <Field label={t("车牌 / 车辆编号")}>
        <input
          value={v.plate}
          maxLength={20}
          onChange={(e) => patch({ plate: e.target.value })}
        />
      </Field>
      <div className="color-row">
        {["#235f62", "#244f82", "#266141", "#b14c42", "#45515a"].map(
          (color) => (
            <button
              key={color}
              aria-label={t(`车身颜色 ${color}`)}
              className={v.color === color ? "active" : ""}
              style={{ background: color }}
              onClick={() => patch({ color })}
            >
              {v.color === color && <Check size={14} />}
            </button>
          ),
        )}
        <label className="color-custom" title={t("自定义车身颜色")}>
          <input
            type="color"
            aria-label={t("自定义车身颜色")}
            value={v.color}
            onChange={(e) => patch({ color: e.target.value })}
          />
        </label>
      </div>
      <input
        ref={file}
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          if (
            !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
            f.size > 600000
          ) {
            onError(t("请使用小于 600 KB 的 PNG、JPG 或 WebP"));
            return;
          }
          const reader = new FileReader();
          reader.onload = () => patch({ logo: String(reader.result) });
          reader.readAsDataURL(f);
          e.target.value = "";
        }}
      />
      <button className="upload-btn" onClick={() => file.current?.click()}>
        <ImagePlus size={16} />
        {v.logo ? t("更换车身 Logo") : t("上传自己的 Logo")}
        <span>PNG / JPG</span>
      </button>
      {v.logo && (
        <div className="logo-preview">
          <img src={v.logo} alt={t("自定义车身标识")} />
          <button onClick={() => patch({ logo: "" })}>{t("移除")}</button>
        </div>
      )}
      <button className="primary full" onClick={() => onChange(v)}>
        {t("应用车辆设置")}
      </button>
      <p className="hint">
        <Info size={13} />
        {t("车型为参考几何模型，尺寸可改；切换后请重新检查已装货物。")}
      </p>
    </>
  );
}
