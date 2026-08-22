-- Phase 8: Analytics + Advanced Dashboard
--
-- Adds 8 new read-only analytics RPCs plus 3 supporting indexes. Nothing here
-- edits or replaces the 5 existing dashboard_* RPCs from migration 0002, nor
-- customers_list/customers_stats from migration 0009 — those stay exactly as
-- they are and keep being used as-is by the existing dashboard/customers UI.
--
-- Design notes (why these 8 RPCs and not the 8 the spec suggested by name):
--   * "Compare with previous period" (Revenue/Orders/Customers/AOV deltas)
--     needs no new RPC at all — the app calls the EXISTING dashboard_summary
--     RPC twice (current range, then a same-length previous range computed
--     in TS), and the existing dashboard_revenue_series RPC twice for the
--     revenue-trend comparison overlay. This is the most literal form of
--     "reuse existing RPCs, don't build a parallel system."
--   * analytics_order_breakdown / analytics_order_series fill the one real
--     gap in the existing order RPCs: they only ever counted `payment_status
--     = 'paid'`. These two add the Pending/Failed/Cancelled/Refunded/Total
--     breakdown the spec asks for, still against the same orders table and
--     the same created_at-based range convention.
--   * Every RPC that logically produces one dashboard "card" or "row" of
--     mixed-shape data (payment method breakdown, digital product list)
--     returns that nested piece as a single jsonb column instead of a
--     second RPC, per "do not create unnecessary RPCs; group related
--     metrics where practical."
--   * All financial filtering is payment_status = 'paid' AND created_at in
--     [_from, _to) — identical to dashboard_summary / dashboard_revenue_series
--     / dashboard_top_products / customers_list. Nothing here redefines
--     "paid revenue".
--   * All functions are LANGUAGE sql STABLE SET search_path TO 'public' with
--     no SECURITY DEFINER (i.e. SECURITY INVOKER), exactly like every prior
--     dashboard/customers RPC. _workspace_id is just a query filter, never a
--     security boundary — RLS on orders/customers/payments/products/etc.
--     still applies underneath every one of these on top of the explicit
--     filter, so a caller who is not a member of _workspace_id gets zero
--     rows back regardless of what id they pass in.
--   * Every function that returns "summary" style scalars uses either a
--     plain aggregate with no GROUP BY (always exactly 1 row, zero-filled)
--     or a FROM-less SELECT of correlated scalar subqueries (also always
--     exactly 1 row). Never a bare join of possibly-empty CTEs, which could
--     silently return 0 rows and break the "never crash on empty data"
--     requirement.

-- ---------------------------------------------------------------------------
-- Supporting indexes (only 3 — justified by the new query shapes below, not
-- added blindly). Existing idx_orders_workspace_paid_created already covers
-- every *paid-only* range scan; these three cover the new *all-status*
-- range scans (order breakdown / order series) and the new payments /
-- download_events range scans (payment performance, download performance).
-- ---------------------------------------------------------------------------

create index if not exists idx_orders_workspace_created
  on public.orders (workspace_id, created_at);

create index if not exists idx_payments_workspace_status_created
  on public.payments (workspace_id, status, created_at);

create index if not exists idx_download_events_workspace_accessed
  on public.download_events (workspace_id, accessed_at);

-- ---------------------------------------------------------------------------
-- 1. analytics_order_breakdown — Total / Paid / Pending / Processing /
--    Completed / Cancelled / Failed / Refunded order counts for the range.
--    Paid/Pending/Failed read payment_status; Cancelled/Processing/Completed
--    read status — the two columns are never conflated (Phase 8 spec §9).
--    Refunded checks either column, since a refund can be recorded as
--    payment_status='refunded' or status='refunded' depending on flow.
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_order_breakdown(uuid, timestamptz, timestamptz);
create or replace function public.analytics_order_breakdown(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz
)
returns table (
  total_orders_count bigint,
  paid_orders_count bigint,
  pending_orders_count bigint,
  processing_orders_count bigint,
  completed_orders_count bigint,
  cancelled_orders_count bigint,
  failed_orders_count bigint,
  refunded_orders_count bigint
)
language sql
stable
set search_path to 'public'
as $$
  select
    count(*)::bigint as total_orders_count,
    count(*) filter (where payment_status = 'paid')::bigint as paid_orders_count,
    count(*) filter (where payment_status = 'pending')::bigint as pending_orders_count,
    count(*) filter (where status = 'processing')::bigint as processing_orders_count,
    count(*) filter (where status = 'completed')::bigint as completed_orders_count,
    count(*) filter (where status = 'cancelled')::bigint as cancelled_orders_count,
    count(*) filter (where payment_status = 'failed')::bigint as failed_orders_count,
    count(*) filter (where payment_status = 'refunded' or status = 'refunded')::bigint as refunded_orders_count
  from public.orders
  where workspace_id = _workspace_id
    and created_at >= _from
    and created_at < _to;
