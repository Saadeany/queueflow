// Typed API contracts shared by server routes and client services.

export type Role = "super_admin" | "owner" | "employee";
export type OrderStatus = "preparing" | "ready" | "completed" | "cancelled";
export type NotifyOutcome = "delivered" | "failed" | "expired" | "not_enabled" | "denied";
export type JobTitle = "Manager" | "Cashier" | "Employee";

export interface TenantSettings {
  holdSeconds: number;
  allowEmployeeHistory: boolean;
  allowEmployeeCancel: boolean;
  trackingExpiryHours: number;
  pickupInstructions: string;
  brandColor: string;
  tagline: string;
  supportEmail: string;
  website: string;
  notifyOnReady: boolean;
  notifyTitle: string;
  notifyBody: string;
  vibrate: boolean;
}

export const DEFAULT_SETTINGS: TenantSettings = {
  holdSeconds: 120,
  allowEmployeeHistory: true,
  allowEmployeeCancel: true,
  trackingExpiryHours: 12,
  pickupInstructions: "Please collect your order from the pickup counter and show your order number.",
  brandColor: "#0F766E",
  tagline: "Small-batch coffee, made fresh.",
  supportEmail: "hello@dailygrind.example",
  website: "https://dailygrind.example",
  notifyOnReady: true,
  notifyTitle: "Your order is ready!",
  notifyBody: "Order {order} is ready for pickup at {branch}.",
  vibrate: true,
};

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  jobTitle: string;
  tenantId: number | null;
  tenantName: string | null;
  branchIds: number[];
  canViewHistory: boolean;
  canCancel: boolean;
}

export interface BranchDTO {
  id: number;
  name: string;
  code: string;
  address: string;
  phone: string;
  email: string;
  timezone: string;
  status: "active" | "inactive";
  createdAt: string;
  displaysTotal: number;
  displaysOnline: number;
  activeOrders: number;
  employeeCount: number;
}

export interface OrderDTO {
  id: number;
  trackToken: string;
  posNumber: string;
  branchId: number;
  branchName: string;
  status: OrderStatus;
  createdAt: string;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdByName: string;
  readyByName: string | null;
  prepSeconds: number | null;
  notifyOutcome: NotifyOutcome | null;
  subscribers: number;
}

export interface ActivityDTO {
  id: number;
  type: string;
  message: string;
  posNumber: string | null;
  branchId: number;
  branchName: string;
  actorName: string;
  createdAt: string;
}

export interface TeamMemberDTO {
  id: number;
  name: string;
  email: string;
  role: Role;
  jobTitle: string;
  branchIds: number[];
  status: "active" | "invited" | "deactivated";
  lastLoginAt: string | null;
  invitedAt: string;
}

export type DisplayConnection = "online" | "offline" | "never" | "revoked";

export interface DisplayDTO {
  id: number;
  name: string;
  branchId: number;
  branchName: string;
  status: "pending" | "active" | "revoked";
  connection: DisplayConnection;
  lastSeenAt: string | null;
  createdAt: string;
}

export interface DisplayStateDTO {
  mode: "welcome" | "waiting" | "order";
  deviceName: string;
  businessName: string;
  brandColor: string;
  branchName: string;
  current: { posNumber: string; trackToken: string; createdAt: string } | null;
  serverTime: string;
}

export type TrackState = "preparing" | "ready" | "completed" | "cancelled" | "expired";

export interface TrackDTO {
  state: TrackState;
  posNumber: string;
  businessName: string;
  brandColor: string;
  tagline: string;
  branchName: string;
  pickupInstructions: string;
  createdAt: string;
  readyAt: string | null;
  vibrate: boolean;
}

export interface AnalyticsDTO {
  summary: {
    ordersToday: number;
    preparing: number;
    ready: number;
    avgPrepSeconds: number | null;
    readyPct: number;
    ordersPeriod: number;
  };
  counts: {
    branches: number;
    activeBranches: number;
    team: number;
    displays: number;
    displaysOnline: number;
    pendingInvites: number;
  };
  daily: { date: string; label: string; orders: number; avgPrepMin: number; readyPct: number }[];
  byBranch: { branchId: number; name: string; orders: number; avgPrepMin: number; readyPct: number }[];
  peakHours: { hour: number; label: string; orders: number }[];
  notifications: { outcome: NotifyOutcome; label: string; count: number }[];
  alerts: { id: string; tone: "warning" | "error" | "info"; title: string; detail: string; href?: string }[];
}

export interface TenantDTO {
  name: string;
  slug: string;
  settings: TenantSettings;
  license: { id: string; type: string; status: string; activatedAt: string };
}

export interface ApiErrorBody {
  error: { code: string; message: string; extra?: Record<string, unknown> };
}
