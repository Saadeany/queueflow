import type { ColumnType, Generated, Insertable, Selectable, Updateable } from "kysely";
import type { TenantSettings } from "@/lib/types";

// Column names are camelCase here; CamelCasePlugin maps them to snake_case in SQL.
// Keep in sync with /migrations.
type Ts = ColumnType<Date, Date | string | undefined, Date | string>;
type TsRequired = ColumnType<Date, Date | string, Date | string>;
type NullableTs = ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
type Nullable<T> = ColumnType<T | null, T | null | undefined, T | null>;

export interface TenantsTable {
  id: Generated<number>;
  name: string;
  slug: string;
  status: Generated<string>;
  settings: ColumnType<TenantSettings, TenantSettings, TenantSettings>;
  createdAt: Ts;
}

export interface BranchesTable {
  id: Generated<number>;
  tenantId: number;
  name: string;
  code: string;
  address: Generated<string>;
  phone: Generated<string>;
  email: Generated<string>;
  timezone: Generated<string>;
  status: Generated<string>;
  createdAt: Ts;
}

export interface UsersTable {
  id: Generated<number>;
  tenantId: Nullable<number>;
  role: string;
  name: string;
  email: string;
  passwordHash: Nullable<string>;
  jobTitle: Generated<string>;
  branchIds: Generated<number[]>;
  status: Generated<string>;
  lastLoginAt: NullableTs;
  invitedAt: Ts;
  createdAt: Ts;
  sessionVersion: Generated<number>;
}

export interface DisplaysTable {
  id: Generated<number>;
  tenantId: number;
  branchId: number;
  name: string;
  tokenHash: string;
  status: Generated<string>;
  lastSeenAt: NullableTs;
  createdAt: Ts;
}

export interface OrdersTable {
  id: Generated<number>;
  tenantId: number;
  branchId: number;
  posNumber: string;
  trackToken: string;
  status: Generated<string>;
  createdByName: Generated<string>;
  readyByName: Nullable<string>;
  notifyOutcome: Nullable<string>;
  createdAt: Ts;
  readyAt: NullableTs;
  completedAt: NullableTs;
  cancelledAt: NullableTs;
}

export interface OrderEventsTable {
  id: Generated<number>;
  tenantId: number;
  branchId: number;
  orderId: Nullable<number>;
  posNumber: Nullable<string>;
  type: string;
  message: string;
  actorName: Generated<string>;
  createdAt: Ts;
}

export interface PushSubscriptionsTable {
  id: Generated<number>;
  orderId: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt: Ts;
}

export interface KvTable {
  key: string;
  value: string;
}

export interface InvitationsTable {
  id: Generated<number>;
  tenantId: number;
  userId: number;
  tokenHash: string;
  expiresAt: TsRequired;
  acceptedAt: NullableTs;
  revokedAt: NullableTs;
  createdBy: Nullable<number>;
  createdAt: Ts;
}

export interface PasswordResetsTable {
  id: Generated<number>;
  userId: number;
  tokenHash: string;
  expiresAt: TsRequired;
  usedAt: NullableTs;
  createdAt: Ts;
}

export interface Database {
  tenants: TenantsTable;
  branches: BranchesTable;
  users: UsersTable;
  displays: DisplaysTable;
  orders: OrdersTable;
  orderEvents: OrderEventsTable;
  pushSubscriptions: PushSubscriptionsTable;
  kv: KvTable;
  invitations: InvitationsTable;
  passwordResets: PasswordResetsTable;
}

export type TenantRow = Selectable<TenantsTable>;
export type BranchRow = Selectable<BranchesTable>;
export type UserRow = Selectable<UsersTable>;
export type DisplayRow = Selectable<DisplaysTable>;
export type OrderRow = Selectable<OrdersTable>;

export type NewOrder = Insertable<OrdersTable>;
export type NewOrderEvent = Insertable<OrderEventsTable>;
export type UserUpdate = Updateable<UsersTable>;
export type DisplayUpdate = Updateable<DisplaysTable>;
export type InvitationRow = Selectable<InvitationsTable>;
export type PasswordResetRow = Selectable<PasswordResetsTable>;
