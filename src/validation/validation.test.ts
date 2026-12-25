import { describe, expect, it } from "vitest";
import { fieldErrors, ipSchema, noteSchema, reasonSchema, restrictionSchema } from ".";

describe("validation", () => {
  it("accepts real addresses and refuses everything else", () => {
    for (const ip of ["203.0.113.24", "2001:db8::1"]) expect(ipSchema.safeParse(ip).success, ip).toBe(true);
    for (const ip of ["", "203.0.113", "203.0.113.256", "203.0.113.0/24", "localhost", "203.0.113.24; drop"]) {
      expect(ipSchema.safeParse(ip).success, ip).toBe(false);
    }
  });

  it("writes an IPv6 address one way, so duplicates are recognised", () => {
    expect(ipSchema.parse("2001:0DB8:0:0:0:0:0:0001")).toBe("2001:db8::1");
    expect(ipSchema.parse(" 203.0.113.24 ")).toBe("203.0.113.24");
  });

  it("trims before measuring", () => {
    expect(reasonSchema.safeParse("   short    ").success).toBe(false);
    expect(noteSchema.safeParse("     ").success).toBe(false);
    expect(reasonSchema.parse("  Confirmed with the owner ")).toBe("Confirmed with the owner");
  });

  it("names the first problem of each field", () => {
    const result = restrictionSchema.safeParse({
      applicationId: "",
      ip: "nonsense",
      type: "block",
      reason: "",
      durationMinutes: 1,
    });
    expect(fieldErrors(result.error!)).toEqual({
      applicationId: "Choose the application this applies to.",
      ip: "Enter a valid IPv4 or IPv6 address, for example 203.0.113.24.",
      reason: "Give a reason of at least 8 characters. It is kept in the audit log.",
      durationMinutes: "The shortest restriction is 5 minutes.",
    });
  });
});
