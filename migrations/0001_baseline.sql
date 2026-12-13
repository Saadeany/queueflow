-- QueueFlow baseline schema.
-- Adds what the Drizzle schema lacked: foreign keys, CHECK constraints, missing indexes,
-- case-insensitive unique email, and a partial unique index so a branch can never have
-- two active (preparing/ready) orders with the same POS number.

CREATE TABLE tenants (
  id serial PRIMARY KEY,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active',
  settings jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenants_status_chk CHECK (status IN ('active', 'suspended'))
);

CREATE TABLE branches (
  id serial PRIMARY KEY,
  tenant_id integer NOT NULL REFERENCES tenants (id),
  name text NOT NULL,
  code text NOT NULL,
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'Africa/Cairo',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT branches_status_chk CHECK (status IN ('active', 'inactive'))
);
CREATE INDEX branches_tenant_idx ON branches (tenant_id);

CREATE TABLE users (
  id serial PRIMARY KEY,
  tenant_id integer REFERENCES tenants (id),
  role text NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  password_hash text,
  job_title text NOT NULL DEFAULT 'Employee',
  branch_ids integer[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active',
  last_login_at timestamptz,
  invited_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_role_chk CHECK (role IN ('super_admin', 'owner', 'employee')),
  CONSTRAINT users_status_chk CHECK (status IN ('active', 'invited', 'deactivated')),
  -- platform admins belong to no tenant; everyone else must belong to one
  CONSTRAINT users_tenant_role_chk CHECK ((role = 'super_admin') = (tenant_id IS NULL))
);
CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email));
CREATE INDEX users_tenant_idx ON users (tenant_id);

CREATE TABLE displays (
  id serial PRIMARY KEY,
  tenant_id integer NOT NULL REFERENCES tenants (id),
  branch_id integer NOT NULL REFERENCES branches (id),
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT displays_status_chk CHECK (status IN ('pending', 'active', 'revoked'))
);
CREATE INDEX displays_tenant_idx ON displays (tenant_id);
CREATE INDEX displays_branch_idx ON displays (branch_id);

CREATE TABLE orders (
  id serial PRIMARY KEY,
  tenant_id integer NOT NULL REFERENCES tenants (id),
  branch_id integer NOT NULL REFERENCES branches (id),
  pos_number text NOT NULL,
  track_token text NOT NULL,
  status text NOT NULL DEFAULT 'preparing',
  created_by_name text NOT NULL DEFAULT '',
  ready_by_name text,
  notify_outcome text,
  created_at timestamptz NOT NULL DEFAULT now(),
  ready_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  CONSTRAINT orders_status_chk CHECK (status IN ('preparing', 'ready', 'completed', 'cancelled')),
  CONSTRAINT orders_notify_chk CHECK (
    notify_outcome IS NULL OR notify_outcome IN ('delivered', 'failed', 'expired', 'not_enabled', 'denied')
  )
);
CREATE UNIQUE INDEX orders_track_token_idx ON orders (track_token);
CREATE INDEX orders_branch_created_idx ON orders (branch_id, created_at);
CREATE INDEX orders_tenant_created_idx ON orders (tenant_id, created_at);
CREATE INDEX orders_tenant_status_idx ON orders (tenant_id, status);
CREATE UNIQUE INDEX orders_active_pos_idx ON orders (branch_id, pos_number)
  WHERE status IN ('preparing', 'ready');

CREATE TABLE order_events (
  id serial PRIMARY KEY,
  tenant_id integer NOT NULL REFERENCES tenants (id),
  branch_id integer NOT NULL REFERENCES branches (id),
  order_id integer REFERENCES orders (id),
  pos_number text,
  type text NOT NULL,
  message text NOT NULL,
  actor_name text NOT NULL DEFAULT 'System',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_tenant_idx ON order_events (tenant_id, created_at);
CREATE INDEX order_events_order_idx ON order_events (order_id);

CREATE TABLE push_subscriptions (
  id serial PRIMARY KEY,
  order_id integer NOT NULL REFERENCES orders (id),
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX push_order_endpoint_idx ON push_subscriptions (order_id, endpoint);

CREATE TABLE kv (
  key text PRIMARY KEY,
  value text NOT NULL
);
