import { expect, it } from "vitest";
import { timberLayerFacts, timberSupportRect } from "./timberLayers";
import { createSeed } from "./seed";
import { parsePlan } from "./storage";
import { supportRatio, suggestPlacement } from "./geometry";
const counts = [8, 8, 8, 8, 8, 8, 6, 6];
const profiled = () => ({
  ...createSeed().cargo[0],
  layerCounts: counts,
  quantity: 60,
  perLayer: 8,
  width: 0.8,
  height: 0.4,
  unitWidth: 0.1,
  unitHeight: 0.05,
});
it("derives exact piece totals, outer envelope and material volume from bottom-to-top counts", () => {
  expect(timberLayerFacts(counts, 0.1, 0.05, 6)).toMatchObject({
    quantity: 60,
    width: 0.8,
    height: 0.4,
    volume: 1.8,
  });
  expect(timberLayerFacts([8, 8, 8, 8, 6, 6], 0.1, 0.05, 6).quantity).toBe(44);
  for (const bad of [[], [0], [1.5], [NaN], Array(101).fill(1), [1001]])
    expect(() => timberLayerFacts(bad, 0.1, 0.05, 6)).toThrow();
});
it("round-trips optional layers and rejects mismatched count/dimensions without changing old plans", () => {
  const p = createSeed();
  expect(parsePlan(JSON.stringify(p))).toEqual(p);
  p.cargo[0] = profiled();
  expect(parsePlan(JSON.stringify(p)).cargo[0].layerCounts).toEqual(counts);
  for (const patch of [
    { quantity: 61 },
    { height: 0.8 },
    { width: 0.9 },
    { kind: "plywood" },
    { layerCounts: [0] },
  ]) {
    expect(() =>
      parsePlan(JSON.stringify({ ...p, cargo: [{ ...profiled(), ...patch }] })),
    ).toThrow();
  }
});
it("uses the narrow real top for support in both orientations and finds centered candidates", () => {
  const p = createSeed(),
    lower = { ...profiled(), x: 0, z: 0, y: 0 };
  const upper = { ...p.cargo[1], width: 0.8, height: 0.2, x: 0, z: 0, y: 0.55 };
  expect(supportRatio(upper, [lower])).toBeCloseTo(0.75);
  expect(timberSupportRect(lower, "top")).toMatchObject({
    x: 0.1,
    width: 0.6,
    length: 6,
  });
  const rotated = { ...lower, rotated: true };
  expect(timberSupportRect(rotated, "top")).toMatchObject({
    z: 0.1,
    width: 6,
    length: 0.6,
  });
  const narrow = { ...upper, width: 0.6 };
  const candidate = suggestPlacement(narrow, [lower], {
    ...p.vehicle,
    length: 6,
    width: 0.8,
  });
  expect(candidate).toMatchObject({ x: 0.1, y: 0.55, rotated: false });
});
it("does not silently truncate an existing uniform pack when enabling layer editing", async () => {
  const { uniformTimberLayers } = await import("./timberLayers");
  expect(uniformTimberLayers(60, 8)).toEqual([8, 8, 8, 8, 8, 8, 8, 4]);
  expect(() => uniformTimberLayers(104, 1)).toThrow("100");
  expect(() => uniformTimberLayers(104, 1001)).toThrow();
  expect(uniformTimberLayers(104, 8).reduce((a, b) => a + b, 0)).toBe(104);
});
