-- Phase 2: Commerce foundation + real dashboard metrics
-- products, customers, orders, order_items + RLS + dashboard aggregation RPCs
--
-- Definitions used throughout this migration and the dashboard UI:
--   "valid / successful order"  = orders.payment_status = 'paid'
--   Revenue, Orders count, Customers count, Average Order Value, the revenue
--   chart and the orders chart are all computed from paid orders only, so the
--   numbers on the dashboard are internally consistent with each other.

-- =========================
-- products
-- =========================
create table public.products (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  slug text not null,
  type text not null default 'other'
    check (type in ('ebook','course','template','pdf','video','membership','other')),
  price numeric(14,2) not null default 0 check (price >= 0),
  status text not null default 'draft' check (status in ('draft','active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

alter table public.products enable row level security;

-- =========================
-- customers
-- =========================
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null default '',
  email text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, email)
);

alter table public.customers enable row level security;

-- =========================
-- orders
-- =========================
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending','processing','completed','cancelled','refunded')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending','paid','failed','refunded')),
  currency text not null default 'IDR',
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

-- =========================
-- order_items
-- =========================
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity int not null default 1 check (quantity > 0),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  total numeric(14,2) not null default 0 check (total >= 0)
);

alter table public.order_items enable row level security;

-- =========================
-- policies: products
-- =========================
create policy "products_select_member" on public.products
  for select using (public.is_workspace_member(workspace_id));

create policy "products_insert_editor" on public.products
  for insert with check (public.has_workspace_role(workspace_id, array['owner','admin','editor']));

create policy "products_update_editor" on public.products
  for update using (public.has_workspace_role(workspace_id, array['owner','admin','editor']));

create policy "products_delete_admin" on public.products
  for delete using (public.has_workspace_role(workspace_id, array['owner','admin']));

-- =========================
-- policies: customers
-- =========================
create policy "customers_select_member" on public.customers
  for select using (public.is_workspace_member(workspace_id));

create policy "customers_insert_staff" on public.customers
  for insert with check (public.has_workspace_role(workspace_id, array['owner','admin','editor','support']));

create policy "customers_update_staff" on public.customers
  for update using (public.has_workspace_role(workspace_id, array['owner','admin','editor','support']));

create policy "customers_delete_admin" on public.customers
  for delete using (public.has_workspace_role(workspace_id, array['owner','admin']));

-- =========================
-- policies: orders
-- =========================
create policy "orders_select_member" on public.orders
  for select using (public.is_workspace_member(workspace_id));

create policy "orders_insert_staff" on public.orders
  for insert with check (public.has_workspace_role(workspace_id, array['owner','admin','editor','support']));

create policy "orders_update_staff" on public.orders
  for update using (public.has_workspace_role(workspace_id, array['owner','admin','editor','support']));

create policy "orders_delete_admin" on public.orders
  for delete using (public.has_workspace_role(workspace_id, array['owner','admin']));

-- =========================
-- policies: order_items (scoped via parent order's workspace)
-- =========================
create policy "order_items_select_member" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and public.is_workspace_member(o.workspace_id)
    )
  );

create policy "order_items_insert_staff" on public.order_items
  for insert with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and public.has_workspace_role(o.workspace_id, array['owner','admin','editor','support'])
    )
  );

create policy "order_items_update_staff" on public.order_items
  for update using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and public.has_workspace_role(o.workspace_id, array['owner','admin','editor','support'])
    )
  );

create policy "order_items_delete_admin" on public.order_items
  for delete using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and public.has_workspace_role(o.workspace_id, array['owner','admin'])
    )
  );

-- =========================
-- updated_at triggers
-- =========================
create trigger set_updated_at_products
  before update on public.products
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_customers
  before update on public.customers
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_orders
  before update on public.orders
  for each row execute procedure public.set_updated_at();

-- =========================
-- indexes
-- =========================
create index idx_products_workspace on public.products(workspace_id);
create index idx_customers_workspace on public.customers(workspace_id);
create index idx_orders_workspace on public.orders(workspace_id);
create index idx_orders_workspace_paid_created on public.orders(workspace_id, payment_status, created_at);
create index idx_orders_customer on public.orders(customer_id);
create index idx_order_items_order on public.order_items(order_id);
create index idx_order_items_product on public.order_items(product_id);

