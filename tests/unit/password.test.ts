import { describe, expect, it } from "vitest";
import { passwordRules } from "@/lib/password";

describe("passwordRules", () => {
  it("accepts a strong password", () => {
    expect(passwordRules.safeParse("Correct-horse-9").success).toBe(true);
  });
  it.each([
    ["too short", "Abcdefg1", "at least 10"],
    ["no uppercase letter", "abcdefghij1", "uppercase"],
    ["no number", "Abcdefghijk", "number"],
    ["too long", "A1" + "x".repeat(200), "at most 200"],
  ])("rejects a password that is %s", (_name, pw, message) => {
    const r = passwordRules.safeParse(pw);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message).join(" ")).toContain(message);
  });
});
