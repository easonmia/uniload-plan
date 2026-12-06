import { useState } from "react";
import { Field, NumberField } from "../../components/Controls";
import {
  compositionFacts,
  compositionFromPieces,
} from "../../domain/packageComposition";
import type {
  PackageComposition,
  PackagePieceGroup,
  PackageSize,
} from "../../domain/types";
import { useI18n } from "../../i18n/I18n";
import styles from "./TimberLayerEditor.module.css";

interface Props {
  composition?: PackageComposition;
  seed: PackagePieceGroup;
  perLayer: number;
  counts?: number[];
  bearerHeight: number;
  existingSize?: PackageSize;
  onChange: (composition: PackageComposition | undefined) => void;
}

const axes = ["length", "width", "height"] as const;
const axisLabels = {
  length: "单件长度",
  width: "单件宽度",
  height: "单件厚度",
};
const measuredLabels = {
  length: "Measured package length",
  width: "Measured package width",
  height: "Measured height above bearers",
};

export function PackageCompositionEditor({
  composition,
  seed,
  perLayer,
  counts,
  bearerHeight,
  existingSize,
  onChange,
}: Props) {
  const { t } = useI18n();
  const [conversionError, setConversionError] = useState("");
  let facts: ReturnType<typeof compositionFacts> | undefined;
  let error = "";
  if (composition) {
    try {
      facts = compositionFacts(composition);
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const toggle = (enabled: boolean) => {
    setConversionError("");
    if (!enabled) {
      onChange(undefined);
      return;
    }
    try {
      onChange(compositionFromPieces(seed, perLayer, counts, existingSize));
    } catch (e) {
      setConversionError((e as Error).message);
    }
  };
  const updateLayer = (index: number, layer: PackagePieceGroup[]) => {
    if (!composition) return;
    onChange({
      ...composition,
      layers: composition.layers.map((old, i) => (i === index ? layer : old)),
    });
  };
  const sizeText = (size: { length: number; width: number; height: number }) =>
    [size.length, size.width, size.height + bearerHeight]
      .map((n) => Number(n.toFixed(4)))
      .join(" × ") + " m";
  const groupCount =
    composition?.layers.reduce((n, layer) => n + layer.length, 0) ?? 0;
  const newGroup = { ...seed, quantity: 1 };
  return (
    <section className={styles.editor} aria-label={t("Package contents")}>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={!!composition}
          onChange={(e) => toggle(e.target.checked)}
        />
        <strong>{t("Build package from pieces")}</strong>
      </label>
      {conversionError && (
        <p role="alert" className="form-error">
          {t(conversionError)}
        </p>
      )}
      {composition && (
        <>
          <p className={styles.hint}>
            {t(
              "Layers run from bottom to top. Groups sit side by side, centered in each layer.",
            )}
          </p>
          {facts && (
            <div className={styles.total}>
              <span>
                {t("Quantity")}: <strong>{facts.quantity}</strong>
              </span>
              <span>
                {t("Material volume")}:{" "}
                <strong>{facts.materialVolume} m³</strong>
              </span>
              <span>
                {t("Overall pack size · includes bearers")}:{" "}
                <strong>{sizeText(facts.size)}</strong>
              </span>
              <span>
                {t("Occupied volume")}:{" "}
                <strong>
                  {Number(
                    (
                      facts.size.length *
                      facts.size.width *
                      (facts.size.height + bearerHeight)
                    ).toFixed(6),
                  )}{" "}
                  m³
                </strong>
              </span>
            </div>
          )}
          {composition.layers.map((layer, layerIndex) => (
            <details
              className="editor-details"
              key={layerIndex}
              open={layerIndex === 0}
            >
              <summary>
                {t(`Layer ${layerIndex + 1}`)} ·{" "}
                {layer.reduce((n, p) => n + p.quantity, 0)} {t("件")}
              </summary>
              <div className="details-body">
                {layer.map((piece, pieceIndex) => {
                  const update = (patch: Partial<PackagePieceGroup>) =>
                    updateLayer(
                      layerIndex,
                      layer.map((p, i) =>
                        i === pieceIndex ? { ...p, ...patch } : p,
                      ),
                    );
                  return (
                    <fieldset key={pieceIndex} className={styles.group}>
                      <legend>
                        {t("Product group")} {pieceIndex + 1}
                      </legend>
                      <Field label={t("Product name")}>
                        <input
                          value={piece.name}
                          maxLength={100}
                          onChange={(e) => update({ name: e.target.value })}
                        />
                      </Field>
                      <div className="field-grid">
                        <NumberField
                          label={t("数量")}
                          value={piece.quantity}
                          unit={t("件")}
                          min={1}
                          max={1000}
                          step={1}
                          onChange={(n) => update({ quantity: Math.floor(n) })}
                        />
                        {axes.map((axis) => (
                          <NumberField
                            key={axis}
                            label={t(axisLabels[axis])}
                            value={piece[axis] * 1000}
                            unit="mm"
                            min={1}
                            max={30000}
                            step={1}
                            onChange={(n) =>
                              update({ [axis]: Number((n / 1000).toFixed(9)) })
                            }
                          />
                        ))}
                      </div>
                      {layer.length > 1 && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() =>
                            updateLayer(
                              layerIndex,
                              layer.filter((_, i) => i !== pieceIndex),
                            )
                          }
                        >
                          {t("Remove product group")}
                        </button>
                      )}
                    </fieldset>
                  );
                })}
                <div className={styles.actions}>
                  <button
                    type="button"
                    className="secondary"
                    disabled={groupCount >= 200}
                    onClick={() =>
                      updateLayer(layerIndex, [
                        ...layer,
                        { ...layer[layer.length - 1], quantity: 1 },
                      ])
                    }
                  >
                    {t("Add product group")}
                  </button>
                  {composition.layers.length > 1 && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        onChange({
                          ...composition,
                          layers: composition.layers.filter(
                            (_, i) => i !== layerIndex,
                          ),
                        })
                      }
                    >
                      {t("Remove layer")}
                    </button>
                  )}
                </div>
              </div>
            </details>
          ))}
          <div className={styles.actions}>
            <button
              type="button"
              className="secondary"
              disabled={composition.layers.length >= 100 || groupCount >= 200}
              onClick={() =>
                onChange({
                  ...composition,
                  layers: [...composition.layers, [newGroup]],
                })
              }
            >
              {t("Add top layer")}
            </button>
          </div>
          <p className={styles.hint}>
            {t(
              "Use measured dimensions to reserve extra space for packaging or gaps.",
            )}
          </p>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={!!composition.measured}
              disabled={!composition.measured && !facts}
              onChange={(e) =>
                onChange({
                  ...composition,
                  measured: e.target.checked ? facts?.minimum : undefined,
                })
              }
            />
            <strong>{t("Use measured package dimensions")}</strong>
          </label>
          {composition.measured && (
            <div className="field-grid">
              {axes.map((axis) => (
                <NumberField
                  key={axis}
                  label={t(measuredLabels[axis])}
                  value={composition.measured![axis] * 1000}
                  unit="mm"
                  min={1}
                  max={30000}
                  step={1}
                  onChange={(n) =>
                    onChange({
                      ...composition,
                      measured: {
                        ...composition.measured!,
                        [axis]: Number((n / 1000).toFixed(9)),
                      },
                    })
                  }
                />
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="form-error">
              {t(error)}
            </p>
          )}
        </>
      )}
    </section>
  );
}
