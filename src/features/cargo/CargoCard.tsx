import type { PointerEvent } from "react";
import { Eye, EyeOff, GripVertical, ChevronRight, LocateFixed } from "lucide-react";
import type { Cargo } from "../../domain/types";
import type { PackageSummary } from "../../domain/packageSummary";
import {
  formatPackageSize,
  formatPackageWeight,
} from "../../domain/packageSummary";
import { useI18n } from "../../i18n/I18n";
import styles from "./CargoCard.module.css";
interface Props {
  cargo: Cargo;
  summary: PackageSummary;
  selected: boolean;
  onSelect: () => void;
  onDetails: () => void;
  onLocate: (trigger: HTMLElement) => void;
  onSmart: () => void;
  onToggle: () => void;
  onDragStart: (e: PointerEvent, id: string) => void;
}
export function CargoCard({
  cargo: c,
  summary: s,
  selected,
  onSelect,
  onDetails,
  onLocate,
  onSmart,
  onToggle,
  onDragStart,
}: Props) {
  const { t } = useI18n();
  return (
    <article
      className={`${styles.row} ${selected ? styles.selected : ""} ${c.hidden ? styles.hidden : ""}`}
      data-package-id={c.id}
    >
      <button
        className={styles.select}
        draggable
        onClick={onSelect}
        onDoubleClick={onSmart}
        title={t("Double-click to load or unload")}
        onDragStart={(e) => {
          e.dataTransfer.setData("application/x-loadplan-cargo", c.id);
          e.dataTransfer.effectAllowed = "move";
        }}
      >
        <span className={`cargo-icon ${c.kind === "plywood" ? "ply" : ""}`}>
          <i />
          <i />
          <i />
        </span>
        <span className={styles.content}>
          <span className={styles.identity}>
            <strong>{s.id}</strong>
            <span className={`${styles.status} ${styles[c.status]}`}>
              {t(
                c.hidden
                  ? "Hidden"
                  : c.status === "loaded"
                    ? "Loaded"
                    : c.status === "staged"
                      ? "Staged"
                      : "Unloaded",
              )}
            </span>
          </span>
          <strong className={styles.name}>{s.productName}</strong>
          <span className={styles.order} title={s.orderReference ?? ""}>
            {s.orderReference ?? t("Order not entered")}
            {s.productCode ? ` · ${s.productCode}` : ""}
          </span>
          <span className={styles.dimensions}>
            {formatPackageSize(s)} · {s.quantity}{" "}
            {t(
              c.composition
                ? "件"
                : c.kind === "plywood"
                  ? "片"
                  : c.kind === "timber"
                    ? "根"
                    : "件",
            )}
          </span>
          {c.composition && (
            <span className={styles.dimensions}>
              {t("Composed package")} · {c.composition.layers.length}{" "}
              {t("layers")}
            </span>
          )}
          {c.layerCounts && (
            <span className={styles.dimensions}>
              {c.layerCounts.length} {t("layers")} · {t("Custom layer layout")}
            </span>
          )}
          <span className={styles.weight}>
            <strong>{t(formatPackageWeight(s))}</strong>
            {s.weight.source !== "unknown" && (
              <span>
                {" "}
                · {t(s.weight.source === "measured" ? "Measured" : "Estimated")}
              </span>
            )}
          </span>
        </span>
      </button>
      <div className={styles.actions}>
        <button
          aria-label={`${t(c.hidden ? "Show" : "Hide")} ${c.id}`}
          title={t(
            "Display only. Hidden packages still affect collision and support checks.",
          )}
          onClick={onToggle}
        >
          {c.hidden ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
        <button
          aria-label={`${t("Drag package")} ${c.id}`}
          className={styles.grip}
          onPointerDown={(e) => onDragStart(e, c.id)}
        >
          <GripVertical size={18} />
        </button>
        <button
          className={styles.details}
          aria-label={`${t("Edit package")} ${c.id}`}
          onClick={onDetails}
        >
          {t("编辑")}
          <ChevronRight size={14} />
        </button>
        <button
          className={styles.locate}
          aria-label={`${t("Locate package")} ${c.id}`}
          title={t(c.hidden ? "Show the package before locating it" : "Locate package")}
          disabled={c.hidden}
          onClick={event => onLocate(event.currentTarget)}
        >
          <LocateFixed size={15} />
          {t("Locate")}
        </button>
      </div>
    </article>
  );
}
