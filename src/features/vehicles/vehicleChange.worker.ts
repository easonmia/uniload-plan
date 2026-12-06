import { previewVehicleChange } from "../../domain/vehicleChange";
import type { Plan, Vehicle } from "../../domain/types";

self.onmessage = (event: MessageEvent<{ plan: Plan; vehicle: Vehicle }>) => {
  const { plan, vehicle } = event.data;
  self.postMessage(previewVehicleChange(plan, vehicle));
};
