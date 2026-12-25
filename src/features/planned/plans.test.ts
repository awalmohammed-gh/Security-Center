import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { NAVIGATION } from "@/features/shell/navigation";
import { PLANS } from "./plans";

it("every entry of the navigation leads to a page", () => {
  const paths = NAVIGATION.flatMap(({ items }) => items.map(({ path }) => path as string));
  expect(new Set(paths).size).toBe(paths.length);
  for (const path of paths) expect(existsSync(`src/app/(console)${path}/page.tsx`), path).toBe(true);
  expect(Object.keys(PLANS).filter((path) => !paths.includes(path))).toEqual([]);
});
