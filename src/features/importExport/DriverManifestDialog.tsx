import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { driverManifest } from "../../domain/driverManifest";
import type { Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";
import { DriverManifestContent } from "./DriverManifestContent";

export function DriverManifestDialog({
  plan,
  onClose,
  publication,
}: {
  plan: Plan;
  onClose: () => void;
  publication?: React.ReactNode;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const manifest = driverManifest(plan);

  return (
    <dialog
      ref={dialog}
      className="package-label-dialog driver-manifest-dialog"
      aria-labelledby="driver-manifest-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="package-form-header">
        <div>
          <h2 id="driver-manifest-title">{t("司机清单")}</h2>
          <p>{[manifest.title, manifest.plate].filter(Boolean).join(" · ")}</p>
        </div>
        <button type="button" className="icon-btn" aria-label={t("关闭司机清单")} onClick={onClose}>
          <X size={20} />
        </button>
      </header>
      <div className="package-form-body driver-manifest-body">
        {publication}
        <DriverManifestContent manifest={manifest} />
      </div>
      <footer className="package-form-footer">
        <button type="button" className="primary" onClick={() => window.print()}>
          <Printer size={17} />
          {t("打印或另存为 PDF")}
        </button>
      </footer>
    </dialog>
  );
}
