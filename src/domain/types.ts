import type { OrderLine } from "./orderImport";
import type { PackingMaterial } from "./packingMaterial";

export type LotId = string;
export type CargoKind = "timber" | "plywood" | "custom";
export interface Vehicle {
  name: string;
  plate: string;
  brand: string;
  color: string;
  logo: string;
  length: number;
  width: number;
  deckHeight: number;
  cabHeight: number;
  maxHeight: number;
  payloadKg: number | null;
  crane: boolean;
}
export interface PackageSize {
  length: number;
  width: number;
  height: number;
}
export interface PackagePieceGroup extends PackageSize {
  name: string;
  quantity: number;
  orderLineId?: string;
}
export interface PackageComposition {
  /** Layers from bottom to top, groups from left to right. Dimensions in metres. */
  layers: PackagePieceGroup[][];
  /** Measured envelope above the separate bearers. */
  measured?: PackageSize;
}
export interface Cargo {
  id: string;
  name: string;
  lot: LotId;
  kind: CargoKind;
  length: number;
  width: number;
  height: number;
  quantity: number;
  unitWidth: number;
  unitHeight: number;
  perLayer: number;
  bearerHeight: number;
  bearerCount: number;
  bearerWidth: number;
  bearerDirection?: "across" | "along";
  x: number;
  z: number;
  y: number;
  rotated: boolean;
  status: "loaded" | "staged" | "unloaded";
  weightKg: number | null;
  estimatedKg: number | null;
  note: string;
  hidden?: boolean;
  yardX?: number;
  yardZ?: number;
  productCode?: string;
  orderLineId?: string;
  packingMaterial?: PackingMaterial;
  /** Timber pieces per centered layer, from bottom to top. */
  layerCounts?: number[];
  composition?: PackageComposition;
}
export interface Lot {
  id: LotId;
  /** Explicitly shared delivery visit. Order and cargo IDs stay independent. */
  stopId?: string;
  name: string;
  address: string;
  note: string;
  orderRef?: string;
  customerName?: string;
}
export interface Plan {
  schema: 1;
  title: string;
  vehicle: Vehicle;
  cargo: Cargo[];
  orderLines?: OrderLine[];
  balanceTargetPct?: number;
  deckOnlySkus?: string;
  lots: Lot[];
  note: string;
}
export interface Warning {
  code: string;
  level: "error" | "warning" | "info";
  title: string;
  detail: string;
  cargoId?: string;
}
export type View = "perspective" | "top" | "rear" | "side";