-- =========================
-- RPC: dashboard summary (revenue, paid orders, unique customers)
-- SECURITY INVOKER (default) so RLS on `orders` still applies to the caller;
-- the _workspace_id filter is for correctness/perf, RLS is the real boundary.
-- =========================
create or replace function public.dashboard_summary(_workspace_id uuid, _from timestamptz, _to timestamptz)
returns table(revenue numeric, orders_count bigint, customers_count bigint)
language sql
stable
set search_path = public
as $$
  select
    coalesce(sum(total), 0)::numeric as revenue,
    count(*)::bigint as orders_count,
    count(distinct customer_id)::bigint as customers_count
  from public.orders
  where workspace_id = _workspace_id
    and payment_status = 'paid'
    and created_at >= _from
    and created_at < _to;
$$;

grant execute on function public.dashboard_summary(uuid, timestamptz, timestamptz) to authenticated;

-- =========================
-- RPC: revenue series (day-bucketed, zero-filled, timezone aware)
-- =========================
create or replace function public.dashboard_revenue_series(
  _workspace_id uuid, _from timestamptz, _to timestamptz, _tz text default 'Asia/Jakarta'
)
returns table(day date, revenue numeric)
language sql
stable
set search_path = public
as $$
  with days as (
    select generate_series(
      (_from at time zone _tz)::date,
      ((_to - interval '1 microsecond') at time zone _tz)::date,
      interval '1 day'
    )::date as day
  ),
  agg as (
    select (created_at at time zone _tz)::date as day, sum(total) as revenue
    from public.orders
    where workspace_id = _workspace_id
      and payment_status = 'paid'
      and created_at >= _from
      and created_at < _to
    group by 1
  )
  select d.day, coalesce(a.revenue, 0)::numeric as revenue
  from days d
  left join agg a using (day)
  order by d.day;
$$;

grant execute on function public.dashboard_revenue_series(uuid, timestamptz, timestamptz, text) to authenticated;

-- =========================
-- RPC: orders series (day-bucketed, zero-filled, timezone aware)
-- =========================
create or replace function public.dashboard_orders_series(
  _workspace_id uuid, _from timestamptz, _to timestamptz, _tz text default 'Asia/Jakarta'
)
returns table(day date, orders_count bigint)
language sql
stable
set search_path = public
as $$
  with days as (
    select generate_series(
      (_from at time zone _tz)::date,
      ((_to - interval '1 microsecond') at time zone _tz)::date,
      interval '1 day'
    )::date as day
  ),
  agg as (
    select (created_at at time zone _tz)::date as day, count(*) as orders_count
    from public.orders
    where workspace_id = _workspace_id
      and payment_status = 'paid'
      and created_at >= _from
      and created_at < _to
    group by 1
  )
  select d.day, coalesce(a.orders_count, 0)::bigint as orders_count
  from days d
  left join agg a using (day)
  order by d.day;
$$;

grant execute on function public.dashboard_orders_series(uuid, timestamptz, timestamptz, text) to authenticated;

-- =========================
-- RPC: top products by revenue
-- =========================
create or replace function public.dashboard_top_products(
  _workspace_id uuid, _from timestamptz, _to timestamptz, _limit int default 5
)
returns table(product_id uuid, product_name text, orders_count bigint, revenue numeric)
language sql
stable
set search_path = public
as $$
  select
    oi.product_id,
    oi.product_name,
    count(distinct oi.order_id)::bigint as orders_count,
    sum(oi.total)::numeric as revenue
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.workspace_id = _workspace_id
    and o.payment_status = 'paid'
    and o.created_at >= _from
    and o.created_at < _to
  group by oi.product_id, oi.product_name
  order by revenue desc
  limit _limit;
$$;

grant execute on function public.dashboard_top_products(uuid, timestamptz, timestamptz, int) to authenticated;

-- =========================
-- RPC: recent orders (with customer + product summary)
-- =========================
create or replace function public.dashboard_recent_orders(_workspace_id uuid, _limit int default 10)
returns table(
  order_id uuid,
  customer_name text,
  customer_email text,
  product_summary text,
  total numeric,
  currency text,
  payment_status text,
  status text,
  created_at timestamptz
)
language sql
stable
set search_path = public
as $$
  select
    o.id as order_id,
    coalesce(nullif(c.name, ''), c.email, 'Pelanggan') as customer_name,
    c.email as customer_email,
    (
      select string_agg(oi.product_name, ', ' order by oi.product_name)
      from public.order_items oi
      where oi.order_id = o.id
    ) as product_summary,
    o.total,
    o.currency,
    o.payment_status,
    o.status,
    o.created_at
  from public.orders o
  left join public.customers c on c.id = o.customer_id
  where o.workspace_id = _workspace_id
  order by o.created_at desc
  limit _limit;
$$;

grant execute on function public.dashboard_recent_orders(uuid, int) to authenticated;
