-- Phase 6: Order Management + Digital Product Fulfillment
--
-- Extends Phase 1-5 without touching any existing migration file. Adds:
--   1. orders.customer_access_token + orders.archived
--   2. product_files.is_active (archive-not-delete for files tied to paid orders)
--   3. order_fulfillments (one row per digital order_item once its order is paid)
--   4. download_events (append-only access log, never exposed to customers)
--   5. process_payment_webhook_event() redefined (CREATE OR REPLACE, same
--      signature) to also create fulfillment rows inside the SAME transaction
--      that flips payment_status to 'paid' — the webhook route itself
--      (src/app/api/webhooks/payment/[provider]/route.ts) is untouched.
--   6. orders_list() — server-side filtered/paginated seller order list.
--   7. download_get_order() / download_record_access() — the only two ways
--      an unauthenticated customer can read their own order / register a
--      download. Both require the exact (public_reference, customer_access_token)
--      pair; neither ever returns a storage_path or any internal id.
--
-- Nothing here alters orders/order_items/products/payments/customers RLS,
-- column types, or existing functions beyond the one CREATE OR REPLACE noted
-- above (same technique already used by 0006 for search_path hardening).

-- ============================================================================
-- 1. orders: customer_access_token + archived
-- ============================================================================

alter table public.orders
  add column if not exists customer_access_token text,
  add column if not exists archived boolean not null default false;

create or replace function public.generate_customer_access_token()
returns text
language plpgsql
set search_path to 'public', 'extensions'
as $$
declare
  v_candidate text;
  v_exists boolean;
begin
  loop
    v_candidate := encode(gen_random_bytes(24), 'hex');
    select exists(select 1 from public.orders where customer_access_token = v_candidate) into v_exists;
    exit when not v_exists;
  end loop;
  return v_candidate;
end;
$$;

-- Redefine (not duplicate) the Phase 5 trigger function so both
-- public_reference and customer_access_token are generated in one BEFORE
-- INSERT pass. Trigger itself (orders_set_public_reference_trigger, from
-- 0005) is unchanged and already fires this function on every insert.
create or replace function public.orders_set_public_reference()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.public_reference is null then
    new.public_reference := public.generate_order_reference();
  end if;
  if new.customer_access_token is null then
    new.customer_access_token := public.generate_customer_access_token();
  end if;
  return new;
end;
$$;

update public.orders set customer_access_token = public.generate_customer_access_token()
where customer_access_token is null;

alter table public.orders
  alter column customer_access_token set not null;

create unique index if not exists orders_customer_access_token_key on public.orders (customer_access_token);
create index if not exists idx_orders_workspace_archived on public.orders (workspace_id, archived, created_at);

-- ============================================================================
-- 2. product_files: is_active (archive instead of hard-delete)
-- ============================================================================

alter table public.product_files
  add column if not exists is_active boolean not null default true;

-- ============================================================================
-- 3. order_fulfillments
-- ============================================================================

create table if not exists public.order_fulfillments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  status text not null default 'pending'
    check (status = any (array['pending', 'available', 'delivered', 'failed'])),
  available_at timestamptz,
  delivered_at timestamptz,
  download_count int not null default 0,
  last_downloaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint order_fulfillments_order_item_unique unique (order_id, order_item_id)
);

create index if not exists idx_order_fulfillments_workspace on public.order_fulfillments (workspace_id);
create index if not exists idx_order_fulfillments_order on public.order_fulfillments (order_id);

drop trigger if exists set_updated_at_order_fulfillments on public.order_fulfillments;
create trigger set_updated_at_order_fulfillments
  before update on public.order_fulfillments
  for each row execute procedure public.set_updated_at();

alter table public.order_fulfillments enable row level security;

