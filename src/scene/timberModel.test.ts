import { expect, it } from "vitest";
import * as T from "three";
import { buildTimberProfile } from "./timberModel";
import { createSeed } from "../domain/seed";
it("leaves the upper shoulders empty while retaining real full-width lower layers", () => {
  const cargo = {
    ...createSeed().cargo[0],
    quantity: 60,
    width: 0.8,
    height: 0.4,
    layerCounts: [8, 8, 8, 8, 8, 8, 6, 6],
  };
  const model = buildTimberProfile(cargo, "#ccaa77", "#225544");
  model.updateMatrixWorld(true);
  const solids = model.children.filter((child) => child instanceof T.Mesh);
  expect(solids).toHaveLength(8);
  const ray = (x: number, y: number) =>
    new T.Raycaster(
      new T.Vector3(x, y, -10),
      new T.Vector3(0, 0, 1),
    ).intersectObjects(solids);
  expect(ray(0.35, 0.525)).toHaveLength(0);
  expect(ray(0.25, 0.525).length).toBeGreaterThan(0);
  expect(ray(0.35, 0.175).length).toBeGreaterThan(0);
});
