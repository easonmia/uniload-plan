import { Scale } from "lucide-react";
import { NumberField } from "../../components/Controls";
import {
  DEFAULT_BALANCE_TARGET,
  exceedsBalanceTarget,
  sideLoads,
} from "../../domain/autoLoading";
import type { Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";
import styles from "./LoadBalanceSummary.module.css";

export function LoadBalanceSummary({
  plan,
  onTargetChange,
}: {
  plan: Plan;
  onTargetChange?: (value: number) => void;
}) {
  const { t, language } = useI18n();
  const { leftKg, rightKg, differenceKg, differencePct, unknown, estimated } =
    sideLoads(plan.cargo, plan.vehicle.width);
  const kg = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const above = exceedsBalanceTarget(plan, differencePct);
  const mass = (value: number) =>
    differencePct === null ? "—" : kg.format(value) + " kg";
  return (
    <section
      className={styles.summary}
      aria-label={t("Left/right load balance")}
    >
      <header>
        <Scale size={16} />
        <strong>{t("Left/right load balance")}</strong>
      </header>
      <dl className={styles.metrics}>
        <div>
          <dt>{t("Truck left")}</dt>
          <dd>{mass(leftKg)}</dd>
        </div>
        <div>
          <dt>{t("Truck right")}</dt>
          <dd>{mass(rightKg)}</dd>
        </div>
        <div>
          <dt>{t("Weight difference")}</dt>
          <dd className={above ? styles.above : undefined}>
            {mass(differenceKg)}
            {differencePct !== null && ` · ${differencePct.toFixed(1)}%`}
          </dd>
        </div>
      </dl>
      <p>
        {t(`${estimated} estimated · ${unknown} missing weights`)}
        {above && (
          <>
            {" "}
            ·{" "}
            <strong className={styles.above}>
              {t("Above planning target")}
            </strong>
          </>
        )}
      </p>
      {onTargetChange && (
        <>
          <NumberField
            label="Maximum difference target"
            unit="%"
            min={0}
            max={100}
            step={1}
            value={plan.balanceTargetPct ?? DEFAULT_BALANCE_TARGET}
            onChange={onTargetChange}
          />
          <p>
            {t(
              "Sides are viewed from the rear. Estimates split each pack by the footprint on each side. The target is a planning threshold.",
            )}
          </p>
        </>
      )}
    </section>
  );
}
