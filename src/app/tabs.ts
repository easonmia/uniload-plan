import { Truck, Package, Move, MapPin, ShieldCheck } from "lucide-react";
export type WorkspaceTab =
  | "vehicle"
  | "cargo"
  | "inspector"
  | "delivery"
  | "checks";
export const workspaceTabs = [
  { id: "vehicle", icon: Truck, label: "车辆" },
  { id: "cargo", icon: Package, label: "货物" },
  { id: "inspector", icon: Move, label: "定位" },
  { id: "delivery", icon: MapPin, label: "配送" },
  { id: "checks", icon: ShieldCheck, label: "检查" },
] as const;
