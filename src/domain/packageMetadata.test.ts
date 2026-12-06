import { expect, it } from "vitest";
import { createSeed } from "./seed";
import { parsePlan } from "./storage";
it("round-trips optional metadata and existing package state without a schema change", () => {
  const p = createSeed();
  expect(parsePlan(JSON.stringify(p))).toEqual(p);
  p.cargo[0] = {
    ...p.cargo[0],
    productCode: "SKU-A",
    hidden: true,
    yardX: -10,
    yardZ: 3,
    note: "Keep note",
  };
  p.lots[0] = { ...p.lots[0], customerName: "Client A", orderRef: "SO-1" };
  expect(parsePlan(JSON.stringify(p))).toEqual(p);
});
it("rejects invalid metadata instead of silently accepting corrupted customer data", () => {
  for (const value of [42, "x".repeat(101), null]) {
    const p = createSeed();
    Object.assign(p.cargo[0], { productCode: value });
    expect(() => parsePlan(JSON.stringify(p))).toThrow();
  }
  for (const value of [42, "x".repeat(201), null]) {
    const p = createSeed();
    Object.assign(p.lots[0], { customerName: value });
    expect(() => parsePlan(JSON.stringify(p))).toThrow();
  }
});
it("normalizes whitespace-only optional fields on import without touching customer notes", () => {
  const p = createSeed();
  p.cargo[0].productCode = "  ";
  p.lots[0].customerName = "  Client A  ";
  p.cargo[0].note = "  keep these spaces  ";
  const result = parsePlan(JSON.stringify(p));
  expect(result.cargo[0].productCode).toBeUndefined();
  expect(result.lots[0].customerName).toBe("Client A");
  expect(result.cargo[0].note).toBe("  keep these spaces  ");
});
