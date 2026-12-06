import { describe, expect, it } from "vitest";
import { createSeed } from "../domain/seed";
import { commitHistory, redoHistory, undoHistory } from "./history";
import type { PlanHistory } from "./history";

const start = (): PlanHistory => ({
  past: [],
  present: createSeed(),
  future: [],
});
describe("plan history", () => {
  it("keeps the last 50 commits without mutating the original", () => {
    const original = start();
    let h = original;
    for (let i = 0; i < 51; i++)
      h = commitHistory(h, { ...h.present, title: String(i) });
    expect(h.past).toHaveLength(50);
    expect(original.past).toHaveLength(0);
    expect(h.past[0].title).toBe("0");
  });
  it("restores complete plans and clears redo on a new edit", () => {
    const h = start();
    h.present.cargo[0] = {
      ...h.present.cargo[0],
      hidden: true,
      yardX: -8,
      note: "Customer instruction",
    };
    const changed = commitHistory(h, { ...h.present, cargo: [] });
    const undone = undoHistory(changed);
    expect(undone.present).toEqual(h.present);
    expect(redoHistory(undone).present.cargo).toEqual([]);
    expect(
      commitHistory(undone, { ...h.present, title: "New edit" }).future,
    ).toEqual([]);
    expect(undoHistory(h)).toBe(h);
    expect(redoHistory(h)).toBe(h);
  });
});
