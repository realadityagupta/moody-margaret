import { expect, test } from "vitest";
import { passwordMatches } from "./password";

const basic = (login: string) => `Basic ${Buffer.from(login).toString("base64")}`;

test("accepts the right password with any username", () => {
  expect(passwordMatches(basic("sam:tea:and-toast"), "tea:and-toast")).toBe(true);
  expect(passwordMatches(basic(":tea"), "tea")).toBe(true);
});

test("rejects wrong, missing and malformed sign-ins", () => {
  for (const header of [null, "", "Basic", "Bearer tea", basic("tea"), basic("sam:"), basic("sam:Tea"), basic("sam:tea ")]) expect(passwordMatches(header, "tea")).toBe(false);
  expect(passwordMatches(basic("sam:"), "")).toBe(false);
});