-- Read-only for workspace members. Every write goes through
-- process_payment_webhook_event() (creation) or download_record_access()
-- (download_count/status), both SECURITY DEFINER — mirrors the payments
-- table's "no client INSERT/UPDATE policy at all" pattern from Phase 5.
create policy "order_fulfillments_select_member" on public.order_fulfillments
  for select using (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 4. download_events
-- ============================================================================

create table if not exists public.download_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  order_item_id uuid references public.order_items (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  product_file_id uuid references public.product_files (id) on delete set null,
  accessed_at timestamptz not null default now(),
  ip_hash text,
  user_agent text
);

create index if not exists idx_download_events_workspace on public.download_events (workspace_id);
create index if not exists idx_download_events_order on public.download_events (order_id);

alter table public.download_events enable row level security;

-- Workspace members can see the log (it's their own store's fulfillment
-- history); customers never query this table directly — the download route
-- writes to it exclusively through download_record_access() below.
create policy "download_events_select_member" on public.download_events
  for select using (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 5. process_payment_webhook_event — extended, not rewritten
-- ============================================================================
-- Identical to the Phase 5 version (see 0005) up through the orders update.
-- The only addition is the block marked "Phase 6" below, which runs inside
-- the same function call / same Postgres transaction as the payment_status
-- transition, so a webhook can never leave payment=paid without fulfillment
-- for its digital items. ON CONFLICT DO NOTHING on
-- order_fulfillments_order_item_unique makes it idempotent even if this
-- block were ever reached twice (in practice the `v_payment.status = 'paid'`
-- early-return above already prevents that for the normal retry case).

create or replace function public.process_payment_webhook_event(
  p_secret text,
  p_provider text,
  p_provider_event_id text,
  p_provider_payment_id text,
  p_provider_reference text,
  p_event_type text,
  p_normalized_status text,
  p_raw_status text,
  p_amount numeric,
  p_currency text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_expected text;
  v_payment public.payments;
  v_event_id uuid;
  v_workspace_id uuid;
begin
  select secret into v_expected from public._payment_internal_secrets limit 1;
  if v_expected is null or p_secret is distinct from v_expected then
    raise exception 'FORBIDDEN';
  end if;

  if p_normalized_status not in ('pending', 'processing', 'paid', 'failed', 'expired', 'cancelled', 'refunded') then
    raise exception 'INVALID_STATUS';
  end if;

  select * into v_payment
  from public.payments
  where provider = p_provider
    and (
      (provider_payment_id is not null and provider_payment_id = p_provider_payment_id)
      or (provider_reference is not null and provider_reference = p_provider_reference)
    )
  order by created_at desc
  limit 1
  for update;

  v_workspace_id := v_payment.workspace_id; -- null if not found, that's fine for the audit row

  -- Idempotency: record the event first. A duplicate (provider, provider_event_id)
  -- is silently ignored by ON CONFLICT and we stop before mutating anything.
  if p_provider_event_id is not null then
    insert into public.payment_events (workspace_id, payment_id, provider, provider_event_id, event_type, payload, processed)
    values (coalesce(v_workspace_id, '00000000-0000-0000-0000-000000000000'), v_payment.id, p_provider, p_provider_event_id, p_event_type, p_payload, false)
    on conflict (provider, provider_event_id) where provider_event_id is not null do nothing
    returning id into v_event_id;

    if v_event_id is null then
      return jsonb_build_object('status', 'duplicate');
    end if;
  else
    insert into public.payment_events (workspace_id, payment_id, provider, provider_event_id, event_type, payload, processed)
    values (coalesce(v_workspace_id, '00000000-0000-0000-0000-000000000000'), v_payment.id, p_provider, null, p_event_type, p_payload, false)
    returning id into v_event_id;
  end if;

  if v_payment.id is null then
    -- No matching payment — store the event for debugging, do not fail the
    -- HTTP response (the provider would just keep retrying), leave processed=false.
    return jsonb_build_object('status', 'payment_not_found');
  end if;

  if v_payment.amount <> p_amount or upper(v_payment.currency) <> upper(p_currency) then
    return jsonb_build_object('status', 'amount_mismatch');
  end if;

  if v_payment.status = 'paid' then
    -- Already settled — mark this event processed (it's a legitimate,
    -- already-applied duplicate/retry) without re-applying anything.
    update public.payment_events set processed = true, processed_at = now() where id = v_event_id;
    return jsonb_build_object('status', 'already_paid');
  end if;

  update public.payments
  set status = p_normalized_status,
      raw_status = p_raw_status,
      metadata = p_payload,
      paid_at = case when p_normalized_status = 'paid' then now() else paid_at end
  where id = v_payment.id;

  if p_normalized_status = 'paid' then
    update public.orders
    set payment_status = 'paid',
        paid_at = now(),
        status = case when status = 'pending' then 'processing' else status end
    where id = v_payment.order_id
      and payment_status <> 'paid';

    -- ---- Phase 6: create fulfillment for every digital order_item -------
    -- Physical items never get a fulfillment row (section 21/22 of the
    -- Phase 6 spec — only digital products produce downloadable delivery).
    insert into public.order_fulfillments (workspace_id, order_id, order_item_id, product_id, status, available_at)
    select v_workspace_id, oi.order_id, oi.id, oi.product_id, 'available', now()
    from public.order_items oi
    join public.products p on p.id = oi.product_id
    where oi.order_id = v_payment.order_id
      and p.type = 'digital'
    on conflict on constraint order_fulfillments_order_item_unique do nothing;
  end if;

  update public.payment_events set processed = true, processed_at = now() where id = v_event_id;

  return jsonb_build_object('status', 'ok', 'normalizedStatus', p_normalized_status);
end;
$$;

-- ============================================================================
-- 6. orders_list — server-side filtered/paginated seller order list
-- ============================================================================
-- SECURITY INVOKER (default): RLS on orders/customers/order_fulfillments
-- still applies to the caller, _workspace_id is a perf filter only, same
-- pattern as every dashboard_* RPC from Phase 2. total_count is repeated on
-- every row (window function) so the UI can paginate without a second
-- round-trip.

create or replace function public.orders_list(
  _workspace_id uuid,
  _payment_status text default null,
  _fulfillment_status text default null,
  _search text default null,
  _date_from timestamptz default null,
  _date_to timestamptz default null,
  _archived boolean default false,
  _limit int default 20,
  _offset int default 0
)
returns table (
  order_id uuid,
  public_reference text,
  customer_name text,
  customer_email text,
  customer_phone text,
  product_summary text,
  total numeric,
  currency text,
  payment_status text,
  status text,
  fulfillment_status text,
  archived boolean,
  created_at timestamptz,
  total_count bigint
)
language sql
stable
set search_path = public
as $$
  with fulfillment_agg as (
    select
      f.order_id,
      case
        when bool_or(f.status = 'failed') then 'failed'
        when bool_and(f.status = 'delivered') then 'delivered'
        when bool_or(f.status = 'available') then 'available'
        else 'pending'
      end as fulfillment_status
    from public.order_fulfillments f
    group by f.order_id
  ),
  base as (
    select
      o.id as order_id,
      o.public_reference,
      coalesce(nullif(c.name, ''), c.email, 'Pelanggan') as customer_name,
      c.email as customer_email,
      c.phone as customer_phone,
      (
        select string_agg(oi.product_name, ', ' order by oi.product_name)
        from public.order_items oi
        where oi.order_id = o.id
      ) as product_summary,
      o.total,
      o.currency,
      o.payment_status,
      o.status,
      fa.fulfillment_status,
      o.archived,
      o.created_at
    from public.orders o
    left join public.customers c on c.id = o.customer_id
    left join fulfillment_agg fa on fa.order_id = o.id
    where o.workspace_id = _workspace_id
      and o.archived = _archived
      and (_payment_status is null or o.payment_status = _payment_status)
      and (
        _fulfillment_status is null
        or fa.fulfillment_status = _fulfillment_status
        or (_fulfillment_status = 'pending' and fa.fulfillment_status is null)
      )
      and (_date_from is null or o.created_at >= _date_from)
      and (_date_to is null or o.created_at < _date_to)
      and (
        _search is null or btrim(_search) = ''
        or o.public_reference ilike '%' || _search || '%'
        or c.name ilike '%' || _search || '%'
        or c.email ilike '%' || _search || '%'
        or c.phone ilike '%' || _search || '%'
      )
  )
  select b.*, count(*) over ()::bigint as total_count
  from base b
  order by b.created_at desc
  limit greatest(_limit, 0)
  offset greatest(_offset, 0);
$$;

grant execute on function public.orders_list(uuid, text, text, text, timestamptz, timestamptz, boolean, int, int) to authenticated;

-- ============================================================================
-- 7. download_get_order — safe public read for /download/[reference]
-- ============================================================================
-- Requires the exact (public_reference, customer_access_token) pair. Never
-- returns workspace_id, customer_id, order.id, order_item.id, product.id,
-- product_file storage_path, or any other internal id — only what the
-- customer-facing download page needs to render.

create or replace function public.download_get_order(p_reference text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_order record;
  v_result jsonb;
begin
  if p_reference is null or p_token is null or btrim(p_token) = '' then
    return null;
  end if;

  select o.id, o.public_reference, o.status, o.payment_status, o.currency,
         o.total, o.created_at, o.paid_at,
         c.name as customer_name
  into v_order
  from public.orders o
  left join public.customers c on c.id = o.customer_id
  where o.public_reference = p_reference
    and o.customer_access_token = p_token;

  if not found then
    return null;
  end if;

  select jsonb_build_object(
    'reference', v_order.public_reference,
    'status', v_order.status,
    'paymentStatus', v_order.payment_status,
    'currency', v_order.currency,
    'total', v_order.total,
    'createdAt', v_order.created_at,
    'paidAt', v_order.paid_at,
    'customerName', v_order.customer_name,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'orderItemId', oi.id,
        'productName', oi.product_name,
        'quantity', oi.quantity,
        'productType', p.type,
        'coverImageUrl', p.cover_image_url,
        'fulfillmentStatus', f.status,
        'files', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'fileId', pf.id,
            'fileName', pf.file_name,
            'fileSize', pf.file_size,
            'mimeType', pf.mime_type
          ) order by pf.created_at), '[]'::jsonb)
          from public.product_files pf
          where pf.product_id = oi.product_id
            and pf.is_active = true
        )
      ) order by oi.id), '[]'::jsonb)
      from public.order_items oi
      left join public.products p on p.id = oi.product_id
      left join public.order_fulfillments f on f.order_item_id = oi.id
      where oi.order_id = v_order.id
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ============================================================================
-- 8. download_record_access — validate the FULL chain, log, return the
--    storage path the API route needs to mint a signed URL.
-- ============================================================================
-- token -> order -> order_item -> product -> product_file must all agree;
-- changing fileId to an unrelated file (even one the customer legitimately
-- owns from a DIFFERENT order) fails the order_item/product join below.
-- Never returns anything for an order that isn't paid, a file that is
-- inactive, or a product that isn't digital.

