import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useI18n } from "../../i18n/I18n";
import { NumberField } from "../../components/Controls";
import {
  timberLayerFacts,
  uniformTimberLayers,
} from "../../domain/timberLayers";
import styles from "./TimberLayerEditor.module.css";
interface Props {
  counts?: number[];
  quantity: number;
  perLayer: number;
  unitWidth: number;
  unitHeight: number;
  length: number;
  onChange: (counts: number[] | undefined) => void;
  onUnitChange: (width: number, height: number) => void;
}
export function TimberLayerEditor({
  counts,
  quantity,
  perLayer,
  unitWidth,
  unitHeight,
  length,
  onChange,
  onUnitChange,
}: Props) {
  const { t } = useI18n();
  const [conversionError, setConversionError] = useState("");
  let total = 0,
    error = "";
  if (counts)
    try {
      total = timberLayerFacts(counts, unitWidth, unitHeight, length).quantity;
    } catch (e) {
      error = (e as Error).message;
    }
  const enable = () => {
    try {
      const next = uniformTimberLayers(quantity, perLayer);
      onChange(next);
      setConversionError("");
    } catch (e) {
      setConversionError((e as Error).message);
    }
  };
  return (
    <section className={styles.editor} aria-label={t("Timber layer layout")}>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={counts !== undefined}
          onChange={(e) => (e.target.checked ? enable() : onChange(undefined))}
        />
        <strong>{t("Customize each timber layer")}</strong>
      </label>
      {conversionError && (
        <p role="alert" className="form-error">
          {t(conversionError)}
        </p>
      )}
      {counts !== undefined && (
        <>
          <p className={styles.hint}>
            {t(
              "Bottom to top · centered layers. Total quantity and pack size update automatically.",
            )}
          </p>
          <div className="field-grid">
            <NumberField
              label={t("Piece width")}
              value={unitWidth * 1000}
              unit="mm"
              min={1}
              max={5000}
              onChange={(n) => onUnitChange(n / 1000, unitHeight)}
            />
            <NumberField
              label={t("Piece thickness")}
              value={unitHeight * 1000}
              unit="mm"
              min={1}
              max={4000}
              onChange={(n) => onUnitChange(unitWidth, n / 1000)}
            />
          </div>
          <div className={styles.total}>
            <strong>
              {t("Total pieces")}: {total}
            </strong>
            <span>
              {counts.length} {t("layers")}
            </span>
          </div>
          <div
            className={styles.preview}
            aria-label={t("Layer cross-section · top layer shown at top")}
          >
            {[...counts].reverse().map((count, i) => (
              <div
                key={i}
                style={{
                  width: `${Math.max(2, (count / Math.max(...counts)) * 100)}%`,
                }}
              >
                <span>{count}</span>
              </div>
            ))}
          </div>
          <div className={styles.rows}>
            {counts.map((count, i) => (
              <div className={styles.row} key={i}>
                <NumberField
                  label={`${t(`Layer ${i + 1}`)}${i === 0 ? ` · ${t("Bottom")}` : i === counts.length - 1 ? ` · ${t("Top")}` : ""}`}
                  value={count}
                  unit={t("根")}
                  min={1}
                  max={1000}
                  step={1}
                  onChange={(n) =>
                    onChange(
                      counts.map((c, j) => (i === j ? Math.floor(n) : c)),
                    )
                  }
                />
                <button
                  type="button"
                  className="icon-btn"
                  disabled={counts.length === 1}
                  aria-label={`${t("Remove layer")} ${i + 1}`}
                  onClick={() => onChange(counts.filter((_, j) => j !== i))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className="secondary"
              disabled={counts.length >= 100}
              onClick={() => onChange([...counts, counts.at(-1) ?? 1])}
            >
              <Plus size={14} />
              {t("Add top layer")}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onChange([8, 8, 8, 8, 8, 8, 6, 6])}
            >
              {t("60-piece example")}
            </button>
          </div>
          {error && (
            <p role="alert" className="form-error">
              {t(error)}
            </p>
          )}
          {counts.some((n, i) => i > 0 && n > counts[i - 1]) && (
            <p className="form-error">
              {t(
                "Wider upper layers need a review of internal support and strapping.",
              )}
            </p>
          )}
          <p className={styles.hint}>
            {t(
              "Placement uses the outer bounds. Stacking support uses the actual top width; empty shoulders are not support.",
            )}
          </p>
        </>
      )}
    </section>
  );
}
