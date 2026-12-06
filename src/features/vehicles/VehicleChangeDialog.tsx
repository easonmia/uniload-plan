import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Plan, Vehicle } from "../../domain/types";
import type { VehicleChangePreview } from "../../domain/vehicleChange";
import { useI18n } from "../../i18n/I18n";
import { LoadBalanceSummary } from "../checks/LoadBalanceSummary";

export function VehicleChangeDialog({ source, current, vehicle, onApply, onClose }: {
  source: Plan;
  current: Plan;
  vehicle: Vehicle;
  onApply: (plan: Plan) => void;
  onClose: () => void;
}) {
  const { t, language } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<VehicleChangePreview>();
  const [failed, setFailed] = useState(false);
  const [locked, setLocked] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  useEffect(() => {
    let worker: Worker | undefined;
    try {
      worker = new Worker(new URL("./vehicleChange.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<VehicleChangePreview>) => {
        setPreview(event.data);
        worker?.terminate();
      };
      worker.onerror = () => {
        setFailed(true);
        worker?.terminate();
      };
      worker.postMessage({ plan: source, vehicle });
    } catch {
      setFailed(true);
    }
    return () => worker?.terminate();
  }, [source, vehicle]);

  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const conflict = preview?.moves.some(move => locked.has(move.id));
  const stale = current !== source;
  const ready = !!preview && !stale && !conflict && !preview.exceedsPayload;
  const remaining = preview?.moves.filter(move => move.status === "staged").length ?? 0;

  return (
    <dialog className="add-package-dialog" ref={dialog} aria-labelledby="vehicle-change-title"
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <form onSubmit={event => {
        event.preventDefault();
        if (ready) onApply(preview.plan);
      }}>
        <header className="package-form-header">
          <div>
            <h2 id="vehicle-change-title">{t("Vehicle change preview")}</h2>
            <p>{source.vehicle.length} × {source.vehicle.width} m → {vehicle.length} × {vehicle.width} m</p>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label={t("Close vehicle preview")}><X size={20} /></button>
        </header>
        <div className="package-form-body">
          {!preview && !failed && <p role="status">{t("Checking the new vehicle…")}</p>}
          {failed && <p className="form-error" role="alert">{t("Vehicle preview failed. Close it and try again.")}</p>}
          {stale && <p className="form-error" role="alert">{t("The plan changed. Reopen the preview to use the latest layout.")}</p>}
          {preview && <>
            <p><strong>{t(`${preview.keptIds.length} kept in place · ${preview.moves.length - remaining} relocated · ${remaining} moved to yard`)}</strong></p>
            <p>{t("Measured cargo weight")} · {format.format(preview.measuredKg)} kg</p>
            {!!preview.keptIds.length && (
              <details>
                <summary>{t("Packages kept in place")}</summary>
                <p>{preview.keptIds.join(", ")}</p>
              </details>
            )}
            {preview.exceedsPayload && <p className="form-error" role="alert">{t("The retained measured cargo exceeds the new vehicle payload. Review the load before applying.")}</p>}
            {conflict && <p className="form-error" role="alert">{t("A locked position conflicts with the new vehicle. Unlock it to apply this layout.")}</p>}
            {preview.moves.length > 0 && (
              <div className="vehicle-change-moves">
                {preview.moves.map(move => (
                  <section key={move.id}>
                    <strong>{move.id} · {move.name}</strong>
                    <p>{t(move.reason)}</p>
                    <p>{t(move.status === "staged" ? "Move to staging yard" : "New position found")}</p>
                    {move.position && (
                      <p>{t("Position X / Z / Y")} · {[move.position.x, move.position.z, move.position.y].map(value => format.format(value)).join(" / ")} m</p>
                    )}
                    <label>
                      <input type="checkbox" checked={locked.has(move.id)} onChange={event => {
                        const checked = event.currentTarget.checked;
                        setLocked(previous => {
                          const next = new Set(previous);
                          if (checked) next.add(move.id);
                          else next.delete(move.id);
                          return next;
                        });
                      }} />
                      {t(`Lock original position for ${move.id}`)}
                    </label>
                  </section>
                ))}
              </div>
            )}
            {preview.sequenceWarnings.map(warning => (
              <p key={warning.cargoId}><strong>{t(warning.title)}</strong> · {t(warning.detail)}</p>
            ))}
            <LoadBalanceSummary plan={preview.plan} />
          </>}
        </div>
        <footer className="package-form-footer">
          <button type="button" className="secondary" onClick={onClose}>{t("Cancel")}</button>
          <button type="submit" className="primary" disabled={!ready}>{t("Apply vehicle and layout")}</button>
        </footer>
      </form>
    </dialog>
  );
}
