import { expect, it, vi } from "vitest";
import { readPackingDefaults, savePackingDefaults } from "./packingPreferences";

it("restores confirmed values and recovers from malformed browser storage", () => {
  let stored = '{"maxWidthMm":1200,"maxHeightMm":100,"bearerMm":150}';
  const storage = {
    getItem: vi.fn(() => stored),
    setItem: vi.fn((_key: string, value: string) => {
      stored = value;
    }),
  };
  expect(readPackingDefaults(storage)).toEqual({
    maxWidthMm: 1200,
    maxHeightMm: 600,
    bearerMm: 150,
  });
  const confirmed = { maxWidthMm: 1100, maxHeightMm: 740, bearerMm: 90 };
  expect(savePackingDefaults(confirmed, storage)).toBe(true);
  expect(readPackingDefaults(storage)).toEqual(confirmed);
  expect(savePackingDefaults({ ...confirmed, maxWidthMm: 1300 }, storage)).toBe(
    false,
  );
  expect(readPackingDefaults(storage)).toEqual(confirmed);
});
