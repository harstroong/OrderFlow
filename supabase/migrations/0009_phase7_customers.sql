-- Phase 7: Customers / Light CRM
--
-- Adds:
--   1. customers.archived — soft-archive flag. Customers are never hard-deleted
--      when they have order history (per product decision); archiving hides
--      them from the default Customers list without touching any historical
--      order/payment/download data.
--   2. customer_notes — private, workspace-internal notes attached to a
--      customer. Never shown to the customer themselves (no public route
--      reads this table). Full CRUD, RLS-gated same as other staff tables.
--   3. customers_list() — paginated, filterable, sortable list RPC. Mirrors
--      the orders_list() pattern from migration 0002 (phase2_commerce_dashboard):
--      single CTE aggregation + window-function total_count, STABLE, search_path
--      pinned. This avoids N+1 queries when computing each customer's paid
--      order count / lifetime spend / last paid date for a whole page of rows.
--   4. customers_stats() — same aggregation, unpaginated, for the four top
--      stat cards (Total/New/Returning/VIP) plus Inactive count and optional
--      revenue-from-customers figure.
--
-- Segmentation thresholds (VIP >= Rp1.000.000 lifetime paid revenue, Inactive
-- = no paid order in 90 days) are NOT hardcoded here — both RPCs take them as
-- parameters so the single source of truth stays in
-- src/lib/customers/segmentation.ts on the TypeScript side, and the app
-- always passes VIP_THRESHOLD_IDR / INACTIVITY_DAYS from that module into
-- these functions. Defaults on the parameters match that module only as a
-- safety net for direct SQL use.
--
-- Nothing in this migration touches orders/payments/products RLS or any
-- existing table's columns — only customers gets one new column.

-- 1. Soft-archive flag for customers.
alter table public.customers
  add column if not exists archived boolean not null default false;

create index if not exists idx_customers_workspace_archived
  on public.customers (workspace_id, archived);

-- 2. Private internal notes on a customer.
create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  content text not null check (btrim(content) <> ''),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customer_notes_workspace_customer
  on public.customer_notes (workspace_id, customer_id, created_at desc);

create index if not exists idx_customer_notes_created_by
  on public.customer_notes (created_by);

drop trigger if exists set_customer_notes_updated_at on public.customer_notes;
create trigger set_customer_notes_updated_at
  before update on public.customer_notes
  for each row execute function public.set_updated_at();

alter table public.customer_notes enable row level security;

drop policy if exists customer_notes_select_member on public.customer_notes;
create policy customer_notes_select_member
  on public.customer_notes for select
  using (public.is_workspace_member(workspace_id));

drop policy if exists customer_notes_insert_staff on public.customer_notes;
create policy customer_notes_insert_staff
  on public.customer_notes for insert
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']));

drop policy if exists customer_notes_update_staff on public.customer_notes;
create policy customer_notes_update_staff
  on public.customer_notes for update
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']));

drop policy if exists customer_notes_delete_admin on public.customer_notes;
create policy customer_notes_delete_admin
  on public.customer_notes for delete
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

