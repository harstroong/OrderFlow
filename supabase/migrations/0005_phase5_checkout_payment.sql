-- Phase 5 — Checkout + Payment
--
-- Adds: orders.public_reference / orders.paid_at, payments, payment_events,
-- a private internal-secret table used to gate the two write-paths that are
-- allowed to move a payment towards "paid" (checkout_attach_provider_result,
-- process_payment_webhook_event), and the SECURITY DEFINER RPCs the public
-- checkout flow and the payment webhook run through.
--
-- Nothing here touches existing Phase 1-4 tables/policies/functions except:
--   1. orders: two new nullable-then-backfilled columns (public_reference,
--      paid_at) plus a BEFORE INSERT trigger that fills public_reference.
--   2. submit_order_form(): the final `select ... reference` is changed to
--      return the new orders.public_reference instead of a derived
--      substring of the order id, so the Phase 4 public form can redirect
--      into Phase 5 checkout with a real, lookup-able reference. Every
--      other line of that function (validation, customer upsert, order +
--      order_items + submission inserts) is untouched.

-- ============================================================================
-- 1. orders: public_reference + paid_at
-- ============================================================================

alter table public.orders
  add column if not exists public_reference text,
  add column if not exists paid_at timestamptz;

create or replace function public.generate_order_reference()
returns text
language plpgsql
as $$
declare
  v_candidate text;
  v_exists boolean;
begin
  loop
    v_candidate := 'ORD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    select exists(select 1 from public.orders where public_reference = v_candidate) into v_exists;
    exit when not v_exists;
  end loop;
  return v_candidate;
end;
$$;

create or replace function public.orders_set_public_reference()
returns trigger
language plpgsql
as $$
begin
  if new.public_reference is null then
    new.public_reference := public.generate_order_reference();
  end if;
  return new;
end;
$$;

drop trigger if exists orders_set_public_reference_trigger on public.orders;
create trigger orders_set_public_reference_trigger
  before insert on public.orders
  for each row
  execute function public.orders_set_public_reference();

-- Backfill any pre-existing rows (Phase 1-4 test data), then enforce not-null + unique.
update public.orders set public_reference = public.generate_order_reference() where public_reference is null;

alter table public.orders
  alter column public_reference set not null;

create unique index if not exists orders_public_reference_key on public.orders (public_reference);

-- ============================================================================
-- 2. payments
-- ============================================================================

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null,
  provider_payment_id text,
  provider_reference text,
  status text not null default 'pending'
    check (status = any (array['pending', 'processing', 'paid', 'failed', 'expired', 'cancelled', 'refunded'])),
  amount numeric not null check (amount >= 0),
  currency text not null default 'IDR',
  payment_method text,
  checkout_url text,
  expires_at timestamptz,
  paid_at timestamptz,
  raw_status text,
  metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index payments_order_id_idx on public.payments (order_id);
create index payments_workspace_id_idx on public.payments (workspace_id);
create index payments_provider_payment_id_idx on public.payments (provider, provider_payment_id);
create index payments_provider_reference_idx on public.payments (provider, provider_reference);

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at
  before update on public.payments
  for each row
  execute function public.set_updated_at();

alter table public.payments enable row level security;

