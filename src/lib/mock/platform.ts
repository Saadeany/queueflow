"use client";
// PREVIEW DATA — platform-level services (tenants, invitations, licenses, payments, support, audit)
// are mocked in this build. State lives in memory and resets on reload. The employee/owner/customer/display
// experiences use the real database.

import { useEffect, useState, useSyncExternalStore } from "react";

export interface MockTenant { id: number; name: string; owner: string; ownerEmail: string; branches: number; branchNames: string[]; displays: number; orders30d: number; licenseId: string; licenseStatus: "active" | "revoked"; status: "active" | "suspended"; registeredAt: string }
export interface MockInvitation { id: number; email: string; business: string; status: "pending" | "accepted" | "expired" | "revoked"; createdAt: string; expiresAt: string; token: string }
export interface MockLicenseEvent { at: string; event: string; actor: string }
export interface MockLicense { id: string; tenantId: number; tenant: string; activatedAt: string; status: "active" | "revoked"; type: string; history: MockLicenseEvent[] }
export interface MockPayment { id: string; tenant: string; amount: number; currency: string; date: string; method: string; status: "paid" | "pending" | "failed" | "refunded" | "flagged"; reviewed: boolean }
export interface MockAudit { id: number; actor: string; action: string; resource: string; tenant: string; at: string; result: "success" | "denied" | "failed"; metadata: Record<string, string | number | boolean> }
export interface MockMessage { from: "customer" | "agent"; name: string; at: string; text: string }
export interface MockTicket { id: string; subject: string; tenant: string; requester: string; priority: "low" | "normal" | "high"; status: "open" | "in_progress" | "resolved"; createdAt: string; messages: MockMessage[] }
export interface PlatformSettings {
  profile: { name: string; supportEmail: string; statusPage: string };
  auth: { sessionHours: number; passwordMinLength: number; require2fa: boolean; inviteOnly: boolean };
  invitations: { expiryDays: number; maxResends: number; requireTerms: boolean };
  licensePolicy: { model: "lifetime" | "annual" | "monthly"; defaultBranchLimit: number; graceDays: number };
  notifications: { alertEmail: string; failedPayments: boolean; tenantSuspended: boolean; weeklyDigest: boolean };
  security: { ipAllowlist: boolean; auditRetentionDays: number; signOutOnSuspend: boolean };
  ops: { maintenanceMode: boolean; heartbeatSeconds: number; trackingRetentionDays: number };
}
export interface Platform { tenants: MockTenant[]; invitations: MockInvitation[]; licenses: MockLicense[]; payments: MockPayment[]; audit: MockAudit[]; tickets: MockTicket[]; settings: PlatformSettings }

const ACTOR = "Nadia Farouk";
const NOW = "2026-03-12T10:00:00Z";

const T: [string, string, string, string[], number, number, string][] = [
  ["The Daily Grind", "Layla Hassan", "owner@dailygrind.example", ["Downtown", "New Cairo", "Maadi"], 3, 6120, "2025-06-12"],
  ["Cairo Bites", "Karim Nabil", "karim@cairobites.example", ["Zamalek", "Heliopolis", "Nasr City", "6th October"], 3, 9450, "2025-07-03"],
  ["Zamalek Brew House", "Dina Fathy", "dina@zamalekbrew.example", ["Zamalek"], 1, 1980, "2025-08-19"],
  ["Alex Shawarma Co.", "Hossam Reda", "hossam@alexshawarma.example", ["Smouha", "Sidi Gaber", "Stanley", "Miami", "Agami", "Borg El Arab"], 5, 14320, "2025-08-27"],
  ["Sunrise Bakery", "Mona Adel", "mona@sunrisebakery.example", ["Dokki", "Mohandessin"], 2, 2760, "2025-09-14"],
  ["Burger Lab", "Tarek Salem", "tarek@burgerlab.example", ["Maadi", "Rehab", "Sheikh Zayed", "Madinaty", "Giza"], 4, 0, "2025-10-02"],
  ["Oasis Juice Bar", "Salma Ezzat", "salma@oasisjuice.example", ["Garden City"], 1, 1340, "2025-10-21"],
  ["The Corner Café", "Youssef Mansour", "youssef@cornercafe.example", ["Agouza", "Downtown"], 1, 0, "2025-11-05"],
  ["Delta Grill", "Ahmed Lotfy", "ahmed@deltagrill.example", ["Tanta", "Mansoura", "Zagazig"], 3, 4280, "2025-11-30"],
  ["Heliopolis Coffee Co.", "Rana Khaled", "rana@heliocoffee.example", ["Korba"], 1, 2110, "2026-01-09"],
  ["Pharaoh Pizza", "Omar Fawzy", "omar@pharaohpizza.example", ["Nasr City", "New Cairo"], 2, 3390, "2026-01-28"],
  ["Nile Delta Roasters", "Hana Gamal", "hana@niledelta.example", ["Tagamoa"], 1, 820, "2026-02-17"],
];

