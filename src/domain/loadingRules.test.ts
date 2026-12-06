import { expect, it } from "vitest";
import { loadingRuleWarnings } from "./loadingRules";
import { createSeed } from "./seed";
import { parsePlan } from "./storage";

it("flags configured SKUs above deck only when loaded", () => {
  const plan = createSeed();
  const mesh = { ...plan.cargo[0], status: "loaded" as const, productCode: "Mesh-01", y: 0.5 };
  const codes = (cargo: typeof plan.cargo) =>
    loadingRuleWarnings({ ...plan, deckOnlySkus: " mesh-01 , other ", cargo }).map(issue => issue.code);
  expect(codes([mesh])).toEqual(["deck-only"]);
  expect(codes([{ ...mesh, y: 0 }])).toEqual([]);
  expect(codes([{ ...mesh, status: "staged" }])).toEqual([]);
  expect(codes([{ ...mesh, productCode: "Mesh-010" }])).toEqual([]);
});

it("preserves optional deck rules and rejects invalid settings", () => {
  const plan = createSeed();
  expect(parsePlan(JSON.stringify(plan)).deckOnlySkus).toBeUndefined();
  expect(parsePlan(JSON.stringify({ ...plan, deckOnlySkus: "MESH" })).deckOnlySkus).toBe("MESH");
  expect(() => parsePlan(JSON.stringify({ ...plan, deckOnlySkus: true }))).toThrow();
});