$$;

-- ---------------------------------------------------------------------------
-- 2. analytics_order_series — day-by-day Paid / Pending / Failed order
--    counts, same tz-aware generate_series shape as dashboard_orders_series
--    (which only ever returned the paid count).
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_order_series(uuid, timestamptz, timestamptz, text);
create or replace function public.analytics_order_series(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz,
  _tz text default 'Asia/Jakarta'
)
returns table (day date, paid_count bigint, pending_count bigint, failed_count bigint)
language sql
stable
set search_path to 'public'
as $$
  with days as (
    select generate_series(
      (_from at time zone _tz)::date,
      ((_to - interval '1 microsecond') at time zone _tz)::date,
      interval '1 day'
    )::date as day
  ),
  agg as (
    select
      (created_at at time zone _tz)::date as day,
      count(*) filter (where payment_status = 'paid') as paid_count,
      count(*) filter (where payment_status = 'pending') as pending_count,
      count(*) filter (where payment_status = 'failed') as failed_count
    from public.orders
    where workspace_id = _workspace_id
      and created_at >= _from
      and created_at < _to
    group by 1
  )
  select
    d.day,
    coalesce(a.paid_count, 0)::bigint as paid_count,
    coalesce(a.pending_count, 0)::bigint as pending_count,
    coalesce(a.failed_count, 0)::bigint as failed_count
  from days d
  left join agg a using (day)
  order by d.day;
$$;

-- ---------------------------------------------------------------------------
-- 3. analytics_revenue_by_weekday — paid revenue + order count grouped by
--    ISO day-of-week (1=Monday..7=Sunday), tz-aware. Optional insight
--    (Phase 8 spec §29/30). Missing weekdays (no paid orders that weekday
--    in range) simply don't appear in the result — the TS layer fills in
--    all 7 with zero defaults before rendering, same "never fabricate a
--    row, always fill zero explicitly in the app layer" approach as the
--    date-series RPCs above.
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_revenue_by_weekday(uuid, timestamptz, timestamptz, text);
create or replace function public.analytics_revenue_by_weekday(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz,
  _tz text default 'Asia/Jakarta'
)
returns table (dow int, revenue numeric, orders_count bigint)
language sql
stable
set search_path to 'public'
as $$
  select
    extract(isodow from (created_at at time zone _tz))::int as dow,
    coalesce(sum(total), 0)::numeric as revenue,
    count(*)::bigint as orders_count
  from public.orders
  where workspace_id = _workspace_id
    and payment_status = 'paid'
    and created_at >= _from
    and created_at < _to
  group by 1
  order by 1;
$$;

-- ---------------------------------------------------------------------------
-- 4. analytics_product_performance — Product / Orders / Units Sold /
--    Revenue / AOV table, sorted by revenue desc, caller-controlled limit
--    (Top 10/25/50 toggle passes _limit). % of Revenue is intentionally NOT
--    computed here — the app already has the period's total paid revenue
--    from dashboard_summary, so it divides client-side instead of this RPC
--    re-deriving (and risking disagreeing with) that same total.
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_product_performance(uuid, timestamptz, timestamptz, integer);
create or replace function public.analytics_product_performance(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz,
  _limit integer default 10
)
returns table (
  product_id uuid,
  product_name text,
  product_type text,
  orders_count bigint,
  units_sold bigint,
  revenue numeric,
  aov numeric
)
language sql
stable
set search_path to 'public'
as $$
  select
    oi.product_id,
    oi.product_name,
    coalesce(p.type, 'digital') as product_type,
    count(distinct oi.order_id)::bigint as orders_count,
    coalesce(sum(oi.quantity), 0)::bigint as units_sold,
    coalesce(sum(oi.total), 0)::numeric as revenue,
    case
      when count(distinct oi.order_id) > 0
        then round(coalesce(sum(oi.total), 0) / count(distinct oi.order_id), 2)
      else 0
    end::numeric as aov
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  left join public.products p on p.id = oi.product_id
  where o.workspace_id = _workspace_id
    and o.payment_status = 'paid'
    and o.created_at >= _from
    and o.created_at < _to
  group by oi.product_id, oi.product_name, p.type
  order by revenue desc
  limit greatest(_limit, 0);
