import type { Mail } from "./email";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

function layout(opts: { heading: string; paragraphs: string[]; button: string; url: string; footer: string }) {
  const paras = opts.paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#17212b">${p}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f7f8fa;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="480" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px">
<tr><td style="padding:28px">
<p style="margin:0 0 18px;font-size:16px;font-weight:700;color:#0f766e">QueueFlow</p>
<h1 style="margin:0 0 16px;font-size:20px;color:#17212b">${opts.heading}</h1>
${paras}
<p style="margin:22px 0"><a href="${esc(opts.url)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">${esc(opts.button)}</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#667085">Or paste this link into your browser:</p>
<p style="margin:0 0 18px;font-size:13px;word-break:break-all;color:#667085">${esc(opts.url)}</p>
<p style="margin:0;font-size:13px;color:#667085">${opts.footer}</p>
</td></tr></table></td></tr></table></body></html>`;
}

export function inviteEmail(p: { to: string; name: string; inviter: string; business: string; role: string; url: string; days: number }): Mail {
  const subject = oneLine(`${p.inviter} invited you to ${p.business} on QueueFlow`);
  const text = [
    `Hi ${oneLine(p.name)},`,
    "",
    `${oneLine(p.inviter)} invited you to join ${oneLine(p.business)} on QueueFlow as ${oneLine(p.role)}.`,
    "Use the link below to choose your password and activate your account:",
    "",
    p.url,
    "",
    `The link works for ${p.days} days and can only be used once.`,
    "If you weren't expecting this invitation, you can ignore this email.",
  ].join("\n");
  const html = layout({
    heading: `Join ${esc(p.business)} on QueueFlow`,
    paragraphs: [
      `Hi ${esc(p.name)},`,
      `${esc(p.inviter)} invited you to join <strong>${esc(p.business)}</strong> as <strong>${esc(p.role)}</strong>. Choose a password to activate your account.`,
    ],
    button: "Activate your account",
    url: p.url,
    footer: `The link works for ${p.days} days and can only be used once. If you weren't expecting this invitation, you can ignore this email.`,
  });
  return { to: p.to, subject, text, html };
}

export function resetEmail(p: { to: string; name: string; url: string; minutes: number }): Mail {
  const subject = "Reset your QueueFlow password";
  const text = [
    `Hi ${oneLine(p.name)},`,
    "",
    "We received a request to reset your QueueFlow password. Use the link below to choose a new one:",
    "",
    p.url,
    "",
    `The link works for ${p.minutes} minutes and can only be used once.`,
    "If you didn't ask for this, you can ignore this email: your password stays the same.",
  ].join("\n");
  const html = layout({
    heading: "Reset your password",
    paragraphs: [`Hi ${esc(p.name)},`, "We received a request to reset your QueueFlow password. Choose a new one with the button below."],
    button: "Choose a new password",
    url: p.url,
    footer: `The link works for ${p.minutes} minutes and can only be used once. If you didn't ask for this, you can ignore this email: your password stays the same.`,
  });
  return { to: p.to, subject, text, html };
}
