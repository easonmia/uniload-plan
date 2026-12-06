import type { WarehousePackingHold } from "../../domain/orderImport";
import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Cargo, Plan } from "../../domain/types";
import { OrderDetailsEditor } from "./OrderDetailsEditor";
import { OrderPackingPanel } from "./OrderPackingPanel";
import {
  asOrderCell,
  cellText,
  orderColumns,
  orderIssues,
  packageOrderLineIds,
  previewOrderRows,
  remainingPieces,
  suggestOrderMapping,
} from "../../domain/orderImport";
import type {
  Cell,
  ImportIssue,
  OrderField,
  OrderLine,
  OrderMapping,
} from "../../domain/orderImport";
import { useI18n } from "../../i18n/I18n";
import styles from "./OrderImportDialog.module.css";

const pilotUrl = import.meta.env.BASE_URL + "examples/order-to-stop-pilot.xlsx";
const warehousePilotUrl = import.meta.env.BASE_URL + "examples/warehouse-pilot-three-orders.xlsx";
const demoUrl = import.meta.env.BASE_URL + "examples/order-import-demo.xlsx";
const issueText: Record<ImportIssue, string> = {
  identifiers: "Format the order number and SKU as text in Excel.",
  required: "Check required fields and text lengths.",
  quantity:
    "Check quantity, units and the length × piece count reconciliation.",
  dimensions: "Check the piece dimensions and estimated weight.",
  breakdown: "Provide each length and its piece count for this LM line.",
  pallet: "Measure the loaded pallet before adding it manually.",
  duplicate: "This order and line number appears more than once.",
};
const required: OrderField[] = [
  "order",
  "line",
  "sku",
  "name",
  "quantity",
  "unit",
];

interface Props {
  plan: Plan;
  open: boolean;
  reviewOnOpen: boolean;
  onClose: () => void;
  onConfirm: (lines: OrderLine[], mode?: "workbook" | "details") => void;
  onDraft: (line: OrderLine) => void;
  onApplyPacking: (packs: Cargo[], holds: WarehousePackingHold[]) => void;
  onRestore: () => void;
}

interface WorkbookSheet {
  sheet: string;
  data: Cell[][];
}