$$;

-- ---------------------------------------------------------------------------
-- 5. analytics_customer_performance — customer insight cards + revenue-by-
--    segment breakdown for the range. Segment (new/returning/vip) is always
--    computed from LIFETIME paid orders/spend, exactly the Phase 7
--    classifyCustomer() rule (see src/lib/customers/segmentation.ts and
--    migration 0009's customers_stats) — never re-derived per range. What
--    IS range-scoped is which customers count as "active" (>=1 paid order
--    in [_from,_to)) and how much revenue is attributed to each segment
--    for this range. Repeat purchase rate's numerator (lifetime_paid_orders
--    >= 2) is also lifetime, per Phase 8 spec §12's exact definition; the
--    denominator here is "active in this period" customers, matching the
--    date-range-filtered dashboard context (see migration header note).
--    Built as a single FROM-less SELECT of scalar subqueries so it always
--    returns exactly one row, even with zero customers/zero orders.
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_customer_performance(uuid, timestamptz, timestamptz, numeric, integer);
create or replace function public.analytics_customer_performance(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz,
  _vip_threshold numeric default 1000000,
  _inactivity_days integer default 90
)
returns table (
  active_customers_count bigint,
  new_segment_count bigint,
  returning_segment_count bigint,
  vip_segment_count bigint,
  repeat_customers_count bigint,
  revenue_from_new numeric,
  revenue_from_returning numeric,
  revenue_from_vip numeric,
  highest_spending_customer_id uuid,
  highest_spending_customer_name text,
  highest_spending_amount numeric,
  most_orders_customer_id uuid,
  most_orders_customer_name text,
  most_orders_count bigint,
  newest_customer_id uuid,
  newest_customer_name text,
  newest_customer_created_at timestamptz
)
language sql
stable
set search_path to 'public'
as $$
  with lifetime as (
    select
      o.customer_id,
      count(*)::bigint as lifetime_paid_orders,
      coalesce(sum(o.total), 0)::numeric as lifetime_spent
    from public.orders o
    where o.workspace_id = _workspace_id
      and o.payment_status = 'paid'
      and o.customer_id is not null
    group by o.customer_id
  ),
  period as (
    select
      o.customer_id,
      coalesce(sum(o.total), 0)::numeric as period_revenue,
      count(*)::bigint as period_orders
    from public.orders o
    where o.workspace_id = _workspace_id
      and o.payment_status = 'paid'
      and o.customer_id is not null
      and o.created_at >= _from
      and o.created_at < _to
    group by o.customer_id
  ),
  active as (
    select
      p.customer_id,
      p.period_revenue,
      p.period_orders,
      coalesce(l.lifetime_paid_orders, 0) as lifetime_paid_orders,
      coalesce(l.lifetime_spent, 0) as lifetime_spent,
      case
        when coalesce(l.lifetime_spent, 0) >= _vip_threshold and coalesce(l.lifetime_paid_orders, 0) > 0 then 'vip'
        when coalesce(l.lifetime_paid_orders, 0) >= 2 then 'returning'
        when coalesce(l.lifetime_paid_orders, 0) = 1 then 'new'
        else null
      end as segment
    from period p
    left join lifetime l on l.customer_id = p.customer_id
  ),
  newest as (
    select c.id, c.name, c.email, c.created_at
    from public.customers c
    where c.workspace_id = _workspace_id
      and c.archived = false
      and c.created_at >= _from
      and c.created_at < _to
    order by c.created_at desc
    limit 1
  )
  select
    (select count(*) from active)::bigint as active_customers_count,
    (select count(*) filter (where segment = 'new') from active)::bigint as new_segment_count,
    (select count(*) filter (where segment = 'returning') from active)::bigint as returning_segment_count,
    (select count(*) filter (where segment = 'vip') from active)::bigint as vip_segment_count,
    (select count(*) filter (where lifetime_paid_orders >= 2) from active)::bigint as repeat_customers_count,
    (select coalesce(sum(period_revenue) filter (where segment = 'new'), 0) from active)::numeric as revenue_from_new,
    (select coalesce(sum(period_revenue) filter (where segment = 'returning'), 0) from active)::numeric as revenue_from_returning,
    (select coalesce(sum(period_revenue) filter (where segment = 'vip'), 0) from active)::numeric as revenue_from_vip,
    (select a.customer_id from active a order by a.period_revenue desc limit 1) as highest_spending_customer_id,
    (
      select coalesce(nullif(c.name, ''), c.email)
      from public.customers c
      where c.id = (select a.customer_id from active a order by a.period_revenue desc limit 1)
    ) as highest_spending_customer_name,
    (select a.period_revenue from active a order by a.period_revenue desc limit 1) as highest_spending_amount,
    (select a.customer_id from active a order by a.period_orders desc limit 1) as most_orders_customer_id,
    (
      select coalesce(nullif(c.name, ''), c.email)
      from public.customers c
      where c.id = (select a.customer_id from active a order by a.period_orders desc limit 1)
    ) as most_orders_customer_name,
    (select a.period_orders from active a order by a.period_orders desc limit 1) as most_orders_count,
    (select n.id from newest n) as newest_customer_id,
    (select coalesce(nullif(n.name, ''), n.email) from newest n) as newest_customer_name,
    (select n.created_at from newest n) as newest_customer_created_at;
