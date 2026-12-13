import { describe, expect, it } from "vitest";
import { isAllowedPushEndpoint } from "@/lib/server/push-endpoint";

process.env.PUSH_ENDPOINT_ALLOWLIST = "push.example.org"; // read lazily on first use

describe("isAllowedPushEndpoint (SSRF guard)", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-by3p.notify.windows.com/?token=abc",
    "https://eu.push.example.org/abc", // from PUSH_ENDPOINT_ALLOWLIST
  ])("accepts %s", (url) => {
    expect(isAllowedPushEndpoint(url)).toBe(true);
  });

  it.each([
    ["plain http", "http://fcm.googleapis.com/fcm/send/abc"],
    ["loopback IP", "https://127.0.0.1/hook"],
    ["private IP", "https://10.0.0.5/hook"],
    ["IPv6 literal", "https://[::1]/hook"],
    ["localhost", "https://localhost/hook"],
    ["credentials in URL", "https://user:pass@fcm.googleapis.com/x"],
    ["non-standard port", "https://fcm.googleapis.com:8443/x"],
    ["unknown host", "https://evil.example.com/x"],
    ["look-alike suffix", "https://fcm.googleapis.com.evil.com/x"],
    ["look-alike prefix", "https://notfcm.googleapis.com/x"],
    ["not a URL", "not a url"],
  ])("rejects %s", (_name, url) => {
    expect(isAllowedPushEndpoint(url)).toBe(false);
  });
});
