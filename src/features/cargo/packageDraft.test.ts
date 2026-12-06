import { expect, it } from "vitest";
import { createPackageDraft, packageFromDraft } from "./usePackageDraft";
import { filterPackages } from "./filterPackages";
import { createSeed } from "../../domain/seed";
it("creates true-size timber and plywood packs, including metadata and measured mass", () => {
  const draft = {
    ...createPackageDraft(),
    productCode: " SKU-X ",
    weightKg: 1000,
  };
  const timber = packageFromDraft(draft, "lot1", "test");
  expect(timber).toMatchObject({
    length: 6,
    width: 0.8,
    height: 0.65,
    bearerHeight: 0.15,
    quantity: 104,
    weightKg: 1000,
    productCode: "SKU-X",
    status: "staged",
  });
  expect(
    packageFromDraft(
      {
        ...draft,
        kind: "plywood",
        length: 2.4,
        unitW: 1200,
        unitH: 17,
        quantity: 5,
        perLayer: 1,
      },
      "lot1",
      "ply",
    ),
  ).toMatchObject({ width: 1.2, height: 0.085 });
  expect(() =>
    packageFromDraft({ ...draft, perLayer: 0 }, "lot1", "bad"),
  ).toThrow();
});
it("searches order, customer, SKU and package while keeping status filters independent", () => {
  const p = createSeed();
  p.lots[0].customerName = "North Builder";
  p.lots[0].orderRef = "SO-X";
  p.cargo[0].productCode = "SKU-ABC";
  expect(filterPackages(p, "sku-abc", "", "all").map((c) => c.id)).toEqual([
    "L1-A",
  ]);
  expect(filterPackages(p, "north", "", "all")).toHaveLength(2);
  expect(filterPackages(p, "SO-X", "lot2", "all")).toHaveLength(0);
  expect(filterPackages(p, "", "", "staged")).toHaveLength(0);
});
it("creates non-rectangular timber using layer totals rather than a filled bounding box", () => {
  const pack = packageFromDraft(
    {
      ...createPackageDraft(),
      quantity: 999,
      layerCounts: [8, 8, 8, 8, 8, 8, 6, 6],
    },
    "lot1",
    "sixty",
  );
  expect(pack).toMatchObject({
    quantity: 60,
    width: 0.8,
    height: 0.4,
    estimatedKg: 900,
    layerCounts: [8, 8, 8, 8, 8, 8, 6, 6],
  });
  expect(() =>
    packageFromDraft(
      { ...createPackageDraft(), layerCounts: [0] },
      "lot1",
      "bad",
    ),
  ).toThrow();
});
it("retains entered measured mass when a dimension blurs unchanged or changes display units", async () => {
  const { patchPackageDraft } = await import("./usePackageDraft");
  const draft = { ...createPackageDraft(), weightKg: 1000 };
  expect(patchPackageDraft(draft, { length: 6 })).toBe(draft);
  expect(patchPackageDraft(draft, { unitW: 100.00000000000001 })).toBe(draft);
  expect(patchPackageDraft(draft, { length: 5 }).weightKg).toBeNull();
});