$$;

-- ---------------------------------------------------------------------------
-- 6. analytics_payment_performance — Duitku payment success/failure/pending
--    counts + revenue for the range, plus payment method breakdown as a
--    nested jsonb array. method_breakdown only ever contains rows where
--    payment_method is not null; if the app finds it empty (which it will
--    today — see migration header for why payment_method is never actually
--    written by the current webhook flow) it must render "Payment method
--    tracking belum tersedia" instead of an empty chart, never fabricate
--    percentages from zero rows.
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_payment_performance(uuid, timestamptz, timestamptz);
create or replace function public.analytics_payment_performance(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz
)
returns table (
  total_payments bigint,
  paid_count bigint,
  failed_count bigint,
  pending_count bigint,
  expired_count bigint,
  cancelled_count bigint,
  refunded_count bigint,
  paid_revenue numeric,
  method_breakdown jsonb
)
language sql
stable
set search_path to 'public'
as $$
  with base as (
    select *
    from public.payments
    where workspace_id = _workspace_id
      and created_at >= _from
      and created_at < _to
  ),
  methods as (
    select
      payment_method,
      count(*)::bigint as transactions_count,
      coalesce(sum(amount), 0)::numeric as revenue
    from base
    where status = 'paid' and payment_method is not null
    group by payment_method
  )
  select
    (select count(*) from base)::bigint as total_payments,
    (select count(*) filter (where status = 'paid') from base)::bigint as paid_count,
    (select count(*) filter (where status = 'failed') from base)::bigint as failed_count,
    (select count(*) filter (where status in ('pending', 'processing')) from base)::bigint as pending_count,
    (select count(*) filter (where status = 'expired') from base)::bigint as expired_count,
    (select count(*) filter (where status = 'cancelled') from base)::bigint as cancelled_count,
    (select count(*) filter (where status = 'refunded') from base)::bigint as refunded_count,
    (select coalesce(sum(amount) filter (where status = 'paid'), 0) from base)::numeric as paid_revenue,
    (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'method', payment_method,
            'transactionsCount', transactions_count,
            'revenue', revenue
          )
          order by revenue desc
        ),
        '[]'::jsonb
      )
      from methods
    ) as method_breakdown;
$$;

-- ---------------------------------------------------------------------------
-- 7. analytics_order_form_performance — Form / Submissions / Orders / Paid
--    Orders / Revenue. Views/conversion are deliberately absent: order_forms
--    and order_form_submissions have no view-tracking column in this schema
--    (confirmed by inspection), so the app must render "Views belum
--    tersedia" and skip conversion entirely rather than estimate it.
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_order_form_performance(uuid, timestamptz, timestamptz, integer);
create or replace function public.analytics_order_form_performance(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz,
  _limit integer default 10
)
returns table (
  order_form_id uuid,
  order_form_name text,
  submissions_count bigint,
  orders_count bigint,
  paid_orders_count bigint,
  revenue numeric
)
language sql
stable
set search_path to 'public'
as $$
  select
    f.id as order_form_id,
    f.name as order_form_name,
    (
      select count(*)::bigint
      from public.order_form_submissions s
      where s.order_form_id = f.id
        and s.created_at >= _from
        and s.created_at < _to
    ) as submissions_count,
    count(o.id)::bigint as orders_count,
    count(o.id) filter (where o.payment_status = 'paid')::bigint as paid_orders_count,
    coalesce(sum(o.total) filter (where o.payment_status = 'paid'), 0)::numeric as revenue
  from public.order_forms f
  left join public.orders o
    on o.order_form_id = f.id
    and o.created_at >= _from
    and o.created_at < _to
  where f.workspace_id = _workspace_id
  group by f.id, f.name
  order by revenue desc
  limit greatest(_limit, 0);
