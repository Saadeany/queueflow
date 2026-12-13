import { describe, expect, it } from "vitest";
import { inviteEmail, resetEmail } from "@/lib/server/email-templates";

describe("email templates", () => {
  const invite = inviteEmail({
    to: "new@example.com",
    name: 'Eve <script>alert(1)</script>',
    inviter: "Layla\r\nBcc: evil@example.com",
    business: "Fish & Chips",
    role: "Cashier",
    url: "https://app.example.com/invite/abc123",
    days: 7,
  });

  it("escapes user-controlled values in the HTML body", () => {
    expect(invite.html).not.toContain("<script>");
    expect(invite.html).toContain("&lt;script&gt;");
    expect(invite.html).toContain("Fish &amp; Chips");
  });

  it("cannot be used for header injection through the subject", () => {
    expect(invite.subject).not.toMatch(/[\r\n]/);
  });

  it("puts the link in both the text and HTML versions", () => {
    expect(invite.text).toContain("https://app.example.com/invite/abc123");
    expect(invite.html).toContain('href="https://app.example.com/invite/abc123"');
    expect(invite.text).toContain("7 days");
  });

  it("builds the reset email with its expiry", () => {
    const r = resetEmail({ to: "a@b.co", name: "Sam", url: "https://app.example.com/reset-password?token=t", minutes: 30 });
    expect(r.subject).toBe("Reset your QueueFlow password");
    expect(r.text).toContain("30 minutes");
    expect(r.html).toContain("reset-password?token=t");
  });
});
