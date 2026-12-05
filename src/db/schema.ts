import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { TenantSettings } from "@/lib/types";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const tenants = pgTable("tenants", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  status: text("status").notNull().default("active"),
  settings: jsonb("settings").$type<TenantSettings>().notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  code: text("code").notNull(),
  address: text("address").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  timezone: text("timezone").notNull().default("Africa/Cairo"),
  status: text("status").notNull().default("active"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id"),
  role: text("role").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  jobTitle: text("job_title").notNull().default("Employee"),
  branchIds: integer("branch_ids").array().notNull().default(sql`'{}'::integer[]`),
  status: text("status").notNull().default("active"),
  lastLoginAt: ts("last_login_at"),
  invitedAt: ts("invited_at").notNull().defaultNow(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const displays = pgTable("displays", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull(),
  branchId: integer("branch_id").notNull(),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  status: text("status").notNull().default("pending"),
  lastSeenAt: ts("last_seen_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id").notNull(),
    branchId: integer("branch_id").notNull(),
    posNumber: text("pos_number").notNull(),
    trackToken: text("track_token").notNull(),
    status: text("status").notNull().default("preparing"),
    createdByName: text("created_by_name").notNull().default(""),
    readyByName: text("ready_by_name"),
    notifyOutcome: text("notify_outcome"),
    createdAt: ts("created_at").notNull().defaultNow(),
    readyAt: ts("ready_at"),
    completedAt: ts("completed_at"),
    cancelledAt: ts("cancelled_at"),
  },
  (t) => [
    uniqueIndex("orders_track_token_idx").on(t.trackToken),
    index("orders_branch_created_idx").on(t.branchId, t.createdAt),
    index("orders_tenant_created_idx").on(t.tenantId, t.createdAt),
  ],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id").notNull(),
    branchId: integer("branch_id").notNull(),
    orderId: integer("order_id"),
    posNumber: text("pos_number"),
    type: text("type").notNull(),
    message: text("message").notNull(),
    actorName: text("actor_name").notNull().default("System"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("order_events_tenant_idx").on(t.tenantId, t.createdAt)],
);

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("push_order_endpoint_idx").on(t.orderId, t.endpoint)],
);

export const kv = pgTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