$$;

-- ---------------------------------------------------------------------------
-- 8. analytics_download_performance — download totals + unique downloaders
--    + Digital vs Physical revenue/orders breakdown (products.type is the
--    sole source of truth per Phase 8 spec §28) + a digital-product list
--    (Product / Orders / Revenue / Downloads) as nested jsonb, covering
--    both the "top downloaded products" and "Digital Product Performance"
--    table from one query. Never selects download_events.ip_hash or
--    .user_agent (same rule as Phase 7/Phase 6 download queries).
-- ---------------------------------------------------------------------------

drop function if exists public.analytics_download_performance(uuid, timestamptz, timestamptz, integer);
create or replace function public.analytics_download_performance(
  _workspace_id uuid,
  _from timestamptz,
  _to timestamptz,
  _limit integer default 10
)
returns table (
  total_downloads bigint,
  unique_customers_downloading bigint,
  digital_revenue numeric,
  digital_orders_count bigint,
  physical_revenue numeric,
  physical_orders_count bigint,
  digital_products jsonb
)
language sql
stable
set search_path to 'public'
as $$
  with dl as (
    select de.id, de.product_id, o.customer_id
    from public.download_events de
    join public.orders o on o.id = de.order_id
    where de.workspace_id = _workspace_id
      and de.accessed_at >= _from
      and de.accessed_at < _to
  ),
  paid_items as (
    select oi.product_id, oi.order_id, oi.total
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where o.workspace_id = _workspace_id
      and o.payment_status = 'paid'
      and o.created_at >= _from
      and o.created_at < _to
  ),
  digital_rev as (
    select
      coalesce(sum(pi.total), 0)::numeric as revenue,
      count(distinct pi.order_id)::bigint as orders_count
    from paid_items pi
    join public.products p on p.id = pi.product_id
    where p.type = 'digital'
  ),
  physical_rev as (
    select
      coalesce(sum(pi.total), 0)::numeric as revenue,
      count(distinct pi.order_id)::bigint as orders_count
    from paid_items pi
    join public.products p on p.id = pi.product_id
    where p.type = 'physical'
  ),
  digital_products_agg as (
    select
      p.id as product_id,
      p.name as product_name,
      count(distinct pi.order_id)::bigint as orders_count,
      coalesce(sum(pi.total), 0)::numeric as revenue,
      (select count(*)::bigint from dl where dl.product_id = p.id) as downloads_count
    from paid_items pi
    join public.products p on p.id = pi.product_id and p.type = 'digital'
    group by p.id, p.name
    order by revenue desc
    limit greatest(_limit, 0)
  )
  select
    (select count(*) from dl)::bigint as total_downloads,
    (select count(distinct customer_id) from dl where customer_id is not null)::bigint as unique_customers_downloading,
    (select revenue from digital_rev) as digital_revenue,
    (select orders_count from digital_rev) as digital_orders_count,
    (select revenue from physical_rev) as physical_revenue,
    (select orders_count from physical_rev) as physical_orders_count,
    (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'productId', product_id,
            'productName', product_name,
            'ordersCount', orders_count,
            'revenue', revenue,
            'downloadsCount', downloads_count
          )
        ),
        '[]'::jsonb
      )
      from digital_products_agg
    ) as digital_products;
$$;

-- ---------------------------------------------------------------------------
-- Grants — same authenticated-role execute grant as every prior dashboard /
-- customers RPC. RLS on the underlying tables still applies on top of this.
-- ---------------------------------------------------------------------------

grant execute on function public.analytics_order_breakdown(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.analytics_order_series(uuid, timestamptz, timestamptz, text) to authenticated;
grant execute on function public.analytics_revenue_by_weekday(uuid, timestamptz, timestamptz, text) to authenticated;
grant execute on function public.analytics_product_performance(uuid, timestamptz, timestamptz, integer) to authenticated;
grant execute on function public.analytics_customer_performance(uuid, timestamptz, timestamptz, numeric, integer) to authenticated;
grant execute on function public.analytics_payment_performance(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.analytics_order_form_performance(uuid, timestamptz, timestamptz, integer) to authenticated;
grant execute on function public.analytics_download_performance(uuid, timestamptz, timestamptz, integer) to authenticated;
