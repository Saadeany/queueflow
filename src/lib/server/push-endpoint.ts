import { getEnv } from "./env";

// Web Push services used by Chrome/Edge/Android (FCM), Firefox, Safari and Windows (WNS).
const BUILTIN = ["fcm.googleapis.com", "android.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];

/** Only HTTPS URLs on known push-service hosts are accepted; the server later POSTs to this URL (SSRF guard). */
export function isAllowedPushEndpoint(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  if (u.port && u.port !== "443") return false;
  const host = u.hostname.toLowerCase();
  if (/^[\d.]+$/.test(host) || host.includes(":")) return false; // IP literals
  return [...BUILTIN, ...getEnv().pushAllowlist].some((d) => host === d || host.endsWith(`.${d}`));
}