function tenants(): MockTenant[] {
  return T.map(([name, owner, email, bn, d, o, date], i) => ({
    id: i + 1, name, owner, ownerEmail: email, branches: bn.length, branchNames: bn, displays: d, orders30d: o,
    licenseId: `QF-LT-${String(i + 1).padStart(5, "0")}`, licenseStatus: name === "The Corner Café" ? "revoked" : "active",
    status: name === "Burger Lab" || name === "The Corner Café" ? "suspended" : "active", registeredAt: `${date}T09:00:00Z`,
  }));
}

function build(): Platform {
  const ts = tenants();
  const licenses: MockLicense[] = ts.map((t) => ({
    id: t.licenseId, tenantId: t.id, tenant: t.name, activatedAt: t.registeredAt, status: t.licenseStatus, type: "Lifetime",
    history: [
      { at: t.registeredAt, event: "License issued", actor: ACTOR },
      { at: t.registeredAt, event: "License activated by owner", actor: t.owner },
      ...(t.licenseStatus === "revoked" ? [{ at: "2026-02-20T12:30:00Z", event: "License revoked — chargeback", actor: ACTOR }] : []),
    ],
  }));
  const methods = ["Card", "Bank transfer", "Card", "Cash", "Card", "Bank transfer"];
  const payments: MockPayment[] = ts.map((t, i) => ({
    id: `txn_${(48210 + i * 37).toString(36).toUpperCase()}${i}`, tenant: t.name, amount: 1200 + t.branches * 150, currency: "USD", date: t.registeredAt, method: methods[i % 6],
    status: t.name === "The Corner Café" ? "refunded" : "paid", reviewed: i % 3 !== 0,
  }));
  payments.push(
    { id: "txn_K3L90P1", tenant: "Nile Roasters", amount: 1500, currency: "USD", date: "2026-03-09T14:10:00Z", method: "Bank transfer", status: "pending", reviewed: false },
    { id: "txn_K3L7XQ2", tenant: "Pharaoh Pizza", amount: 450, currency: "USD", date: "2026-03-05T08:42:00Z", method: "Card", status: "failed", reviewed: false },
    { id: "txn_K3L2ZD3", tenant: "Cairo Bites", amount: 600, currency: "USD", date: "2026-03-02T16:20:00Z", method: "Card", status: "flagged", reviewed: false },
  );
  const events: [string, string, string, string, MockAudit["result"], MockAudit["metadata"]][] = [
    [ACTOR, "tenant.suspend", "Burger Lab", "Burger Lab", "success", { reason: "Payment dispute", ip: "41.33.12.8" }],
    [ACTOR, "invitation.create", "nile@…", "Nile Roasters", "success", { expiresInDays: 7 }],
    ["Layla Hassan", "branch.create", "Maadi", "The Daily Grind", "success", { code: "C" }],
    ["Layla Hassan", "display.revoke", "Window Display (old)", "The Daily Grind", "success", { branch: "Downtown" }],
    [ACTOR, "license.revoke", "QF-LT-00008", "The Corner Café", "success", { reason: "Chargeback" }],
    ["Ahmed", "order.cancel", "A-1045", "The Daily Grind", "success", { branch: "Downtown" }],
    ["unknown", "auth.login", "admin@queueflow.io", "—", "denied", { reason: "Invalid credentials", attempts: 4, ip: "102.44.9.21" }],
    [ACTOR, "settings.update", "security", "—", "success", { field: "auditRetentionDays", from: 180, to: 365 }],
    ["Dina Fathy", "team.invite", "cashier@zamalekbrew.example", "Zamalek Brew House", "success", { role: "Cashier" }],
    ["Karim Nabil", "display.register", "Lobby Display", "Cairo Bites", "success", { branch: "Zamalek" }],
    ["system", "payment.webhook", "txn_K3L7XQ2", "Pharaoh Pizza", "failed", { reason: "Card declined" }],
    [ACTOR, "tenant.reactivate", "Heliopolis Coffee Co.", "Heliopolis Coffee Co.", "success", { reason: "Resolved billing issue" }],
    ["Omar Fawzy", "auth.login", "omar@pharaohpizza.example", "Pharaoh Pizza", "success", { method: "password" }],
    ["Sara", "auth.login", "sara@dailygrind.example", "The Daily Grind", "success", { method: "password" }],
    ["Tarek Salem", "settings.update", "notifications", "Burger Lab", "denied", { reason: "Tenant suspended" }],
    [ACTOR, "invitation.revoke", "old@oldcafe.example", "Old Café", "success", {}],
  ];
  const audit: MockAudit[] = events.map(([actor, action, resource, tenant, result, metadata], i) => ({ id: 100 - i, actor, action, resource, tenant, result, metadata, at: new Date(Date.parse(NOW) - i * 5_400_000 - 600_000).toISOString() }));
  const invitations: MockInvitation[] = [
    { id: 1, email: "maya@nileroasters.example", business: "Nile Roasters", status: "pending", createdAt: "2026-03-09T09:00:00Z", expiresAt: "2026-03-16T09:00:00Z", token: "demo-valid" },
    { id: 2, email: "ola@greenspoon.example", business: "Green Spoon", status: "pending", createdAt: "2026-03-10T11:30:00Z", expiresAt: "2026-03-17T11:30:00Z", token: "demo-valid" },
    { id: 3, email: "sherif@oldmill.example", business: "Old Mill Bakery", status: "expired", createdAt: "2026-02-20T09:00:00Z", expiresAt: "2026-02-27T09:00:00Z", token: "demo-expired" },
    { id: 4, email: "hana@niledelta.example", business: "Nile Delta Roasters", status: "accepted", createdAt: "2026-02-10T09:00:00Z", expiresAt: "2026-02-17T09:00:00Z", token: "demo-accepted" },
    { id: 5, email: "old@oldcafe.example", business: "Old Café", status: "revoked", createdAt: "2026-02-01T09:00:00Z", expiresAt: "2026-02-08T09:00:00Z", token: "demo-revoked" },
    { id: 6, email: "rana@heliocoffee.example", business: "Heliopolis Coffee Co.", status: "accepted", createdAt: "2026-01-02T09:00:00Z", expiresAt: "2026-01-09T09:00:00Z", token: "demo-accepted" },
  ];
  const tickets: MockTicket[] = [
    { id: "SUP-1042", subject: "Display shows 'Reconnecting' every few minutes", tenant: "Cairo Bites", requester: "Karim Nabil", priority: "high", status: "open", createdAt: "2026-03-11T13:05:00Z", messages: [{ from: "customer", name: "Karim Nabil", at: "2026-03-11T13:05:00Z", text: "Our Zamalek display drops to 'Reconnecting' roughly every 10 minutes. Wi-Fi seems fine for everything else." }] },
    { id: "SUP-1041", subject: "Can we add a fourth branch to our license?", tenant: "Zamalek Brew House", requester: "Dina Fathy", priority: "normal", status: "in_progress", createdAt: "2026-03-10T08:12:00Z", messages: [{ from: "customer", name: "Dina Fathy", at: "2026-03-10T08:12:00Z", text: "We're opening a new location next month. How do we add it?" }, { from: "agent", name: ACTOR, at: "2026-03-10T09:30:00Z", text: "Congrats! Lifetime licenses include up to 5 branches. You can create it from Branches in the owner portal." }] },
    { id: "SUP-1039", subject: "Push notifications not arriving on iPhone", tenant: "Alex Shawarma Co.", requester: "Hossam Reda", priority: "normal", status: "open", createdAt: "2026-03-08T17:44:00Z", messages: [{ from: "customer", name: "Hossam Reda", at: "2026-03-08T17:44:00Z", text: "Some customers on iPhone say they don't get notified." }] },
    { id: "SUP-1033", subject: "Invoice request for lifetime license", tenant: "Sunrise Bakery", requester: "Mona Adel", priority: "low", status: "resolved", createdAt: "2026-03-01T10:00:00Z", messages: [{ from: "customer", name: "Mona Adel", at: "2026-03-01T10:00:00Z", text: "Could you send an invoice for our accounting?" }, { from: "agent", name: ACTOR, at: "2026-03-01T11:00:00Z", text: "Sent to mona@sunrisebakery.example. Anything else?" }] },
  ];
  return {
    tenants: ts, invitations, licenses, payments, audit, tickets,
    settings: {
      profile: { name: "QueueFlow", supportEmail: "support@queueflow.example", statusPage: "https://status.queueflow.example" },
      auth: { sessionHours: 12, passwordMinLength: 10, require2fa: false, inviteOnly: true },
      invitations: { expiryDays: 7, maxResends: 3, requireTerms: true },
      licensePolicy: { model: "lifetime", defaultBranchLimit: 5, graceDays: 14 },
      notifications: { alertEmail: "ops@queueflow.example", failedPayments: true, tenantSuspended: true, weeklyDigest: false },
      security: { ipAllowlist: false, auditRetentionDays: 365, signOutOnSuspend: true },
      ops: { maintenanceMode: false, heartbeatSeconds: 15, trackingRetentionDays: 90 },
    },
  };
}

