import { unzipSync } from "fflate";

const rowsError =
  "Use a non-empty workbook with up to 1,000 rows and 60 columns per sheet.";
export const workbookLimitsError =
  "This workbook expands beyond the supported import size.";

export function checkWorkbookBounds(buffer: ArrayBuffer) {
  let expanded = 0;
  let entries = 0;
  const files = unzipSync(new Uint8Array(buffer), {
    filter(entry) {
      expanded += entry.originalSize;
      if (++entries > 250 || expanded > 8_000_000)
        throw new Error(workbookLimitsError);
      return entry.name.endsWith(".xml");
    },
  });
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const parser = new DOMParser();
  let worksheets = 0;
  for (const data of Object.values(files)) {
    const xml = decoder.decode(data);
    if (/<!DOCTYPE/i.test(xml)) throw new Error("Unsupported workbook XML.");
    const doc = parser.parseFromString(xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length)
      throw new Error("Invalid workbook XML.");
    if (doc.documentElement.localName !== "worksheet") continue;
    if (++worksheets > 20) throw new Error(workbookLimitsError);
    for (const row of Array.from(doc.getElementsByTagNameNS("*", "row"))) {
      const reference = row.getAttribute("r");
      if (
        reference !== null &&
        (!/^[1-9][0-9]{0,3}$/.test(reference) || Number(reference) > 1000)
      )
        throw new Error(rowsError);
    }
    for (const cell of Array.from(doc.getElementsByTagNameNS("*", "c"))) {
      const ref = cell.getAttribute("r");
      if (ref === null) continue;
      const match = /^([A-Z]{1,2})([1-9][0-9]{0,3})$/.exec(ref);
      if (!match || Number(match[2]) > 1000) throw new Error(rowsError);
      const column = [...match[1]].reduce(
        (n, letter) => n * 26 + letter.charCodeAt(0) - 64,
        0,
      );
      if (column > 60) throw new Error(rowsError);
    }
    if (doc.getElementsByTagNameNS("*", "row").length > 1000)
      throw new Error(rowsError);
  }
}
