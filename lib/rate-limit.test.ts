import { expect, test } from "vitest";
import { createLimiter } from "./rate-limit";

test("limits one visitor without blocking another", () => {
  const limit = createLimiter(2, 10);
  expect([limit("a", 0), limit("a", 0)]).toEqual([0, 0]);
  expect(limit("a", 15_000)).toBe(45);
  expect(limit("b", 15_000)).toBe(0);
});

test("caps all visitors together", () => {
  const limit = createLimiter(2, 3);
  expect(["a", "b", "c"].map((v) => limit(v, 0))).toEqual([0, 0, 0]);
  expect(limit("d", 0)).toBe(60);
});

test("allows requests again after a minute", () => {
  const limit = createLimiter(1, 1);
  expect(limit("a", 0)).toBe(0);
  expect(limit("a", 59_999)).toBe(1);
  expect(limit("a", 60_000)).toBe(0);
});
