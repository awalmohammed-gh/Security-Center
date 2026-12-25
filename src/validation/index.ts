import { z } from "zod";

/** Input rules shared by forms and services, so both reject the same things. */

export const reasonSchema = z
  .string()
  .trim()
  .min(8, "Give a reason of at least 8 characters. It is kept in the audit log.")
  .max(500, "Keep the reason under 500 characters.");

export const noteSchema = z
  .string()
  .trim()
  .min(1, "Write a note before saving.")
  .max(4000, "Keep the note under 4,000 characters.");

/** One IPv6 address has many spellings. Keep a single one, so duplicates are recognised. */
const canonicalIp = (ip: string) => (ip.includes(":") ? new URL(`http://[${ip}]/`).hostname.slice(1, -1) : ip);

export const ipSchema = z
  .string()
  .trim()
  .pipe(
    z.union([z.ipv4(), z.ipv6()], {
      error: "Enter a valid IPv4 or IPv6 address, for example 203.0.113.24.",
    }),
  )
  .transform(canonicalIp);

export const signInSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter the email address of your account.")),
  password: z.string().min(1, "Enter your password."),
});

export const resetSchema = signInSchema.pick({ email: true });

export const secondFactorSchema = {
  authenticator: z
    .string()
    .transform((code) => code.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "Enter the 6 digits from your authenticator app.")),
  recovery_code: z
    .string()
    .transform((code) => code.replace(/\s/g, "").toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/, "Recovery codes look like ABCD-1234.")),
};

const MAX_RESTRICTION_MINUTES = 30 * 24 * 60;

export const incidentTitleSchema = z
  .string()
  .trim()
  .min(8, "Give a title of at least 8 characters.")
  .max(120, "Keep the title under 120 characters.");

export const suspensionSchema = z.object({
  applicationId: z.string().min(1, "Choose the application this applies to."),
  accountId: z.string().min(1, "Choose an account."),
  reason: reasonSchema,
  durationMinutes: z
    .number()
    .int()
    .min(15, "The shortest suspension is 15 minutes.")
    .max(MAX_RESTRICTION_MINUTES, "The longest suspension is 30 days."),
  incidentId: z.string().optional(),
});

export const restrictionSchema = z.object({
  applicationId: z.string().min(1, "Choose the application this applies to."),
  ip: ipSchema,
  type: z.enum(["block", "rate_limit"]),
  reason: reasonSchema,
  durationMinutes: z
    .number()
    .int()
    .min(5, "The shortest restriction is 5 minutes.")
    .max(MAX_RESTRICTION_MINUTES, "The longest restriction is 30 days."),
  incidentId: z.string().optional(),
});

/** Flattens a Zod error to `{ field: firstMessage }` for form display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    out[key] ??= issue.message;
  }
  return out;
}
