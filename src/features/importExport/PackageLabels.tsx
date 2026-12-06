import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import {
  buildPackageSummary,
  formatPackageSize,
  formatPackageWeight,
} from "../../domain/packageSummary";
import type { Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";

export function PackageLabels({ plan, ids }: { plan: Plan; ids: string[] }) {
  const { t } = useI18n();
  return (
    <div className="package-label-grid">
      {ids.map((id) => {
        const pack = buildPackageSummary(plan, id);
        if (!pack) return null;
        const weightSource =
          pack.weight.source === "measured"
            ? "Measured"
            : pack.weight.source === "estimated"
              ? "Estimated"
              : "Not recorded";
        return (
          <article className="package-paper-label" key={id}>
            <strong className="package-paper-label-id">{id}</strong>
            <b>{pack.productName}</b>
            {pack.productCode && (
              <span>
                {t("Product code / SKU")} · {pack.productCode}
              </span>
            )}
            <span>
              {t("Order reference")} ·{" "}
              {pack.orderReference ?? t("Order not entered")}
            </span>
            <span>
              {t(`Stop ${pack.stopNumber}`)} · {pack.deliveryName}
            </span>
            <span>
              {t("数量")} · {pack.quantity}
            </span>
            <span>{formatPackageSize(pack)}</span>
            <span>
              {t("Pack weight")} ·{" "}
              {pack.weight.kg === null
                ? t(weightSource)
                : `${formatPackageWeight(pack)} · ${t(weightSource)}`}
            </span>
          </article>
        );
      })}
    </div>
  );
}

export function PackageLabelsDialog({
  plan,
  ids,
  onClose,
}: {
  plan: Plan;
  ids: string[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="package-label-dialog"
      aria-labelledby="package-labels-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="package-form-header">
        <div>
          <h2 id="package-labels-title">{t("Package label preview")}</h2>
          <p>
            {t(
              "Labels include the packages in your current search and filters.",
            )}
          </p>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label={t("Close label preview")}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      <div className="package-form-body">
        <PackageLabels plan={plan} ids={ids} />
      </div>
      <footer className="package-form-footer">
        <button
          type="button"
          className="primary"
          onClick={() => window.print()}
        >
          <Printer size={16} /> {t("Print package labels")} ({ids.length})
        </button>
      </footer>
    </dialog>
  );
}