-- Workspace members can read payments in their own workspace. There is
-- deliberately no INSERT/UPDATE/DELETE policy for any role (including
-- owner/admin) — every write to this table goes through the SECURITY
-- DEFINER functions below, which apply the amount/idempotency/transition
-- rules a raw table write could bypass.
create policy payments_select_member on public.payments
  for select
  using (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 3. payment_events
-- ============================================================================

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  payment_id uuid references public.payments (id) on delete set null,
  provider text,
  provider_event_id text,
  event_type text,
  payload jsonb,
  processed boolean not null default false,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index payment_events_payment_id_idx on public.payment_events (payment_id);
create index payment_events_workspace_id_idx on public.payment_events (workspace_id);

-- Webhook idempotency: the same (provider, provider_event_id) is only ever
-- recorded once. NULL provider_event_id rows are exempt (some events/providers
-- don't expose one) — those fall back to the deterministic dedup logic inside
-- process_payment_webhook_event() based on provider + provider_payment_id + status.
create unique index payment_events_provider_event_unique
  on public.payment_events (provider, provider_event_id)
  where provider_event_id is not null;

alter table public.payment_events enable row level security;

create policy payment_events_select_member on public.payment_events
  for select
  using (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 4. Internal RPC secret (NOT a payment-provider credential)
-- ============================================================================
-- A single, randomly-generated token that only the two trusted write-paths
-- below are required to present. It exists purely to stop the public anon
-- key (which the browser also holds) from calling
-- checkout_attach_provider_result / process_payment_webhook_event directly
-- and forging a "paid" state. RLS has no policies on this table at all, so
-- it is unreadable through PostgREST by anon, authenticated, *or* workspace
-- owners — only SECURITY DEFINER functions (which bypass RLS) can read it.
-- The generated value is fetched once via the Supabase MCP immediately
-- after this migration runs and stored in .env.local as
-- PAYMENT_INTERNAL_RPC_SECRET — it never appears in plaintext in this file
-- or in git history.

create table public._payment_internal_secrets (
  id boolean primary key default true,
  secret text not null default encode(gen_random_bytes(32), 'hex'),
  constraint _payment_internal_secrets_singleton check (id)
);

alter table public._payment_internal_secrets enable row level security;
-- No policies created on purpose (default-deny to every PostgREST role).

insert into public._payment_internal_secrets default values;

-- ============================================================================
-- 5. submit_order_form(): return the real public_reference
-- ============================================================================

create or replace function public.submit_order_form(
  p_slug text,
  p_name text default null,
  p_email text default null,
  p_phone text default null,
  p_address text default null,
  p_custom_fields jsonb default '{}'::jsonb
)
returns table (order_id uuid, reference text)
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_form public.order_forms;
  v_product public.products;
  v_customer_id uuid;
  v_order_id uuid;
  v_reference text;
  v_field record;
  v_value text;
begin
  select * into v_form from public.order_forms where slug = p_slug and status = 'active';
  if not found then
    raise exception 'ORDER_FORM_NOT_FOUND';
  end if;

  select * into v_product from public.products where id = v_form.product_id and status = 'active';
  if not found then
    raise exception 'PRODUCT_UNAVAILABLE';
  end if;

  if v_form.collect_name and (p_name is null or btrim(p_name) = '') then
    raise exception 'MISSING_NAME';
  end if;

  if p_email is null or btrim(p_email) = '' then
    raise exception 'MISSING_EMAIL';
  end if;
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_EMAIL';
  end if;

  if v_form.collect_phone and (p_phone is null or btrim(p_phone) = '') then
    raise exception 'MISSING_PHONE';
  end if;

  if v_form.collect_address and (p_address is null or btrim(p_address) = '') then
    raise exception 'MISSING_ADDRESS';
  end if;

  for v_field in
    select * from public.order_form_fields where order_form_id = v_form.id
  loop
    v_value := p_custom_fields ->> v_field.name;
    if v_field.required and (v_value is null or btrim(v_value) = '') then
      raise exception 'MISSING_FIELD:%', v_field.name;
    end if;
    if v_field.field_type = 'select' and v_value is not null and btrim(v_value) <> '' then
      if not (v_field.options @> to_jsonb(array[v_value])) then
        raise exception 'INVALID_FIELD_OPTION:%', v_field.name;
      end if;
    end if;
  end loop;

  select id into v_customer_id
  from public.customers
  where workspace_id = v_form.workspace_id and email = lower(btrim(p_email));

  if not found then
    insert into public.customers (workspace_id, name, email, phone)
    values (v_form.workspace_id, coalesce(nullif(btrim(p_name), ''), ''), lower(btrim(p_email)), nullif(btrim(p_phone), ''))
    returning id into v_customer_id;
  else
    update public.customers
    set name = coalesce(nullif(btrim(p_name), ''), name),
        phone = coalesce(nullif(btrim(p_phone), ''), phone)
    where id = v_customer_id;
  end if;

  insert into public.orders (workspace_id, customer_id, order_form_id, status, payment_status, currency, subtotal, discount, total)
  values (v_form.workspace_id, v_customer_id, v_form.id, 'pending', 'pending', v_product.currency, v_product.price, 0, v_product.price)
  returning id, public_reference into v_order_id, v_reference;

  insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, total)
  values (v_order_id, v_product.id, v_product.name, 1, v_product.price, v_product.price);

  insert into public.order_form_submissions (order_id, order_form_id, data)
  values (
    v_order_id,
    v_form.id,
    jsonb_build_object(
      'name', p_name,
      'email', p_email,
      'phone', p_phone,
      'address', p_address,
      'custom_fields', p_custom_fields
    )
  );

  return query select v_order_id, v_reference;
end;
$$;

-- ============================================================================
-- 6. checkout_get_order — safe public read for /checkout/[orderReference]
-- ============================================================================
-- Returns null for an unknown reference (caller renders not-found). Only
-- ever exposes: the order's own totals/status, the linked customer's
-- name/email/phone (the same person who is looking at this page), item
-- snapshots, and the latest payment's safe fields. Never returns
-- workspace_id, customer_id, order.id, provider_payment_id,
-- provider_reference, raw_status, or metadata.

create or replace function public.checkout_get_order(p_reference text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_order record;
  v_result jsonb;
begin
  select o.id, o.public_reference, o.status, o.payment_status, o.currency,
         o.subtotal, o.discount, o.total, o.created_at, o.paid_at,
         c.name as customer_name, c.email as customer_email, c.phone as customer_phone
  into v_order
  from public.orders o
  left join public.customers c on c.id = o.customer_id
  where o.public_reference = p_reference;

  if not found then
    return null;
  end if;

  select jsonb_build_object(
    'reference', v_order.public_reference,
    'status', v_order.status,
    'paymentStatus', v_order.payment_status,
    'currency', v_order.currency,
    'subtotal', v_order.subtotal,
    'discount', v_order.discount,
    'total', v_order.total,
    'createdAt', v_order.created_at,
    'paidAt', v_order.paid_at,
    'customer', jsonb_build_object(
      'name', v_order.customer_name,
      'email', v_order.customer_email,
      'phone', v_order.customer_phone
    ),
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'productName', oi.product_name,
        'quantity', oi.quantity,
        'unitPrice', oi.unit_price,
        'total', oi.total,
        'coverImageUrl', p.cover_image_url
      ) order by oi.id), '[]'::jsonb)
      from public.order_items oi
      left join public.products p on p.id = oi.product_id
      where oi.order_id = v_order.id
    ),
    'payment', (
      select jsonb_build_object(
        'status', pay.status,
        'provider', pay.provider,
        'paymentMethod', pay.payment_method,
        'checkoutUrl', pay.checkout_url,
        'expiresAt', pay.expires_at,
        'createdAt', pay.created_at
      )
      from public.payments pay
      where pay.order_id = v_order.id
      order by pay.created_at desc
      limit 1
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ============================================================================
-- 7. checkout_create_payment — server-derived amount, create-or-reuse
-- ============================================================================
-- Never accepts an amount/currency from the caller. Recomputes the order
-- total from order_items and rejects if it does not match orders.total
-- (defence against any future code path that could desync the two). Reuses
-- an existing pending/processing, non-expired payment for the same
-- provider instead of creating a new row every time the button is clicked.

create or replace function public.checkout_create_payment(p_reference text, p_provider text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_order public.orders;
  v_items_total numeric;
  v_existing public.payments;
  v_payment public.payments;
begin
  select * into v_order from public.orders where public_reference = p_reference for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.payment_status = 'paid' then
    raise exception 'ALREADY_PAID';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'ORDER_CANCELLED';
  end if;

  select coalesce(sum(total), 0) into v_items_total
  from public.order_items
  where order_id = v_order.id;

  if v_items_total <> v_order.total then
    raise exception 'AMOUNT_MISMATCH';
  end if;

  select * into v_existing
  from public.payments
  where order_id = v_order.id
    and provider = p_provider
    and status in ('pending', 'processing')
    and (expires_at is null or expires_at > now())
  order by created_at desc
  limit 1;

  if found then
    v_payment := v_existing;
  else
    insert into public.payments (workspace_id, order_id, provider, status, amount, currency)
    values (v_order.workspace_id, v_order.id, p_provider, 'pending', v_order.total, v_order.currency)
    returning * into v_payment;
  end if;

  return jsonb_build_object(
    'paymentId', v_payment.id,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'reference', v_order.public_reference
  );
end;
$$;

-- ============================================================================
-- 8. checkout_attach_provider_result — save provider ids after a successful
--    provider API call. Gated by the internal secret (see section 4).
-- ============================================================================

create or replace function public.checkout_attach_provider_result(
  p_secret text,
  p_payment_id uuid,
  p_provider_payment_id text,
  p_provider_reference text,
  p_checkout_url text,
  p_expires_at timestamptz,
  p_status text default 'processing'
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_expected text;
begin
  select secret into v_expected from public._payment_internal_secrets limit 1;
  if v_expected is null or p_secret is distinct from v_expected then
    raise exception 'FORBIDDEN';
  end if;

  if p_status not in ('pending', 'processing') then
    raise exception 'INVALID_STATUS';
  end if;

  update public.payments
  set provider_payment_id = p_provider_payment_id,
      provider_reference = p_provider_reference,
      checkout_url = p_checkout_url,
      expires_at = p_expires_at,
      status = p_status
  where id = p_payment_id
    and status in ('pending', 'processing');
end;
$$;

-- ============================================================================
-- 9. process_payment_webhook_event — the ONLY path that may set paid
-- ============================================================================
-- Gated by the same internal secret. Idempotent: a duplicate
-- (provider, provider_event_id) is detected via the unique index on
-- payment_events and short-circuits before touching payments/orders.
-- Amount/currency are cross-checked against the stored payment before any
-- status transition is applied. payment.status is never moved backwards
-- out of 'paid'. The whole function body is one Postgres transaction, so a
-- verified webhook can never leave payments=paid while orders=pending.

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
  end if;

  update public.payment_events set processed = true, processed_at = now() where id = v_event_id;

  return jsonb_build_object('status', 'ok', 'normalizedStatus', p_normalized_status);
end;
$$;

-- ============================================================================
-- 10. Grants
-- ============================================================================

revoke all on function public.checkout_get_order(text) from public;
grant execute on function public.checkout_get_order(text) to anon, authenticated;

revoke all on function public.checkout_create_payment(text, text) from public;
grant execute on function public.checkout_create_payment(text, text) to anon, authenticated;

revoke all on function public.checkout_attach_provider_result(text, uuid, text, text, text, timestamptz, text) from public;
grant execute on function public.checkout_attach_provider_result(text, uuid, text, text, text, timestamptz, text) to anon, authenticated;

revoke all on function public.process_payment_webhook_event(text, text, text, text, text, text, text, text, numeric, text, jsonb) from public;
grant execute on function public.process_payment_webhook_event(text, text, text, text, text, text, text, text, numeric, text, jsonb) to anon, authenticated;

revoke all on function public.generate_order_reference() from public;
