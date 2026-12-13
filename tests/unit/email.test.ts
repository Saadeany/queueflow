import net from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

const KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_SECURE", "EMAIL_FROM", "EMAIL_TRANSPORT"];
const saved = { ...process.env };

function setEnv(env: Record<string, string>) {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
}

/** A minimal in-process SMTP server: records the recipients and message lines it receives. */
function fakeSmtp() {
  const received: string[] = [];
  const server = net.createServer((sock) => {
    let inData = false;
    let buf = "";
    sock.write("220 test ESMTP\r\n");
    sock.on("data", (d) => {
      buf += d.toString();
      let i: number;
      while ((i = buf.indexOf("\r\n")) !== -1) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (inData) {
          if (line === ".") {
            inData = false;
            sock.write("250 OK queued\r\n");
          } else received.push(line);
          continue;
        }
        const up = line.toUpperCase();
        if (up.startsWith("EHLO") || up.startsWith("HELO")) sock.write("250 test\r\n");
        else if (up.startsWith("RCPT TO")) {
          received.push(line);
          sock.write("250 OK\r\n");
        } else if (up === "DATA") {
          inData = true;
          sock.write("354 go\r\n");
        } else if (up === "QUIT") {
          sock.write("221 bye\r\n");
          sock.end();
        } else sock.write("250 OK\r\n");
      }
    });
  });
  return new Promise<{ port: number; received: string[]; close: () => Promise<void> }>((resolve) =>
    server.listen(0, "127.0.0.1", () =>
      resolve({
        port: (server.address() as net.AddressInfo).port,
        received,
        close: () => new Promise<void>((r) => server.close(() => r())),
      }),
    ),
  );
}

async function loadSendEmail() {
  vi.resetModules();
  delete (globalThis as { __qfMailer?: unknown }).__qfMailer; // the SMTP transport is cached on globalThis
  return (await import("@/lib/server/email")).sendEmail;
}

afterEach(() => {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, saved);
  vi.restoreAllMocks();
});

const mail = { to: "dest@example.com", subject: "Hello there", text: "Open https://app.example.com/invite/abc_DEF-123 now", html: "<p>Body</p>" };

describe("sendEmail", () => {
  it("delivers over SMTP", async () => {
    const smtp = await fakeSmtp();
    setEnv({ SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.port), EMAIL_FROM: "QueueFlow <no-reply@example.com>" });
    const sendEmail = await loadSendEmail();
    expect(await sendEmail(mail)).toBe(true);
    expect(smtp.received.some((l) => /RCPT TO:\s*<dest@example\.com>/i.test(l))).toBe(true);
    expect(smtp.received.join("\n")).toContain("Subject: Hello there");
    await smtp.close();
  });

  it("returns false (instead of throwing) when the server is unreachable", async () => {
    setEnv({ SMTP_HOST: "127.0.0.1", SMTP_PORT: "1", EMAIL_FROM: "a@b.co" });
    const sendEmail = await loadSendEmail();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendEmail(mail)).toBe(false);
  });

  it("log transport delivers nothing and prints a clean, copyable link", async () => {
    setEnv({});
    const printed: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => void printed.push(a.join(" ")));
    const sendEmail = await loadSendEmail();
    expect(await sendEmail(mail)).toBe(true);
    const out = printed.join("\n");
    expect(out).toContain("link:    https://app.example.com/invite/abc_DEF-123");
    expect(out).not.toContain("\\n"); // no JSON escape sequences that would corrupt a copied link
  });
});
