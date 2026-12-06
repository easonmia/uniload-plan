export type PackingMaterial = "timber" | "boards" | "plaster" | "cement" | "small" | "other" | "unknown";

export const packingMaterials: Record<PackingMaterial, string> = {
  timber: "Timber",
  boards: "Plywood and boards",
  plaster: "GIB and plasterboard",
  cement: "Fibre cement boards",
  small: "Showroom or small items",
  other: "Other items confirmed compatible",
  unknown: "Material to confirm",
};

export function inferPackingMaterial(name: string): PackingMaterial {
  if (/\b(gib|plasterboard|wallboard)\b/i.test(name)) return "plaster";
  if (/\b(hardie|hardiflex|villaboard|fibre cement|fiber cement|cement board)\b/i.test(name)) return "cement";
  if (/plywood|plyfloor|eziply|ecoply/i.test(name)) return "boards";
  if (/\b(timber|decking|palings?|fence rail|fence post|pine|moulding|d4s|radiata)\b/i.test(name)) return "timber";
  if (/\b(showroom|hardware|nurajack|small items)\b/i.test(name)) return "small";
  return "unknown";
}

export function isSheetMaterial(material: PackingMaterial) {
  return material === "boards" || material === "plaster" || material === "cement";
}
