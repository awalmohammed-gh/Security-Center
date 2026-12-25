import { expect, it } from "vitest";
import { returnPath } from "./return-path";

const next = (value: string) => returnPath(`?next=${encodeURIComponent(value)}`);

it("returns to a page of the console", () => {
  expect(next("/incidents?status=open")).toBe("/incidents?status=open");
  expect(returnPath("")).toBe("/dashboard");
});

it("never leads to another site or back to the sign-in", () => {
  const hostile = [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
    "evil.example",
    "http://[",
    "/login",
    "/mfa?next=/login",
  ];
  for (const value of hostile) expect(next(value), value).toBe("/dashboard");
});
