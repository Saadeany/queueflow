import { and, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orders, displays, users } from "@/db/schema";
import type { AnalyticsDTO, NotifyOutcome, SessionUser } from "@/lib/types";
import { accessibleBranches, connectionOf, tenantOf } from "./orders";
import { HttpError } from "./http";

const TZ = "Africa/Cairo";
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hourCycle: "h23" });
const labelFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric" });

const OUTCOME_LABEL: Record<NotifyOutcome, string> = {
  delivered: "Delivered",
  failed: "Failed",
  expired: "Subscription expired",
  not_enabled: "Not enabled",
  denied: "Permission denied",
};

function hourLabel(h: number) {
  const s = h % 12 === 0 ? 12 : h % 12;
  return `${s} ${h < 12 ? "AM" : "PM"}`;
}

export async function getAnalytics(user: SessionUser, branchId: number | undefined, days: number): Promise<AnalyticsDTO> {
  const tenantId = tenantOf(user);
  const allBranches = await accessibleBranches(user);
  if (branchId && !allBranches.some((b) => b.id === branchId)) {
    throw new HttpError(403, "BRANCH_FORBIDDEN", "You don't have access to this branch.");
  }
  const scope = branchId ? allBranches.filter((b) => b.id === branchId) : allBranches;
  const ids = scope.map((b) => b.id);
  const since = new Date(Date.now() - (days + 1) * 86_400_000);
  const [rows, ds, team] = await Promise.all([
    ids.length
      ? db.select().from(orders).where(and(eq(orders.tenantId, tenantId), inArray(orders.branchId, ids), gte(orders.createdAt, since)))
      : Promise.resolve([]),
    db.select().from(displays).where(eq(displays.tenantId, tenantId)),
    db.select().from(users).where(eq(users.tenantId, tenantId)),
  ]);

  const todayKey = dayFmt.format(new Date());
  const dayKeys: { key: string; label: string }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    dayKeys.push({ key: dayFmt.format(d), label: labelFmt.format(d) });
  }
  const keySet = new Set(dayKeys.map((d) => d.key));
  const inRange = rows.filter((o) => keySet.has(dayFmt.format(o.createdAt)));
  const prepOf = (o: (typeof rows)[number]) => (o.readyAt ? (o.readyAt.getTime() - o.createdAt.getTime()) / 60_000 : null);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const pct = (list: typeof rows) => {
    const valid = list.filter((o) => o.status !== "cancelled");
    return list.length ? Math.round((valid.filter((o) => o.readyAt).length / list.length) * 100) : 0;
  };

  const today = rows.filter((o) => dayFmt.format(o.createdAt) === todayKey);
  const prepAll = inRange.map(prepOf).filter((x): x is number => x !== null);

  const daily = dayKeys.map(({ key, label }) => {
    const list = inRange.filter((o) => dayFmt.format(o.createdAt) === key);
    return {
      date: key,
      label,
      orders: list.length,
      avgPrepMin: round1(avg(list.map(prepOf).filter((x): x is number => x !== null))),
      readyPct: pct(list),
    };
  });

  const byBranch = scope.map((b) => {
    const list = inRange.filter((o) => o.branchId === b.id);
    return {
      branchId: b.id,
      name: b.name,
      orders: list.length,
      avgPrepMin: round1(avg(list.map(prepOf).filter((x): x is number => x !== null))),
      readyPct: pct(list),
    };
  });

  const hourCounts = new Array(24).fill(0) as number[];
  inRange.forEach((o) => {
    hourCounts[parseInt(hourFmt.format(o.createdAt), 10) % 24]++;
  });
  const peakHours = hourCounts
    .map((n, h) => ({ hour: h, label: hourLabel(h), orders: n }))
    .filter((h) => h.hour >= 6 && h.hour <= 22);

  const outcomes = (Object.keys(OUTCOME_LABEL) as NotifyOutcome[]).map((k) => ({
    outcome: k,
    label: OUTCOME_LABEL[k],
    count: inRange.filter((o) => o.notifyOutcome === k).length,
  }));

  const relevantDisplays = ds.filter((d) => d.status !== "revoked" && (!branchId || d.branchId === branchId));
  const online = relevantDisplays.filter((d) => connectionOf(d.status, d.lastSeenAt) === "online");
  const pendingInvites = team.filter((u) => u.status === "invited").length;

  const alerts: AnalyticsDTO["alerts"] = [];
  for (const b of scope.filter((x) => x.status === "active")) {
    const mine = relevantDisplays.filter((d) => d.branchId === b.id);
    if (!mine.length) {
      alerts.push({ id: `nodisplay-${b.id}`, tone: "warning", title: `${b.name} has no display`, detail: "Customers can't scan a QR code here until a display is registered.", href: "/app/displays" });
    }
    for (const d of mine) {
      if (connectionOf(d.status, d.lastSeenAt) !== "online") {
        alerts.push({ id: `offline-${d.id}`, tone: "warning", title: `${d.name} (${b.name}) is offline`, detail: d.lastSeenAt ? "No heartbeat received recently. Check power and network." : "This display has never connected.", href: "/app/displays" });
      }
    }
    const br = byBranch.find((x) => x.branchId === b.id);
    if (br && br.avgPrepMin > 6.5) {
      alerts.push({ id: `slow-${b.id}`, tone: "info", title: `${b.name} prep time is above target`, detail: `Average ${br.avgPrepMin} min over the last ${days} days (target 6.5 min).`, href: "/app/analytics" });
    }
  }
  const stale = rows.filter((o) => o.status === "ready" && o.readyAt && Date.now() - o.readyAt.getTime() > 10 * 60_000).length;
  if (stale) alerts.push({ id: "stale", tone: "warning", title: `${stale} ready order${stale > 1 ? "s" : ""} waiting over 10 minutes`, detail: "Mark them as collected once the customer picks them up.", href: "/app/orders" });
  if (pendingInvites) alerts.push({ id: "invites", tone: "info", title: `${pendingInvites} pending team invitation${pendingInvites > 1 ? "s" : ""}`, detail: "Invited employees can't use QueueFlow until they accept.", href: "/app/team" });
  for (const b of allBranches.filter((x) => x.status === "inactive")) {
    alerts.push({ id: `inactive-${b.id}`, tone: "info", title: `${b.name} is inactive`, detail: "Orders can't be created for inactive branches.", href: "/app/branches" });
  }

  return {
    summary: {
      ordersToday: today.length,
      preparing: rows.filter((o) => o.status === "preparing").length,
      ready: rows.filter((o) => o.status === "ready").length,
      avgPrepSeconds: prepAll.length ? Math.round(avg(prepAll) * 60) : null,
      readyPct: pct(inRange),
      ordersPeriod: inRange.length,
    },
    counts: {
      branches: allBranches.length,
      activeBranches: allBranches.filter((b) => b.status === "active").length,
      team: team.filter((u) => u.role === "employee" && u.status !== "deactivated").length,
      displays: relevantDisplays.length,
      displaysOnline: online.length,
      pendingInvites,
    },
    daily,
    byBranch,
    peakHours,
    notifications: outcomes,
    alerts,
  };
}
