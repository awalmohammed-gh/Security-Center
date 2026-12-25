import { expect, it } from "vitest";
import { toCsv } from "./csv";

it("keeps commas, quotes and line breaks inside their value", () => {
  expect(toCsv(["Name", "Count"], [['A, "B"\nC', 3]])).toBe('Name,Count\r\n"A, ""B""\nC",3\r\n');
});

it("never lets a spreadsheet run text as a formula", () => {
  for (const text of ["=1+1", "+1", "-1", "@SUM(A1)", "  =1", "\t=1"]) {
    expect(toCsv(["x"], [[text]]).split("\r\n")[1]).toBe(`'${text}`);
  }
  expect(toCsv(["x"], [[-5]])).toBe("x\r\n-5\r\n");
});
