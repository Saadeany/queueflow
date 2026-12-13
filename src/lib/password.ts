import { z } from "zod";

/** Shared by the client forms and the server routes so both enforce the same rules. */
export const passwordRules = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(200, "Use at most 200 characters.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a number.");
