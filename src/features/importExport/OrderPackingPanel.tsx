import type { WarehousePackingHold } from "../../domain/orderImport";
import { useMemo, useState } from "react";
import { NumberField } from "../../components/Controls";
import { proposeOrderPacking } from "../../domain/orderPacking";
import type { Cargo, Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";
import { readPackingDefaults, savePackingDefaults } from "./packingPreferences";
import { PackingReviewPanel } from "./PackingReviewPanel";
import styles from "./OrderImportDialog.module.css";

const skippedMessages = {
  limits: "Item exceeds the packing limits",
  capacity: "Insufficient package slots in this plan",
  delivery: "Insufficient delivery records available in this plan",
};

export function OrderPackingPanel({
  plan,
  onApply,
  onBack,
}: {
  plan: Plan;
  onApply: (packs: Cargo[], holds: WarehousePackingHold[]) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [limits, setLimits] = useState(() => readPackingDefaults());
  const { maxWidthMm, maxHeightMm, bearerMm } = limits;
  const [review, setReview] = useState(false);
  const { proposal, error } = useMemo(() => {
    try {
      return { proposal: proposeOrderPacking(plan, limits), error: "" };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Packing proposal unavailable." };
    }
  }, [plan, limits]);
  const update = (field: keyof typeof limits) => (value: number) => {
    setLimits(current => current[field] === value ? current : { ...current, [field]: value });
  };
  const packs = proposal?.packs ?? [];
  if (review && proposal) {
    return <PackingReviewPanel plan={plan} packs={packs} limits={limits}
      onApply={(confirmed, holds) => {
        onApply(confirmed, holds);
        if (confirmed.length) savePackingDefaults(limits);
      }}
      onBack={() => setReview(false)} />;
  }
  return (
    <>
      <div className="package-form-body">
        <h3>{t("Automatic packing preview")}</h3>
        <p>
          {t(
            "Review the suggested packs, then confirm materials, contents and bearers.",
          )}
        </p>
        <p className="hint">
          {t(
            "These settings are reused on this browser after you add the proposed packs.",
          )}
        </p>
        <div className="field-grid">
          <NumberField
            label="Packing width limit"
            unit="mm"
            value={maxWidthMm}
            onChange={update("maxWidthMm")}
            min={1}
            max={1200}
            step={1}
          />
          <NumberField
            label="Maximum height including bearers"
            unit="mm"
            value={maxHeightMm}
            onChange={update("maxHeightMm")}
            min={1}
            max={3000}
            step={1}
          />
          <NumberField
            label="Packing bearer height"
            unit="mm"
            value={bearerMm}
            onChange={update("bearerMm")}
            max={500}
            step={1}
          />
        </div>
        {proposal && (
          <>
            <p role="status">
              {t(
                `${packs.length} proposed packs · ${proposal.pendingLines} source lines pending`,
              )}
            </p>
            {proposal.skipped.map(({ id, name, reason }) => (
              <p className="form-error" key={id}>
                {name} · {t(skippedMessages[reason])}
              </p>
            ))}
            <div className={styles.rows}>
              {packs.map((pack, index) => {
                const line = plan.orderLines?.find(
                  (row) => row.id === pack.orderLineId,
                );
                return (
                  <article
                    className={`${styles.row} ${styles.packingRow}`}
                    key={pack.id}
                  >
                    <strong>
                      {index + 1}. {pack.name}
                    </strong>
                    <span>
                      {line?.order} · {pack.productCode} ·{" "}
                      {t(`${pack.quantity} pieces`)}
                    </span>
                    <span>
                      {[
                        pack.length,
                        pack.width,
                        pack.height + pack.bearerHeight,
                      ]
                        .map((n) => Math.round(n * 1000))
                        .join(" × ")}{" "}
                      mm ·{" "}
                      {pack.weightKg !== null
                        ? t(`Measured ${pack.weightKg.toFixed(1)} kg`)
                        : pack.estimatedKg === null
                          ? t("Weight pending")
                          : t(`Estimated ${pack.estimatedKg.toFixed(1)} kg`)}
                    </span>
                    {pack.composition && (
                      <span>
                        {t("Layers from bottom")} ·{" "}
                        {pack.composition?.layers
                          .map((layer) => layer[0].quantity)
                          .join(" / ")}
                      </span>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {t(error)}
          </p>
        )}
      </div>
      <footer className="package-form-footer">
        <button className="secondary" type="button" onClick={onBack}>
          {t("Saved order lines")}
        </button>
        <button
          className="primary"
          type="button"
          disabled={!packs.length}
          onClick={() => setReview(true)}
        >
          {t("Review package contents")}
        </button>
      </footer>
    </>
  );
}