export function OrderImportDialog({
  plan,
  open,
  reviewOnOpen,
  onClose,
  onConfirm,
  onDraft,
  onApplyPacking,
  onRestore,
}: Props) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const [sheets, setSheets] = useState<WorkbookSheet[]>([]);
  const [file, setFile] = useState("");
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerIndex, setHeaderIndex] = useState(0);
  const [mapping, setMapping] = useState<OrderMapping>({});
  const [showSaved, setShowSaved] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);
  const [showPacking, setShowPacking] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      if (!dialog.current?.open) dialog.current?.showModal();
      if (reviewOnOpen) setShowSaved(true);
      setOnlyPending(reviewOnOpen);
    } else {
      request.current++;
      setLoading(false);
      setShowPacking(false);
      setEditingId(undefined);
      dialog.current?.close();
    }
  }, [open, reviewOnOpen]);

  const selectSheet = (sheet: WorkbookSheet, index: number, header: number) => {
    setSheetIndex(index);
    setHeaderIndex(header);
    setMapping(suggestOrderMapping(sheet.data[header].map(cellText)));
    setError("");
  };

  async function readWorkbook(getFile: () => Promise<Blob>, name: string) {
    const id = ++request.current;
    setLoading(true);
    setError("");
    setShowSaved(false);
    setOnlyPending(false);
    setEditingId(undefined);
    setSheets([]);
    try {
      const blob = await getFile();
      if (blob.size > 2_000_000 || !name.toLowerCase().endsWith(".xlsx"))
        throw new Error("Choose an XLSX file under 2 MB.");
      const [bytes, { checkWorkbookBounds }, { default: readXlsx }] =
        await Promise.all([
          blob.arrayBuffer(),
          import("./workbookPreflight"),
          import("read-excel-file/browser"),
        ]);
      if (request.current !== id) return;
      checkWorkbookBounds(bytes);
      const parsed = await readXlsx(bytes, { trim: false });
      const usable = parsed.filter((sheet) => sheet.data.length > 0);
      if (
        !usable.length ||
        usable.some(
          (sheet) =>
            sheet.data.length > 1000 ||
            sheet.data.some((row) => row.length > 60),
        )
      )
        throw new Error(
          "Use a non-empty workbook with up to 1,000 rows and 60 columns per sheet.",
        );
      if (request.current !== id) return;
      const normalized = usable.map(({ sheet, data }) => ({
        sheet,
        data: data.map((row) => row.map(asOrderCell)),
      }));
      setFile(name);
      setSheets(normalized);
      selectSheet(normalized[0], 0, 0);
    } catch (err) {
      if (request.current === id)
        setError(
          err instanceof Error &&
            [
              "Choose an XLSX file under 2 MB.",
              "Use a non-empty workbook with up to 1,000 rows and 60 columns per sheet.",
              "This workbook expands beyond the supported import size.",
            ].includes(err.message)
            ? err.message
            : "This workbook could not be read. Check that it is an XLSX file.",
        );
    } finally {
      if (request.current === id) setLoading(false);
    }
  }

  function readExample(url: string, name: string) {
    return readWorkbook(async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Demo workbook unavailable.");
      return response.blob();
    }, name);
  }

  const sheet = sheets[sheetIndex];
  const headers = sheet?.data[headerIndex].map(cellText) ?? [];
  const values = Object.values(mapping).filter((value) => value !== undefined);
  const mapValid =
    required.every((field) => mapping[field] !== undefined) &&
    new Set(values).size === values.length;
  const preview = useMemo(() =>
    sheet && mapValid
      ? previewOrderRows(sheet.data, headerIndex, mapping, file, sheet.sheet)
      : [], [sheet, mapValid, headerIndex, mapping, file]);
  const validLines = preview.flatMap((row) => (row.line ? [row.line] : []));
  const savedLines = plan.orderLines ?? [];
  const rows = showSaved
    ? savedLines.map((line) => ({
        row: line.source.row,
        line,
        issues: orderIssues(line),
      }))
    : preview;
  const needsAttention = (row: typeof rows[number]) =>
    !row.line || row.issues.length > 0 || row.line.warehouseHold !== undefined;
  const reviewRows = rows.filter(needsAttention);
  const ready = rows.length - reviewRows.length;
  const errors = rows.filter((row) => !row.line).length;
  const pending = rows.length - ready - errors;
  const totals = new Map<string, number>();
  for (const { line } of rows) {
    if (line)
      totals.set(line.unit, (totals.get(line.unit) ?? 0) + line.quantity);
  }
  const totalText = [...totals]
    .map(([unit, value]) => `${Number(value.toFixed(6))} ${unit}`)
    .join(" · ");

  return (
    <dialog
      ref={dialog}
      className={`add-package-dialog ${styles.dialog}`}
      aria-labelledby="order-import-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!validLines.length || errors || showSaved) return;
          try {
            onConfirm(validLines);
            setShowSaved(true);
            setOnlyPending(validLines.some(line => orderIssues(line).length || line.warehouseHold !== undefined));
            setError("");
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : "Order import could not be saved.",
            );
          }
        }}
      >
        <header className="package-form-header">
          <div>
            <h2 id="order-import-title">{t("Excel order import")}</h2>
            <p>
              {t("Review the source rows before saving them to this plan.")}
            </p>
          </div>
          <button
            className="icon-btn"
            type="button"
            aria-label={t("Close Excel import")}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        {showPacking ? (
          <OrderPackingPanel
            plan={plan}
            onBack={() => setShowPacking(false)}
            onApply={(packs, holds) => {
              onApplyPacking(packs, holds);
              onClose();
            }}
          />
        ) : (
          <>
            <div className="package-form-body">
              <div className={styles.actions}>
                <label className={styles.file}>
                  {t("Choose Excel file")}
                  <input
                    type="file"
                    accept=".xlsx"
                    disabled={loading}
                    onChange={(e) => {
                      const selected = e.currentTarget.files?.[0];
                      e.currentTarget.value = "";
                      if (selected)
                        void readWorkbook(async () => selected, selected.name);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="secondary"
                  disabled={loading}
                  onClick={() =>
                    void readExample(demoUrl, "order-import-demo.xlsx")
                  }
                >
                  {t("Try the sample order")}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={loading}
                  onClick={() =>
                    void readExample(pilotUrl, "order-to-stop-pilot.xlsx")
                  }
                >
                  {t("Try the four-pack pilot")}
                </button>
                <button type="button" className="secondary" disabled={loading}
                  onClick={() => void readExample(warehousePilotUrl, "warehouse-pilot-three-orders.xlsx")}>
                  {t("Try the three-order pilot")}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={loading}
                  onClick={() => {
                    setShowSaved(!showSaved);
                    setOnlyPending(false);
                    setError("");
                  }}
                >
                  {showSaved
                    ? t("Back to import preview")
                    : t("Saved order lines")}{" "}
                  {showSaved ? "" : `(${savedLines.length})`}
                </button>
                <a className="text-button" href={demoUrl} download>
                  {t("Download sample Excel")}
                </a>
                {showSaved && savedLines.length > 0 && (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => setShowPacking(true)}
                  >
                    {t("Preview automatic packing")}
                  </button>
                )}
              </div>
              {loading && <p role="status">{t("Reading Excel workbook…")}</p>}
              {!showSaved && sheet && (
                <>
                  <div className="field-grid">
                    <label className="field">
                      <span>{t("Worksheet")}</span>
                      <select
                        value={sheetIndex}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          selectSheet(sheets[next], next, 0);
                        }}
                      >
                        {sheets.map((s, i) => (
                          <option key={s.sheet} value={i}>
                            {s.sheet}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>{t("Header row")}</span>
                      <select
                        value={headerIndex}
                        onChange={(e) =>
                          selectSheet(sheet, sheetIndex, Number(e.target.value))
                        }
                      >
                        {sheet.data.map((r, i) => (
                          <option key={i} value={i}>
                            {i + 1} · {cellText(r[0]).slice(0, 45)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <details className="editor-details" open={!mapValid}>
                    <summary>{t("Map columns")}</summary>
                    <div className="field-grid">
                      {(Object.keys(orderColumns) as OrderField[]).map(
                        (field) => (
                          <label className="field" key={field}>
                            <span>
                              {t(orderColumns[field][0])}
                              {required.includes(field) ? " *" : ""}
                            </span>
                            <select
                              value={mapping[field] ?? ""}
                              onChange={(e) =>
                                setMapping((old) => ({
                                  ...old,
                                  [field]:
                                    e.target.value === ""
                                      ? undefined
                                      : Number(e.target.value),
                                }))
                              }
                            >
                              <option value="">{t("Not mapped")}</option>
                              {headers.map((header, i) => (
                                <option key={i} value={i}>
                                  {i + 1} · {header || "—"}
                                </option>
                              ))}
                            </select>
                          </label>
                        ),
                      )}
                    </div>
                  </details>
                  {!mapValid && (
                    <p role="alert" className="form-error">
                      {t(
                        "Map each required field to a different column. Match the units shown.",
                      )}
                    </p>
                  )}
                </>
              )}
              {(showSaved || preview.length > 0) && (
                <div className={styles.summary} aria-live="polite">
                  <span>
                    {t("Order lines")} <strong>{rows.length}</strong>
                  </span>
                  <span>
                    {t("Ready to pack")} <strong>{ready}</strong>
                  </span>
                  <span>
                    {t("Needs details")} <strong>{pending}</strong>
                  </span>
                  <span>
                    {t("Import errors")} <strong>{errors}</strong>
                  </span>
                  {totalText && (
                    <span>
                      {t("Totals by unit")} <strong>{totalText}</strong>
                    </span>
                  )}
                </div>
              )}
              {(rows.length > 0 || onlyPending) && (
                <label className={styles.reviewFilter}>
                  <input type="checkbox" checked={onlyPending} onChange={event => setOnlyPending(event.target.checked)} />
                  {t("Only show pending lines and errors")}
                </label>
              )}
              {onlyPending && !reviewRows.length && <p role="status">{t("No order lines need attention.")}</p>}
              <div className={styles.rows}>
                {(onlyPending ? reviewRows : rows).map(({ row, line, issues }) => (
                  <article
                    className={styles.row}
                    key={showSaved ? line?.id : row}
                  >
                    <div className={styles.rowHeading}>
                      <strong>
                        {line
                          ? `${line.sku} · ${line.name}`
                          : t("Check source row")}
                      </strong>
                      <span
                        className={
                          issues.length || line?.warehouseHold !== undefined
                            ? styles.pending
                            : styles.ready
                        }
                      >
                        {t(
                          !line
                            ? "Import error"
                            : line.warehouseHold !== undefined
                              ? "Held for warehouse review"
                              : issues.length ? "Needs details" : "Ready to pack",
                        )}
                      </span>
                    </div>
                    <small>
                      {line
                        ? `${line.order} / ${line.line} · ${line.source.file} · ${line.source.sheet}`
                        : sheet?.sheet}{" "}
                      · {t("Source row")} {row}
                    </small>
                    {line && (
                      <p>
                        {line.quantity} {line.unit}
                        {line.pieces !== null && (
                          <>
                            {" "}
                            · {line.pieces} {t("pieces")}
                          </>
                        )}
                        {line.length !== null && <> · {line.length} m</>}
                        {line.width !== null && line.height !== null && (
                          <>
                            {" "}
                            · {Math.round(line.width * 1000)} ×{" "}
                            {Math.round(line.height * 1000)} mm
                          </>
                        )}
                        {line.estimatedKg !== null && (
                          <>
                            {" "}
                            · {line.estimatedKg} kg ({t("Estimated")})
                          </>
                        )}
                      </p>
                    )}
                    {issues.length > 0 && (
                      <ul>
                        {issues.map((issue) => (
                          <li key={issue}>{t(issueText[issue])}</li>
                        ))}
                      </ul>
                    )}
                    <details>
                      <summary>{t("Original cells")}</summary>
                      <dl className={styles.source}>
                        {(line?.source.columns ?? headers).map((column, i) => (
                          <div key={i}>
                            <dt>{column || `#${i + 1}`}</dt>
                            <dd>
                              {(line?.source.cells[i] ??
                                cellText(sheet?.data[row - 1]?.[i])) ||
                                "—"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                    {line?.cutLengths && (
                      <p>
                        {line.cutLengths
                          .map((group) => `${group.length} m × ${group.pieces}`)
                          .join(" · ")}
                      </p>
                    )}
                    {line?.measuredPallet && (
                      <p>
                        {[
                          line.measuredPallet.length,
                          line.measuredPallet.width,
                          line.measuredPallet.height,
                        ].join(" × ")}{" "}
                        m · {line.measuredPallet.weightKg} kg ({t("Measured")})
                      </p>
                    )}
                    {showSaved && line?.warehouseHold !== undefined && (
                      <div>
                        {line.warehouseHold && <p>{line.warehouseHold}</p>}
                        <button type="button" className="secondary" onClick={() => {
                          try {
                            onApplyPacking([], [{ id: line.id, note: null }]);
                            setError("");
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Packing proposal could not be saved.");
                          }
                        }}>{t("Release warehouse hold")}</button>
                      </div>
                    )}
                    {showSaved &&
                      line &&
                      !plan.cargo.some(
                        (pack) => packageOrderLineIds(pack).includes(line.id),
                      ) &&
                      (editingId === line.id ? (
                        <OrderDetailsEditor
                          key={line.id}
                          line={line}
                          plan={plan}
                          onCancel={() => setEditingId(undefined)}
                          onSave={(updated) => {
                            onConfirm([updated], "details");
                            setEditingId(undefined);
                          }}
                        />
                      ) : (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => setEditingId(line.id)}
                        >
                          {t("Edit order details")}
                        </button>
                      ))}
                    {showSaved &&
                      line &&
                      !issues.length &&
                      line.warehouseHold === undefined &&
                      !line.pallet &&
                      !line.cutLengths && (
                        <button
                          type="button"
                          className="secondary"
                          disabled={remainingPieces(plan, line) <= 0}
                          onClick={() => onDraft(line)}
                        >
                          {t("Create package draft")} ·{" "}
                          {remainingPieces(plan, line)} {t("pieces available")}
                        </button>
                      )}
                  </article>
                ))}
              </div>
              {error && (
                <p className="form-error" role="alert">
                  {t(error)}
                </p>
              )}
            </div>
            <footer className="package-form-footer">
              <button type="button" className="text-button" onClick={onRestore}>
                {t("Restore JSON plan")}
              </button>
              {showSaved ? (
                <button type="button" className="primary" onClick={onClose}>
                  {t("Back to cargo")}
                </button>
              ) : (
                <button
                  type="submit"
                  className="primary"
                  disabled={loading || !validLines.length || errors > 0}
                >
                  {t("Confirm order import")}
                </button>
              )}
            </footer>
          </>
        )}
      </form>
    </dialog>
  );
}