-- 3. Paginated / filterable / sortable customers list, aggregated server-side.
drop function if exists public.customers_list(uuid, text, text, text, integer, integer, numeric, integer, boolean);
create or replace function public.customers_list(
  _workspace_id uuid,
  _segment text default null,             -- 'all' | 'new' | 'returning' | 'vip' | 'inactive' | null (= 'all')
  _search text default null,
  _sort text default 'newest',            -- 'newest' | 'oldest' | 'highest_spend' | 'most_orders' | 'recent_purchase'
  _limit integer default 25,
  _offset integer default 0,
  _vip_threshold numeric default 1000000,
  _inactivity_days integer default 90,
  _archived boolean default false
)
returns table (
  customer_id uuid,
  name text,
  email text,
  phone text,
  paid_orders_count bigint,
  total_spent numeric,
  first_paid_at timestamptz,
  last_paid_at timestamptz,
  created_at timestamptz,
  segment text,
  is_inactive boolean,
  total_count bigint
)
language sql
stable
set search_path to 'public'
as $$
  with paid_agg as (
    select
      o.customer_id,
      count(*)::bigint as paid_orders_count,
      coalesce(sum(o.total), 0)::numeric as total_spent,
      min(o.paid_at) as first_paid_at,
      max(o.paid_at) as last_paid_at
    from public.orders o
    where o.workspace_id = _workspace_id
      and o.payment_status = 'paid'
      and o.customer_id is not null
    group by o.customer_id
  ),
  base as (
    select
      c.id as customer_id,
      c.name,
      c.email,
      c.phone,
      coalesce(pa.paid_orders_count, 0) as paid_orders_count,
      coalesce(pa.total_spent, 0) as total_spent,
      pa.first_paid_at,
      pa.last_paid_at,
      c.created_at,
      case
        when coalesce(pa.total_spent, 0) >= _vip_threshold and coalesce(pa.paid_orders_count, 0) > 0 then 'vip'
        when coalesce(pa.paid_orders_count, 0) >= 2 then 'returning'
        when coalesce(pa.paid_orders_count, 0) = 1 then 'new'
        else null
      end as segment,
      (
        pa.last_paid_at is null
        or pa.last_paid_at < now() - (_inactivity_days || ' days')::interval
      ) as is_inactive
    from public.customers c
    left join paid_agg pa on pa.customer_id = c.id
    where c.workspace_id = _workspace_id
      and c.archived = _archived
      and (
        _search is null or btrim(_search) = ''
        or c.name ilike '%' || _search || '%'
        or c.email ilike '%' || _search || '%'
        or c.phone ilike '%' || _search || '%'
      )
      and (
        _segment is null or _segment = 'all'
        or (_segment = 'inactive' and (
          pa.last_paid_at is null or pa.last_paid_at < now() - (_inactivity_days || ' days')::interval
        ))
        or (_segment = 'vip' and coalesce(pa.total_spent, 0) >= _vip_threshold and coalesce(pa.paid_orders_count, 0) > 0)
        or (_segment = 'returning' and coalesce(pa.paid_orders_count, 0) >= 2
            and coalesce(pa.total_spent, 0) < _vip_threshold)
        or (_segment = 'new' and coalesce(pa.paid_orders_count, 0) = 1
            and coalesce(pa.total_spent, 0) < _vip_threshold)
      )
  )
  select
    b.customer_id, b.name, b.email, b.phone, b.paid_orders_count, b.total_spent,
    b.first_paid_at, b.last_paid_at, b.created_at, b.segment, b.is_inactive,
    count(*) over ()::bigint as total_count
  from base b
  order by
    case when _sort = 'oldest' then b.created_at end asc,
    case when _sort = 'highest_spend' then b.total_spent end desc,
    case when _sort = 'most_orders' then b.paid_orders_count end desc,
    case when _sort = 'recent_purchase' then b.last_paid_at end desc nulls last,
    case when _sort is null or _sort = 'newest' then b.created_at end desc,
    b.created_at desc
  limit greatest(_limit, 0)
  offset greatest(_offset, 0);
$$;

-- 4. Unpaginated aggregate stats for the top stat cards.
drop function if exists public.customers_stats(uuid, numeric, integer, boolean);
create or replace function public.customers_stats(
  _workspace_id uuid,
  _vip_threshold numeric default 1000000,
  _inactivity_days integer default 90,
  _archived boolean default false
)
returns table (
  total_customers bigint,
  new_customers bigint,
  returning_customers bigint,
  vip_customers bigint,
  inactive_customers bigint,
  revenue_from_customers numeric
)
language sql
stable
set search_path to 'public'
as $$
  with paid_agg as (
    select
      o.customer_id,
      count(*)::bigint as paid_orders_count,
      coalesce(sum(o.total), 0)::numeric as total_spent,
      max(o.paid_at) as last_paid_at
    from public.orders o
    where o.workspace_id = _workspace_id
      and o.payment_status = 'paid'
      and o.customer_id is not null
    group by o.customer_id
  ),
  base as (
    select
      c.id,
      coalesce(pa.paid_orders_count, 0) as paid_orders_count,
      coalesce(pa.total_spent, 0) as total_spent,
      pa.last_paid_at
    from public.customers c
    left join paid_agg pa on pa.customer_id = c.id
    where c.workspace_id = _workspace_id
      and c.archived = _archived
  )
  select
    count(*)::bigint as total_customers,
    count(*) filter (
      where paid_orders_count = 1 and total_spent < _vip_threshold
    )::bigint as new_customers,
    count(*) filter (
      where paid_orders_count >= 2 and total_spent < _vip_threshold
    )::bigint as returning_customers,
    count(*) filter (
      where total_spent >= _vip_threshold and paid_orders_count > 0
    )::bigint as vip_customers,
    count(*) filter (
      where last_paid_at is null or last_paid_at < now() - (_inactivity_days || ' days')::interval
    )::bigint as inactive_customers,
    coalesce(sum(total_spent), 0)::numeric as revenue_from_customers
  from base;
$$;

grant execute on function public.customers_list(uuid, text, text, text, integer, integer, numeric, integer, boolean) to authenticated;
grant execute on function public.customers_stats(uuid, numeric, integer, boolean) to authenticated;
