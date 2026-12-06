import { useI18n } from "../../i18n/I18n";
import {
  AlertTriangle,
  ArrowUpRight,
  CircleCheck,
  CircleHelp,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import type { Plan, Warning } from "../../domain/types";
import { dimensions, weightSummary } from "../../domain/geometry";
import { LoadBalanceSummary } from "./LoadBalanceSummary";
export default function ChecksPanel({
  plan,
  warnings,
  onSelect,
  onChange,
  onBalanceTargetChange,
}: {
  plan: Plan;
  warnings: Warning[];
  onSelect: (id: string, trigger: HTMLElement) => void;
  onChange: (plan: Plan) => void;
  onBalanceTargetChange: (value: number) => void;
}) {
  const { t } = useI18n();

  const errors = warnings.filter((w) => w.level === "error"),
    c = plan.cargo.filter((c) => c.status === "loaded"),
    mass = weightSummary(c);
  const height = Math.max(
    plan.vehicle.cabHeight,
    ...c.map((c) => plan.vehicle.deckHeight + c.y + dimensions(c).height),
  );
  return (
    <>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">LOAD REVIEW</span>
          <h2>{t("装载检查")}</h2>
        </div>
        <ShieldCheck size={22} />
      </div>
      <div className={`review-banner ${errors.length ? "error" : ""}`}>
        <AlertTriangle size={22} />
        <div>
          <strong>
            {errors.length
              ? t(`${errors.length} 项位置冲突`)
              : t("布局可视化 · 仍需复核")}
          </strong>
          <span>{t("本原型不提供安全认证或发车批准")}</span>
        </div>
      </div>
      <div className="review-metrics">
        <div>
          <span>{t("当前离地总高")}</span>
          <strong>
            {height.toFixed(2)} <small>m</small>
          </strong>
        </div>
        <div>
          <span>{mass.complete ? t("已录入整包总重") : t("参考估算总重")}</span>
          <strong>
            {(mass.kg / 1000).toFixed(2)} <small>t</small>
          </strong>
        </div>
      </div>
      <LoadBalanceSummary plan={plan} />
      <details className="sources">
        <summary>{t("Loading rules")}</summary>
        <label>
          {t("Deck-only SKUs (comma separated)")}
          <input key={plan.deckOnlySkus ?? ""} defaultValue={plan.deckOnlySkus ?? ""}
            maxLength={500} onBlur={event => {
              const deckOnlySkus = event.currentTarget.value.trim();
              if (deckOnlySkus !== (plan.deckOnlySkus ?? "")) onChange({ ...plan, deckOnlySkus });
            }} />
        </label>
        <LoadBalanceSummary plan={plan} onTargetChange={onBalanceTargetChange} />
      </details>
      {!errors.length && (
        <div className="check-item pass">
          <CircleCheck size={17} />
          <div>
            <strong>{t("几何边界与体积碰撞")}</strong>
            <p>{t("当前已装货物未检测到越界或体积穿插。")}</p>
          </div>
        </div>
      )}
      {warnings.map((w: Warning, i) => {
        const pack = plan.cargo.find(item => item.id === w.cargoId);
        const showNote = w.code === "deck-only" || w.code === "stack-capacity-unknown";
        return <div key={`${w.code}-${i}`}>
        <button
          className={`check-item ${w.level}`}
          onClick={event => w.cargoId && onSelect(w.cargoId, event.currentTarget)}
          disabled={!w.cargoId}
        >
          {w.level === "info" ? (
            <CircleHelp size={17} />
          ) : (
            <AlertTriangle size={17} />
          )}
          <div>
            <strong>{t(w.title)}</strong>
            <p>{t(w.detail)}</p>
          </div>
          {w.cargoId && <ArrowUpRight size={14} />}
        </button>
        {showNote && pack && <details className="sources">
          <summary>{t("Package correction note")}</summary>
          <textarea aria-label={t("Package correction note")}
            key={pack.note} defaultValue={pack.note} maxLength={2000}
            onBlur={event => {
              const note = event.currentTarget.value;
              if (note !== pack.note) onChange({
                ...plan, cargo: plan.cargo.map(item => item.id === pack.id ? { ...item, note } : item),
              });
            }} />
        </details>}
        </div>;
      })}
      <details className="sources">
        <summary>
          {t("参考数据与验证范围")}
          <ExternalLink size={12} />
        </summary>
        <p>
          {t(
            "车板 6.5 × 2.5 m 是参考车型，非你的车辆实测值。100×50 包装使用自定义外尺寸；250×50 示例参考刨光 240×45 mm、48 根、4×12 排列。",
          )}
        </p>
        <a
          href="https://www.pukepine.co.nz/wp-content/uploads/2023/09/Packet-Table_compressed.pdf"
          target="_blank"
          rel="noreferrer"
        >
          {t("Pukepine 包装规格 ↗")}
        </a>
        <a
          href="https://chhply.co.nz/assets/CHHPlyEPDCurrent.pdf"
          target="_blank"
          rel="noreferrer"
        >
          {t("CHH plywood 密度参考 ↗")}
        </a>
        <a
          href="https://www.nzta.govt.nz/vehicles/choosing-the-right-vehicle/choosing-and-operating-a-heavy-vehicle/safe-loading"
          target="_blank"
          rel="noreferrer"
        >
          {t("NZTA 安全装载说明 ↗")}
        </a>
        <p>
          {t(
            "投影支撑检查只用于发现空缺，不等于材料承压或垫木强度计算；未建模绑扎力、动态侧倾、各轴反力或吊机稳定性。",
          )}
        </p>
      </details>
    </>
  );
}