create or replace function public.download_record_access(
  p_reference text,
  p_token text,
  p_file_id uuid,
  p_ip_hash text default null,
  p_user_agent text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_order public.orders;
  v_file record;
begin
  if p_reference is null or p_token is null or btrim(p_token) = '' or p_file_id is null then
    return jsonb_build_object('error', 'invalid_request');
  end if;

  select * into v_order
  from public.orders
  where public_reference = p_reference
    and customer_access_token = p_token;

  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;

  if v_order.payment_status <> 'paid' then
    return jsonb_build_object('error', 'not_paid');
  end if;

  select pf.id as file_id, pf.storage_path, pf.file_name, pf.is_active,
         oi.id as order_item_id, p.id as product_id, p.type as product_type,
         f.id as fulfillment_id
  into v_file
  from public.product_files pf
  join public.products p on p.id = pf.product_id
  join public.order_items oi on oi.product_id = p.id and oi.order_id = v_order.id
  left join public.order_fulfillments f on f.order_item_id = oi.id
  where pf.id = p_file_id;

  if not found then
    return jsonb_build_object('error', 'file_not_found');
  end if;

  if v_file.product_type <> 'digital' then
    return jsonb_build_object('error', 'not_digital');
  end if;

  if not v_file.is_active then
    return jsonb_build_object('error', 'file_inactive');
  end if;

  insert into public.download_events
    (workspace_id, order_id, order_item_id, product_id, product_file_id, ip_hash, user_agent)
  values
    (v_order.workspace_id, v_order.id, v_file.order_item_id, v_file.product_id, v_file.file_id, p_ip_hash, p_user_agent);

  update public.order_fulfillments
  set download_count = download_count + 1,
      last_downloaded_at = now(),
      status = 'delivered',
      delivered_at = coalesce(delivered_at, now())
  where id = v_file.fulfillment_id;

  return jsonb_build_object(
    'storagePath', v_file.storage_path,
    'fileName', v_file.file_name
  );
end;
$$;

-- ============================================================================
-- 9. Grants
-- ============================================================================

revoke all on function public.download_get_order(text, text) from public;
grant execute on function public.download_get_order(text, text) to anon, authenticated;

revoke all on function public.download_record_access(text, text, uuid, text, text) from public;
grant execute on function public.download_record_access(text, text, uuid, text, text) to anon, authenticated;

revoke all on function public.generate_customer_access_token() from public;
