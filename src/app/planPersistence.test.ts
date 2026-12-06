import { expect, it } from "vitest";
import { readSavedPlan, savePlan, BACKUP_KEY } from "./planPersistence";
import { STORAGE_KEY } from "../domain/storage";
import { createSeed } from "../domain/seed";
function storage(initial: string) {
  const data = new Map([[STORAGE_KEY, initial]]);
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}
it("backs up the original raw plan once before edits, even when backup writes fail", () => {
  const raw = JSON.stringify(createSeed()),
    store = storage(raw);
  expect(readSavedPlan(store).plan).toEqual(createSeed());
  expect(store.data.get(BACKUP_KEY)).toBe(raw);
  store.data.set(
    STORAGE_KEY,
    JSON.stringify({ ...createSeed(), title: "New" }),
  );
  readSavedPlan(store);
  expect(store.data.get(BACKUP_KEY)).toBe(raw);
  expect(
    readSavedPlan({
      ...store,
      setItem: () => {
        throw Error("quota");
      },
    }).plan.title,
  ).toBe("New");
});
it("does not overwrite unreadable saved data with a seed during automatic persistence", () => {
  const store = storage("broken-json"),
    result = readSavedPlan(store);
  expect(result.blocked).toBe(true);
  expect(savePlan(store, result.plan, result.blocked)).toBe(false);
  expect(store.data.get(STORAGE_KEY)).toBe("broken-json");
});
