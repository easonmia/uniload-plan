import type { WarehousePackingHold } from "../../domain/orderImport";
import { useState } from "react";
import { Field, NumberField, OptionalMassField } from "../../components/Controls";
import { packageOrderLineIds } from "../../domain/orderImport";
import type { PackingLimits } from "../../domain/orderPacking";
import { inferPackingMaterial, packingMaterials } from "../../domain/packingMaterial";
import type { PackingMaterial } from "../../domain/packingMaterial";
import {
  combinePackingDrafts,
  matchingBearerLength,
  requiredBearerLengthMm,
} from "../../domain/packingReview";
import type { PackingDraft } from "../../domain/packingReview";
import type { Cargo, Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";
import styles from "./OrderImportDialog.module.css";

interface ReviewDraft extends PackingDraft {
  held: boolean;
  bearerChoice: "fit" | "custom" | number;
  customLengthMm: number;
}

const stockLengths = [750, 800, 1000, 1200];
const createDraft = (cargo: Cargo, material = cargo.packingMaterial ?? inferPackingMaterial(cargo.name)): ReviewDraft => ({
  cargo,
  material,
  held: material === "small",
  bearerChoice: "fit",
  customLengthMm: requiredBearerLengthMm(cargo),
});

export function PackingReviewPanel({ plan, packs, limits, onApply, onBack }: {
  plan: Plan;
  packs: Cargo[];
  limits: PackingLimits;
  onApply: (packs: Cargo[], holds: WarehousePackingHold[]) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [drafts, setDrafts] = useState(() => packs.map(pack => createDraft(pack)));
  const [selected, setSelected] = useState<string[]>([]);
  const [beforeCombine, setBeforeCombine] = useState<ReviewDraft[]>();
  const [error, setError] = useState("");
  const included = drafts.filter(draft => !draft.held);

  function update(id: string, patch: Partial<ReviewDraft>) {
    setDrafts(items => items.map(draft => draft.cargo.id === id ? { ...draft, ...patch } : draft));
    setBeforeCombine(undefined);
    setError("");
  }

  function combine() {
    try {
      const chosen = included.filter(draft => selected.includes(draft.cargo.id));
      if (chosen.some(bearerProblem)) throw new Error("Check bearer lengths before combining packages.");
      const cargo = combinePackingDrafts(plan, chosen, limits);
      setBeforeCombine(drafts);
      setDrafts(items => items.flatMap(draft =>
        draft.cargo.id === cargo.id ? [createDraft(cargo)]
          : selected.includes(draft.cargo.id) ? [] : [draft],
      ));
      setSelected([]);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The selected packages could not be combined.");
    }
  }

  function bearerProblem(draft: ReviewDraft) {
    const { cargo, bearerChoice, customLengthMm } = draft;
    return cargo.bearerHeight > 0 && cargo.bearerCount > 0 && bearerChoice !== "fit" &&
      !matchingBearerLength(cargo, bearerChoice === "custom" ? customLengthMm : bearerChoice);
  }

  const invalidBearers = included.some(bearerProblem);

  return (
    <>
      <div className="package-form-body">
        <h3>{t("Confirm package contents")}</h3>
        <p>{t("Combine compatible packs for one order. Hold any pack that needs a warehouse decision.")}</p>
        <div className={styles.actions}>
          <button type="button" className="secondary" disabled={selected.length < 2} onClick={combine}>
            {t("Combine selected packages")} ({selected.length})
          </button>
          {beforeCombine && (
            <button type="button" className="text-button" onClick={() => {
              setDrafts(beforeCombine);
              setBeforeCombine(undefined);
              setSelected([]);
            }}>{t("Undo last combination")}</button>
          )}
        </div>
        <p role="status">{t(`${included.length} ready to confirm · ${drafts.length - included.length} held for review`)}</p>
        <div className={styles.rows}>
          {drafts.map(draft => {
            const { cargo, held, material, bearerChoice, customLengthMm } = draft;
            const ids = packageOrderLineIds(cargo);
            const contents = plan.orderLines?.filter(line => ids.includes(line.id)) ?? [];
            const hasBearers = cargo.bearerHeight > 0 && cargo.bearerCount > 0;
            const lengthMm = requiredBearerLengthMm(cargo);
            const patchCargo = (changes: Partial<Cargo>) => update(cargo.id, { cargo: { ...cargo, ...changes } });
            return (
              <article key={cargo.id} className={styles.row}>
                <div className={styles.rowHeading}>
                  <strong>{contents[0]?.order} · {cargo.name}</strong>
                  <label className={styles.reviewCheck}>
                    <input type="checkbox" checked={selected.includes(cargo.id)} disabled={held || !cargo.composition}
                      onChange={event => {
                        const checked = event.currentTarget.checked;
                        setSelected(ids => checked ? [...ids, cargo.id] : ids.filter(id => id !== cargo.id));
                      }} />
                    {t("Select to combine")}
                  </label>
                </div>
                <ul>
                  {contents.flatMap(line => {
                    const lengths = new Map<number, number>();
                    if (cargo.orderLineId) lengths.set(cargo.length, cargo.quantity);
                    else for (const group of cargo.composition?.layers.flat() ?? []) {
                      if (group.orderLineId === line.id)
                        lengths.set(group.length, (lengths.get(group.length) ?? 0) + group.quantity);
                    }
                    return Array.from(lengths, ([length, quantity]) => (
                      <li key={JSON.stringify([line.id, length])}>
                        {line.sku} · {line.name} · {quantity} {line.unit === "LM" ? t("pieces") : line.unit}
                        {" · "}{length} m
                        {!line.pallet && line.width !== null && line.height !== null &&
                          ` · ${Number((line.width * 1000).toFixed(3))} × ${Number((line.height * 1000).toFixed(3))} mm`}
                      </li>
                    ));
                  })}
                </ul>
                <p>
                  {[cargo.length, cargo.width, cargo.height + cargo.bearerHeight].map(n => Number((n * 1000).toFixed(3))).join(" × ")} mm
                  {" · "}{cargo.weightKg !== null ? t(`Measured ${cargo.weightKg.toFixed(1)} kg`)
                    : cargo.estimatedKg === null ? t("Weight pending") : t(`Estimated ${cargo.estimatedKg.toFixed(1)} kg`)}
                </p>
                {hasBearers && <p>{t("Bearer length")} · {lengthMm} mm</p>}
                <label className={styles.reviewCheck}>
                  <input type="checkbox" checked={held} onChange={event => {
                    update(cargo.id, { held: event.currentTarget.checked });
                    setSelected(ids => ids.filter(id => id !== cargo.id));
                  }} />
                  {t("Hold for warehouse review")}
                </label>
                  {(material === "plaster" || material === "cement") && (
                    <p>{t("Check which pallet or support this product requires before staging.")}</p>
                  )}
                  {material === "small" && <p>{t("Keep small items separate and confirm how they will be staged.")}</p>}
                <details>
                  <summary>{t("Material, bearers and customer requirements")}</summary>
                  <div className="field-grid">
                    <Field label={t("Packing material")}>
                      <select value={material} onChange={event => update(cargo.id, { material: event.target.value as PackingMaterial })}>
                        {Object.entries(packingMaterials).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                      </select>
                    </Field>
                    <OptionalMassField label="实测整包重量 · 含垫木" value={cargo.weightKg} onChange={weightKg => patchCargo({ weightKg })} />
                  </div>
                  {hasBearers && <>
                    <div className="field-grid">
                      <Field label={t("Bearer direction")}>
                        <select value={cargo.bearerDirection ?? "across"} onChange={event => {
                          const direction = event.target.value as "across" | "along";
                          if (direction !== (cargo.bearerDirection ?? "across")) patchCargo({ bearerDirection: direction, weightKg: null });
                        }}>
                          <option value="across">{t("Across the package width")}</option>
                          <option value="along">{t("Along the package length")}</option>
                        </select>
                      </Field>
                      <Field label={t("Bearer length")}>
                        <select value={bearerChoice} onChange={event => {
                          const value = event.target.value;
                          update(cargo.id, { bearerChoice: value === "fit" || value === "custom" ? value : Number(value) });
                        }}>
                          <option value="fit">{t(`Match package · ${lengthMm} mm`)}</option>
                          {stockLengths.map(length => <option key={length} value={length}>{length} mm</option>)}
                          <option value="custom">{t("Custom length")}</option>
                        </select>
                      </Field>
                      {bearerChoice === "custom" && <NumberField label="Actual bearer length" unit="mm" value={customLengthMm} min={1} max={30000} step={.001}
                        onChange={customLengthMm => update(cargo.id, { customLengthMm })} />}
                      <NumberField label="Bearer section width" unit="mm" value={cargo.bearerWidth * 1000} min={1} max={500} step={1}
                        onChange={width => {
                          if (Math.abs(width / 1000 - cargo.bearerWidth) > 1e-9) patchCargo({ bearerWidth: width / 1000, weightKg: null });
                        }} />
                    </div>
                    {bearerProblem(draft) && <p className="form-error" role="alert">{t(`Bearer must match the package span of ${lengthMm} mm.`)}</p>}
                  </>}
                  <Field label={t("Customer packing notes")}>
                    <textarea value={cargo.note} maxLength={1500} onChange={event => patchCargo({ note: event.target.value })} />
                  </Field>
                </details>
              </article>
            );
          })}
        </div>
        {error && <p className="form-error" role="alert">{t(error)}</p>}
      </div>
      <footer className="package-form-footer">
        <button type="button" className="secondary" onClick={onBack}>{t("Back to packing limits")}</button>
        <button type="button" className="primary" disabled={invalidBearers} onClick={() => {
          try {
            const held = new Map<string, Set<string>>();
            for (const draft of drafts.filter(item => item.held)) {
              for (const id of packageOrderLineIds(draft.cargo)) {
                const notes = held.get(id) ?? new Set<string>();
                if (draft.cargo.note) notes.add(draft.cargo.note);
                held.set(id, notes);
              }
            }
            const holds = Array.from(held, ([id, notes]) => ({ id, note: [...notes].join("\n") }));
            if (holds.some(hold => hold.note.length > 1500))
              throw new Error("Shorten the customer notes before saving warehouse holds.");
            onApply(included.map(({ cargo, material }) => ({
              ...cargo,
              packingMaterial: material,
              bearerDirection: cargo.bearerHeight > 0 && cargo.bearerCount > 0
                ? cargo.bearerDirection ?? "across"
                : undefined,
            })), holds);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Packing proposal could not be saved.");
          }
        }}>{included.length ? `${t("Confirm packages and add to yard")} (${included.length})` : t("Save packages for warehouse review")}</button>
      </footer>
    </>
  );
}
