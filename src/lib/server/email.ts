import nodemailer, { type Transporter } from "nodemailer";
import { getEnv } from "./env";
import { errorFields, log } from "./log";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const g = globalThis as typeof globalThis & { __qfMailer?: Transporter };

function smtp(): Transporter {
  if (g.__qfMailer) return g.__qfMailer;
  const env = getEnv();
  g.__qfMailer = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE, // true for port 465; otherwise STARTTLS is negotiated automatically
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return g.__qfMailer;
}

/**
 * Sends one email. Returns false (and logs) instead of throwing, so callers can tell the user
 * "we couldn't send it, try Resend" without failing the whole request.
 * In "log" mode (dev, or EMAIL_TRANSPORT=log) nothing is delivered: the message, including links, is logged.
 */
export async function sendEmail(mail: Mail): Promise<boolean> {
  const env = getEnv();
  if (env.emailMode === "log") {
    const links = mail.text.match(/https?:\/\/\S+/g) ?? [];
    if (!env.isProd) {
      // Plain block (not JSON) so the link can be copied from the terminal without escape sequences like "\n".
      console.log(
        ["", "---- email not delivered (log transport) ----", `to:      ${mail.to}`, `subject: ${mail.subject}`, ...links.map((l) => `link:    ${l}`), "---------------------------------------------", ""].join("\n"),
      );
    }
    log.info("email (log transport, not delivered)", { to: mail.to, subject: mail.subject, links });
    return true;
  }
  try {
    await smtp().sendMail({ from: env.EMAIL_FROM, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
    log.info("email sent", { to: mail.to, subject: mail.subject });
    return true;
  } catch (e) {
    log.error("email failed", { to: mail.to, subject: mail.subject, ...errorFields(e) });
    return false;
  }
}
