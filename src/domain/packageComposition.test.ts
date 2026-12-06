import { expect, it } from "vitest";
import { compositionFacts, compositionFromPieces } from "./packageComposition";
import { createSeed } from "./seed";
import { parsePlan } from "./storage";
import { suggestPlacement, supportRatio, validatePlacement } from "./geometry";
import { prepareCargoEdit } from "./cargoEdit";
import {
  packageFromDraft,
  createPackageDraft,
} from "../features/cargo/usePackageDraft";
import type { PackageComposition } from "./types";

const composition: PackageComposition = {
  layers: [
    [
      { name: "Long", quantity: 2, length: 6, width: 0.1, height: 0.05 },
      { name: "Short", quantity: 1, length: 3, width: 0.2, height: 0.1 },
    ],
  ],
};

it("derives material volume separately from space reserved on the truck", () => {
  const pack = {
    ...composition,
    measured: { length: 6.1, width: 0.5, height: 0.15 },
  };
  expect(compositionFacts(pack)).toMatchObject({
    quantity: 3,
    materialVolume: 0.12,
    minimum: { length: 6, width: 0.4, height: 0.1 },
    size: pack.measured,
  });
  expect(() =>
    compositionFacts({ ...pack, measured: { ...pack.measured, length: 5.9 } }),
  ).toThrow();
  expect(() => compositionFacts({ layers: [[]] })).toThrow();
});

it("round-trips composed packages and rejects contradictory saved dimensions", () => {
  const cargo = packageFromDraft(
    { ...createPackageDraft(), composition },
    "lot1",
    "mixed",
  );
  expect(cargo).toMatchObject({
    length: 6,
    width: 0.4,
    height: 0.1,
    quantity: 3,
    estimatedKg: null,
  });
  const plan = { ...createSeed(), cargo: [{ ...cargo, weightKg: 500 }] };
  expect(parsePlan(JSON.stringify(plan))).toEqual(plan);
  expect(() =>
    parsePlan(JSON.stringify({ ...plan, cargo: [{ ...cargo, quantity: 4 }] })),
  ).toThrow();
  const next = {
    ...cargo,
    weightKg: 500,
    composition: {
      layers: [
        [{ ...composition.layers[0][0], length: 5 }, composition.layers[0][1]],
      ],
    },
    length: 5,
  };
  expect(prepareCargoEdit(plan, next).weightKg).toBeNull();
});

it("credits only actual top faces, even after rotation", () => {
  const cargo = {
    ...packageFromDraft(
      { ...createPackageDraft(), composition },
      "lot1",
      "mixed",
    ),
    status: "loaded" as const,
    x: 0,
    y: 0,
    z: 0,
  };
  const above = {
    ...createSeed().cargo[0],
    x: 0,
    z: 0,
    y: 0.25,
    length: 6,
    width: 0.4,
  };
  expect(supportRatio(above, [cargo])).toBeCloseTo(0.25);
  const padded = {
    ...cargo,
    height: 0.15,
    composition: {
      ...composition,
      measured: { length: 6, width: 0.4, height: 0.15 },
    },
  };
  expect(supportRatio({ ...above, y: 0.3 }, [padded])).toBe(0);
  expect(
    supportRatio({ ...above, width: 6, length: 0.4 }, [
      { ...cargo, rotated: true },
    ]),
  ).toBeCloseTo(0.25);
});

it("keeps existing envelope clearance when converting an existing pack", () => {
  const existing = { length: 6.1, width: 0.5, height: 0.2 };
  const converted = compositionFromPieces(
    composition.layers[0][0],
    2,
    undefined,
    existing,
  );
  expect(compositionFacts(converted).size).toEqual(existing);
});

it("rejects a pack suspended over clearance and finds a real centered support face", () => {
  const plan = createSeed();
  const make = (
    id: string,
    length: number,
    width: number,
    height: number,
    composition?: PackageComposition,
  ) => ({
    ...plan.cargo[0],
    id,
    x: 0,
    y: 0,
    z: 0,
    length,
    width,
    height,
    bearerHeight: 0,
    composition,
  });
  const base = make("edge", 2, 0.2, 0.2);
  const piece = {
    name: "Piece",
    quantity: 1,
    length: 0.5,
    width: 0.2,
    height: 0.2,
  };
  const upper = {
    ...make("upper", 2, 2, 0.2, {
      layers: [[piece]],
      measured: { length: 2, width: 2, height: 0.2 },
    }),
    y: 0.2,
  };
  expect(supportRatio(upper, [base])).toBe(0);
  expect(validatePlacement(upper, [base], plan.vehicle)).toBeTruthy();

  const bottom = make("stack", 2, 2, 0.2, {
    layers: [
      [{ ...piece, length: 2, width: 2, height: 0.1 }],
      [{ ...piece, width: 0.5, height: 0.1 }],
    ],
  });
  const small = make("small", 0.5, 0.5, 0.1);
  expect(
    suggestPlacement(small, [bottom], { ...plan.vehicle, width: 2, length: 2 }),
  ).toMatchObject({ x: 0.75, z: 0.75, y: 0.2 });
});