let state: Platform = build();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const set = (fn: (s: Platform) => Platform) => {
  state = fn(state);
  listeners.forEach((l) => l());
};
export const usePlatform = () => useSyncExternalStore(subscribe, () => state, () => state);

let auditSeq = 1000;
const log = (action: string, resource: string, tenant: string, metadata: MockAudit["metadata"] = {}, result: MockAudit["result"] = "success") =>
  set((s) => ({ ...s, audit: [{ id: ++auditSeq, actor: ACTOR, action, resource, tenant, result, metadata, at: new Date().toISOString() }, ...s.audit] }));

const upTenant = (id: number, p: Partial<MockTenant>) => set((s) => ({ ...s, tenants: s.tenants.map((t) => (t.id === id ? { ...t, ...p } : t)) }));
const upLicense = (id: string, p: Partial<MockLicense>, ev: string) =>
  set((s) => ({ ...s, licenses: s.licenses.map((l) => (l.id === id ? { ...l, ...p, history: [...l.history, { at: new Date().toISOString(), event: ev, actor: ACTOR }] } : l)) }));

export const platform = {
  suspendTenant(t: MockTenant, reason: string) { upTenant(t.id, { status: "suspended" }); log("tenant.suspend", t.name, t.name, { reason }); },
  reactivateTenant(t: MockTenant) { upTenant(t.id, { status: "active" }); log("tenant.reactivate", t.name, t.name); },
  createInvitation(email: string, business: string, days: number) {
    const now = new Date();
    set((s) => ({ ...s, invitations: [{ id: Date.now(), email, business, status: "pending", createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + days * 86_400_000).toISOString(), token: "demo-valid" }, ...s.invitations] }));
    log("invitation.create", email, business, { expiresInDays: days });
  },
  resendInvitation(i: MockInvitation, days = 7) {
    set((s) => ({ ...s, invitations: s.invitations.map((x) => (x.id === i.id ? { ...x, status: "pending", expiresAt: new Date(Date.now() + days * 86_400_000).toISOString() } : x)) }));
    log("invitation.resend", i.email, i.business);
  },
  revokeInvitation(i: MockInvitation) {
    set((s) => ({ ...s, invitations: s.invitations.map((x) => (x.id === i.id ? { ...x, status: "revoked" } : x)) }));
    log("invitation.revoke", i.email, i.business);
  },
  revokeLicense(l: MockLicense, reason: string) { upLicense(l.id, { status: "revoked" }, `License revoked — ${reason}`); upTenant(l.tenantId, { licenseStatus: "revoked" }); log("license.revoke", l.id, l.tenant, { reason }); },
  reinstateLicense(l: MockLicense) { upLicense(l.id, { status: "active" }, "License reinstated"); upTenant(l.tenantId, { licenseStatus: "active" }); log("license.reinstate", l.id, l.tenant); },
  reissueLicense(l: MockLicense) { upLicense(l.id, {}, "License key reissued"); log("license.reissue", l.id, l.tenant); },
  reviewPayment(p: MockPayment) { set((s) => ({ ...s, payments: s.payments.map((x) => (x.id === p.id ? { ...x, reviewed: true, status: x.status === "flagged" ? "paid" : x.status } : x)) })); log("payment.review", p.id, p.tenant); },
  flagPayment(p: MockPayment) { set((s) => ({ ...s, payments: s.payments.map((x) => (x.id === p.id ? { ...x, status: "flagged", reviewed: false } : x)) })); log("payment.flag", p.id, p.tenant); },
  replyTicket(id: string, text: string) { set((s) => ({ ...s, tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: t.status === "open" ? "in_progress" : t.status, messages: [...t.messages, { from: "agent", name: ACTOR, at: new Date().toISOString(), text }] } : t)) })); log("support.reply", id, "—"); },
  setTicketStatus(id: string, status: MockTicket["status"]) { set((s) => ({ ...s, tickets: s.tickets.map((t) => (t.id === id ? { ...t, status } : t)) })); log("support.status", id, "—", { status }); },
  saveSettings<K extends keyof PlatformSettings>(section: K, value: PlatformSettings[K]) { set((s) => ({ ...s, settings: { ...s.settings, [section]: value } })); log("settings.update", section, "—", { section }); },
};

/** Simulates request latency so loading skeletons are exercised. */
export function useSimulatedLoad(ms = 450) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return loading;
}

export const growth = {
  months: ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
  tenants: [0, 0, 1, 2, 4, 5, 7, 9, 10, 11, 12, 12],
  active: [0, 0, 1, 2, 4, 5, 6, 8, 8, 9, 10, 10],
  branches: [0, 0, 3, 5, 12, 14, 20, 24, 27, 31, 34, 35],
  orders: [0, 0, 1800, 4200, 9800, 15400, 22100, 31800, 38400, 44900, 52300, 49600],
  revenue: [0, 0, 1650, 3300, 5700, 2250, 4200, 4500, 1800, 3750, 2100, 1650],
};
