import { expect, it } from "vitest";
import { createSeed } from "./seed";
import { prepareCargoEdit } from "./cargoEdit";
import { timberLayerFacts } from "./timberLayers";
it("blocks changing a loaded profile below other cargo even when the outer size is unchanged", () => {
  const p = createSeed(),
    counts = [8, 8, 6, 6],
    f = timberLayerFacts(counts, 0.1, 0.05, 6);
  const old = { ...p.cargo[0], ...f, layerCounts: counts, x: 0, z: 0, y: 0 };
  p.cargo = [old, { ...p.cargo[1], x: 0, z: 0, y: 0.35 }];
  expect(() =>
    prepareCargoEdit(p, { ...old, layerCounts: [8, 7, 7, 6] }),
  ).toThrow("上层");
  expect(
    prepareCargoEdit(p, { ...old, name: "New product", note: "Updated" }),
  ).toMatchObject({ name: "New product", note: "Updated" });
});
it("invalidates old measured mass on physical edits but keeps explicitly reconfirmed mass", () => {
  const p = createSeed(),
    old = { ...p.cargo[0], status: "staged" as const, weightKg: 1000 };
  p.cargo = [old];
  const counts = [8, 8, 8, 8, 8, 8, 6, 6],
    f = timberLayerFacts(counts, 0.1, 0.05, 6),
    next = { ...old, ...f, layerCounts: counts };
  expect(prepareCargoEdit(p, next)).toMatchObject({
    weightKg: null,
    estimatedKg: 900,
    quantity: 60,
  });
  expect(
    prepareCargoEdit(
      p,
      { ...next, weightKg: 1000 },
      { weightReconfirmed: true },
    ).weightKg,
  ).toBe(1000);
  expect(prepareCargoEdit(p, { ...old, productCode: "SKU" }).weightKg).toBe(
    1000,
  );
  expect(() => prepareCargoEdit(p, { ...next, quantity: 59 })).toThrow();
});
it("keeps mass and draft identity on unchanged blur or equivalent unit conversion", async () => {
  const { patchCargoDraft } = await import("./cargoEdit");
  const c = { ...createSeed().cargo[0], weightKg: 1000 };
  expect(patchCargoDraft(c, { length: c.length })).toBe(c);
  expect(patchCargoDraft(c, { unitWidth: 0.10000000000000002 })).toBe(c);
  expect(patchCargoDraft(c, { length: 5 }).weightKg).toBeNull();
});
