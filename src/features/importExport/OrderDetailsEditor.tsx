import { useState } from "react";
import { Field, NumberField, OptionalMassField } from "../../components/Controls";
import { completeOrderLine } from "../../domain/orderImport";
import type { OrderLine } from "../../domain/orderImport";
import { inferPackingMaterial, packingMaterials } from "../../domain/packingMaterial";
import type { PackingMaterial } from "../../domain/packingMaterial";
import type { Plan } from "../../domain/types";
import { useI18n } from "../../i18n/I18n";

export function OrderDetailsEditor({
  plan,
  line,
  onSave,
  onCancel,
}: {
  plan: Plan;
  line: OrderLine;
  onSave: (line: OrderLine) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const pallet = line.measuredPallet;
  const [length, setLength] = useState(pallet?.length ?? line.length ?? 0);
  const [width, setWidth] = useState(pallet?.width ?? line.width ?? 0);
  const [height, setHeight] = useState(pallet?.height ?? line.height ?? 0);
  const [mass, setMass] = useState(
    line.pallet ? (pallet?.weightKg ?? null) : line.estimatedKg,
  );
  const [groups, setGroups] = useState(
    line.cutLengths ?? [{ length: line.length ?? 0, pieces: line.pieces ?? 0 }],
  );
  const [material, setMaterial] = useState(line.packingMaterial ?? inferPackingMaterial(line.name));
  const [error, setError] = useState("");
  const mixed = !line.pallet && line.unit === "LM";
  const updateGroup = (
    index: number,
    patch: Partial<(typeof groups)[number]>,
  ) =>
    setGroups((items) =>
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );

  function save() {
    try {
      if (line.pallet && (mass === null || mass <= 0))
        throw new Error("Enter the measured gross pallet weight.");
      const updated = completeOrderLine(
        plan,
        line.id,
        line.pallet
          ? { packingMaterial: material, measuredPallet: { length, width, height, weightKg: mass! } }
          : {
              width,
              height,
              packingMaterial: material,
              estimatedKg: mass,
              ...(mixed ? { cutLengths: groups } : { length }),
            },
      );
      onSave(updated.orderLines!.find((item) => item.id === line.id)!);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Order details could not be saved.",
      );
    }
  }
  return (
    <div className="order-details-editor" aria-label={t("Order details")}>
      <p>
        {t(
          line.pallet
            ? "Measure the loaded pallet including the pallet base."
            : "Enter piece dimensions. Your original Excel cells are preserved.",
        )}
      </p>
      <div className="field-grid">
        <Field label={t("Packing material")}>
          <select value={material} onChange={event => setMaterial(event.target.value as PackingMaterial)}>
            {Object.entries(packingMaterials).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </Field>
        {!mixed && (
          <NumberField
            label={line.pallet ? "Pallet length" : "Order piece length"}
            value={length}
            onChange={setLength}
            max={30}
            step={0.001}
          />
        )}
        <NumberField
          label={line.pallet ? "Pallet width" : "Order piece width"}
          value={width}
          onChange={setWidth}
          max={30}
          step={0.001}
        />
        <NumberField
          label={line.pallet ? "Pallet height" : "Order piece thickness"}
          value={height}
          onChange={setHeight}
          max={30}
          step={0.001}
        />
        <OptionalMassField
          label={
            line.pallet
              ? "Measured gross pallet weight"
              : "Order line estimated weight"
          }
          value={mass}
          onChange={setMass}
        />
      </div>
      {mixed && (
        <>
          <p>
            <strong>{t("Length groups")}</strong> ·{" "}
            {Number(
              groups
                .reduce((sum, group) => sum + group.length * group.pieces, 0)
                .toFixed(5),
            )}{" "}
            / {line.quantity} LM
          </p>
          {groups.map((group, index) => (
            <div className="field-grid" key={index}>
              <NumberField
                label={t(`Group ${index + 1} length`)}
                value={group.length}
                onChange={(length) => updateGroup(index, { length })}
                max={30}
                step={0.001}
              />
              <NumberField
                label={t(`Group ${index + 1} piece count`)}
                unit="pieces"
                value={group.pieces}
                onChange={(pieces) => updateGroup(index, { pieces })}
                max={100000}
                step={1}
              />
              {groups.length > 1 && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    setGroups((items) => items.filter((_, i) => index !== i))
                  }
                >
                  {t(`Remove group ${index + 1}`)}
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="secondary"
            disabled={groups.length >= 100}
            onClick={() =>
              setGroups((items) => [...items, { length: 0, pieces: 0 }])
            }
          >
            {t("Add length group")}
          </button>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {t(error)}
        </p>
      )}
      <div className="field-grid">
        <button type="button" className="secondary" onClick={onCancel}>
          {t("Cancel")}
        </button>
        <button type="button" className="primary" onClick={save}>
          {t("Save order details")}
        </button>
      </div>
    </div>
  );
}
