import { afterEach, expect, it, vi } from "vitest";
import { randomId } from "./randomId";

afterEach(() => vi.unstubAllGlobals());

it("creates a random identifier when HTTP exposes getRandomValues without randomUUID", () => {
  vi.stubGlobal("crypto", {
    getRandomValues(bytes: Uint8Array) {
      return bytes.fill(0xab);
    },
  });
  expect(randomId()).toBe("ab".repeat(16));
});
