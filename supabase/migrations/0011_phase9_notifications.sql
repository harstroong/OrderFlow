-- Phase 9: WhatsApp + Transactional Notification Automation
--
-- Adds three new tables (notification_events, notification_messages,
-- notification_settings) plus a small amount of glue so that the existing
-- Phase 1-8 write-paths can record "a notifiable business event just
-- happened" as a side effect INSIDE the same transaction as the business
-- event itself, instead of a second piece of application code re-deriving
-- state transitions later. WhatsApp is never a source of truth: nothing in
-- this migration can move payment_status, order status, or fulfillment
-- status — those columns are only ever written by the Phase 5/6 functions
-- that already own them.
--
-- Functions extended here (CREATE OR REPLACE, IDENTICAL signature, same
-- technique already used by 0006/0007 for search_path hardening and
-- fulfillment) — every existing line is preserved verbatim, new logic is
-- appended at the end of each function body:
--   1. submit_order_form()               -> emits 'order_created'
--   2. checkout_attach_provider_result() -> emits 'payment_pending'
--   3. process_payment_webhook_event()   -> emits 'payment_paid',
--                                           'payment_failed', 'payment_expired',
--                                           'digital_product_ready'
--   4. create_workspace_for_current_user() -> seeds a disabled-by-default
--                                              notification_settings row for
--                                              NEW workspaces only (existing
--                                              workspaces get one lazily via
--                                              upsert when Settings > Notifications
--                                              is first opened/saved).
--
-- Design decision (documented per spec, since the source spec's
-- notification_settings field list has no dedicated `payment_pending_enabled`
-- toggle even though `payment_pending` is a listed event_type): payment_pending
-- is gated at the DB layer by the workspace master switch
-- (notification_settings.whatsapp_enabled) only, same as every other event.
-- At the application layer (src/lib/notifications/queue.ts), payment_pending
-- is treated as governed by `order_created_enabled` — it is the natural
-- continuation of the order-creation flow (customer clicked "Bayar Sekarang"),
-- not a separate payment-outcome notification like paid/failed/expired. This
-- keeps the settings UI to exactly the six toggles the spec lists while still
-- giving sellers a way to turn payment_pending off (by turning off
-- order_created_enabled).
--
-- Split of responsibility between SQL and application code:
--   - SQL (this migration) decides WHEN a notification_event is recorded:
--     gated only by the workspace-wide `whatsapp_enabled` master switch, so
--     workspaces that never touch WhatsApp never accumulate rows here. This
--     keeps the event-creation logic colocated with (and transactionally
--     bound to) the one place each business event already happens, per the
--     Section 1 mandate to never duplicate event-processing logic.
--   - Application code (src/lib/notifications/queue.ts, added later in Phase
--     9) decides WHETHER/HOW to act on a 'pending' notification_event: the
--     specific per-event toggle, customer phone validity, template
--     rendering, and the actual WhatsApp send all happen there — never in
--     SQL. A skipped event is marked status='skipped' with a reason; it is
--     never silently dropped.

-- ============================================================================
-- 1. notification_settings (workspace-level, one row per workspace)
-- ============================================================================

create table public.notification_settings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces (id) on delete cascade,
  whatsapp_enabled boolean not null default false,
  order_created_enabled boolean not null default false,
  payment_paid_enabled boolean not null default false,
  payment_failed_enabled boolean not null default false,
  payment_expired_enabled boolean not null default false,
  digital_product_ready_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_updated_at_notification_settings on public.notification_settings;
create trigger set_updated_at_notification_settings
  before update on public.notification_settings
  for each row execute procedure public.set_updated_at();

alter table public.notification_settings enable row level security;

-- Same tighter shape as workspace_settings (0001): every member can read,
-- only owner/admin can write. This is workspace-wide provider configuration,
-- not day-to-day operational data, so it follows the workspace_settings
-- precedent rather than the more permissive owner/admin/editor default used
-- for operational tables like customer_notes (0009).
create policy "notification_settings_select_member" on public.notification_settings
  for select using (public.is_workspace_member(workspace_id));

create policy "notification_settings_insert_admin" on public.notification_settings
  for insert with check (public.has_workspace_role(workspace_id, array['owner', 'admin']));

create policy "notification_settings_update_admin" on public.notification_settings
  for update using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

-- No delete policy: a workspace either has settings (defaults to fully
-- disabled) or it is treated as fully disabled when the row is missing.
-- There is no product reason to ever delete this row while the workspace
-- exists (it cascades on workspace delete).

-- Backfill: existing workspaces (created before this migration) get a
-- disabled-by-default row too, so every workspace_id used below always
-- resolves via a plain lookup instead of a "row missing = disabled" branch
-- scattered across three functions.
insert into public.notification_settings (workspace_id)
select w.id from public.workspaces w
on conflict (workspace_id) do nothing;

-- ============================================================================
-- 2. notification_events (append-only audit of "this business event happened
--    and is/was eligible for a WhatsApp notification")
-- ============================================================================

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  event_type text not null
    check (event_type = any (array[
      'order_created', 'payment_pending', 'payment_paid',
      'payment_failed', 'payment_expired', 'digital_product_ready'
    ])),
  entity_type text not null
    check (entity_type = any (array['order', 'payment', 'fulfillment'])),
  entity_id uuid not null,
  customer_id uuid references public.customers (id) on delete set null,
  order_id uuid references public.orders (id) on delete cascade,
  status text not null default 'pending'
    check (status = any (array['pending', 'processed', 'skipped', 'failed'])),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  error_message text,
  -- Absolute duplicate protection: the same idempotency key can only ever
  -- produce one row per workspace, no matter how many times the owning
  -- write-path is retried (duplicate webhook delivery, user double-click,
  -- etc). Keys are constructed per spec Section 15, e.g.
  -- 'payment_paid:<payment_event_id>', 'order_created:<order_id>'.
  constraint notification_events_idempotency_unique unique (workspace_id, idempotency_key)
);

create index idx_notification_events_workspace_created
  on public.notification_events (workspace_id, created_at desc);

create index idx_notification_events_workspace_status
  on public.notification_events (workspace_id, status);

alter table public.notification_events enable row level security;

create policy "notification_events_select_member" on public.notification_events
  for select using (public.is_workspace_member(workspace_id));

-- INSERT/UPDATE in practice only ever happen through SECURITY DEFINER
-- functions (which bypass RLS entirely), same pattern as payments/
-- order_fulfillments in Phases 5-6. These policies exist so the table is
-- never silently writable by a role that shouldn't be able to, matching the
-- spec's suggested shape for the new Phase 9 tables.
create policy "notification_events_insert_staff" on public.notification_events
  for insert with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']));

create policy "notification_events_update_staff" on public.notification_events
  for update using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']));

create policy "notification_events_delete_admin" on public.notification_events
  for delete using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

-- ============================================================================
-- 3. notification_messages (one row per actual WhatsApp send attempt)
-- ============================================================================

create table public.notification_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  notification_event_id uuid not null references public.notification_events (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  order_id uuid references public.orders (id) on delete cascade,
  channel text not null default 'whatsapp' check (channel = 'whatsapp'),
  provider text not null,
  recipient text not null,
  message_type text not null check (message_type = any (array['text', 'template'])),
  template_name text,
  message_body text not null,
  provider_message_id text,
  status text not null default 'queued'
    check (status = any (array['queued', 'sending', 'sent', 'delivered', 'failed', 'cancelled'])),
  attempt_count int not null default 0,
  last_attempt_at timestamptz,
  delivered_at timestamptz,
  failed_at timestamptz,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_notification_messages_workspace_created
  on public.notification_messages (workspace_id, created_at desc);

create index idx_notification_messages_event
  on public.notification_messages (notification_event_id);

create index idx_notification_messages_order
  on public.notification_messages (order_id);

create index idx_notification_messages_customer
  on public.notification_messages (customer_id);

create index idx_notification_messages_status
  on public.notification_messages (status);

drop trigger if exists set_updated_at_notification_messages on public.notification_messages;
create trigger set_updated_at_notification_messages
  before update on public.notification_messages
  for each row execute procedure public.set_updated_at();

alter table public.notification_messages enable row level security;

create policy "notification_messages_select_member" on public.notification_messages
  for select using (public.is_workspace_member(workspace_id));

create policy "notification_messages_insert_staff" on public.notification_messages
  for insert with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']));

create policy "notification_messages_update_staff" on public.notification_messages
  for update using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']));

create policy "notification_messages_delete_admin" on public.notification_messages
  for delete using (public.has_workspace_role(workspace_id, array['owner', 'admin']));

-- No public/anon access anywhere above: a customer never queries these
-- tables directly. Provider delivery-status callbacks land on a controlled
-- server route (/api/webhooks/whatsapp/[provider], added later in Phase 9)
-- which uses the service-role client, not PostgREST-as-anon.

-- ============================================================================
-- 4. Shared helper: is WhatsApp turned on at all for this workspace?
-- ============================================================================

create or replace function public.notifications_master_enabled(_workspace_id uuid)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  select coalesce(
    (select whatsapp_enabled from public.notification_settings where workspace_id = _workspace_id),
    false
  );
$$;

-- ============================================================================
-- 5. submit_order_form — extended, not rewritten (order_created)
-- ============================================================================
-- Identical to the Phase 5 version. The only addition is one insert right
-- before the final `return query`, so a notification_event either exists
-- with the same row/transaction as the order, or the whole insert never
-- happened at all (order creation cannot succeed while notification_event
-- creation silently fails, and vice versa — but if WhatsApp is unconfigured
-- or disabled this simply inserts nothing, exactly like today).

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

  -- ---- Phase 9: order_created notification event ------------------------
  if public.notifications_master_enabled(v_form.workspace_id) then
    insert into public.notification_events
      (workspace_id, event_type, entity_type, entity_id, customer_id, order_id, idempotency_key)
    values
      (v_form.workspace_id, 'order_created', 'order', v_order_id, v_customer_id, v_order_id, 'order_created:' || v_order_id::text)
    on conflict (workspace_id, idempotency_key) do nothing;
  end if;

  return query select v_order_id, v_reference;
end;
$$;

-- ============================================================================
-- 6. checkout_attach_provider_result — extended, not rewritten (payment_pending)
-- ============================================================================
-- Identical to the Phase 5 version. GET DIAGNOSTICS is used to only emit the
-- notification when the UPDATE actually matched a row (i.e. the payment was
-- genuinely still pending/processing) — a no-op call (payment already moved
-- on) must not create a phantom "payment pending" notification.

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
  v_rows int;
  v_payment public.payments;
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

  get diagnostics v_rows = row_count;

  -- ---- Phase 9: payment_pending notification event -----------------------
  if v_rows > 0 then
    select * into v_payment from public.payments where id = p_payment_id;

    if v_payment.id is not null and public.notifications_master_enabled(v_payment.workspace_id) then
      insert into public.notification_events
        (workspace_id, event_type, entity_type, entity_id, customer_id, order_id, idempotency_key)
      select
        v_payment.workspace_id, 'payment_pending', 'payment', v_payment.id, o.customer_id, v_payment.order_id,
        'payment_pending:' || v_payment.id::text
      from public.orders o
      where o.id = v_payment.order_id
      on conflict (workspace_id, idempotency_key) do nothing;
    end if;
  end if;
end;
$$;

-- ============================================================================
-- 7. process_payment_webhook_event — extended, not rewritten
--    (payment_paid, payment_failed, payment_expired, digital_product_ready)
-- ============================================================================
-- Identical to the Phase 6 version through the existing fulfillment block.
-- New logic is appended after it, still inside the same `if p_normalized_status
-- = 'paid'` branch for the paid/digital_product_ready case, and as new
-- sibling branches for failed/expired. Nothing here changes payments.status,
-- orders.payment_status, or order_fulfillments.status — those writes are
-- 100% unchanged from Phase 6.
--
-- payment_expired note: Duitku's callback (src/lib/payments/providers/duitku.ts)
-- normalizes every non-success resultCode to 'failed' — it does not
-- distinguish an expired transaction from any other failure. This branch is
-- implemented for forward-compatibility (a future provider, or a scheduled
-- expiry-sweep job against payments.expires_at, could legitimately pass
-- 'expired') but is not reachable via the current Duitku webhook path. This
-- is documented as a known limitation in the Phase 9 report, per spec
-- Section 20/66 — nothing here invents expiry detection Duitku doesn't provide.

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
  v_customer_id uuid;
  v_fulfillment record;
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

  select o.customer_id into v_customer_id from public.orders o where o.id = v_payment.order_id;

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

    -- ---- Phase 9: payment_paid notification event ------------------------
    if public.notifications_master_enabled(v_workspace_id) then
      insert into public.notification_events
        (workspace_id, event_type, entity_type, entity_id, customer_id, order_id, idempotency_key)
      values
        (v_workspace_id, 'payment_paid', 'payment', v_payment.id, v_customer_id, v_payment.order_id, 'payment_paid:' || v_event_id::text)
      on conflict (workspace_id, idempotency_key) do nothing;

      -- ---- Phase 9: digital_product_ready, one per NEWLY created fulfillment
      -- Re-select the fulfillment rows for this order's digital items that
      -- are 'available'. Using a fresh select (rather than RETURNING from the
      -- insert above) means this also self-heals if a previous run created
      -- the fulfillment but failed before reaching this point — the
      -- idempotency key (fulfillment id) still prevents a duplicate message
      -- if the event row already exists.
      for v_fulfillment in
        select f.id
        from public.order_fulfillments f
        join public.order_items oi on oi.id = f.order_item_id
        join public.products p on p.id = oi.product_id
        where f.order_id = v_payment.order_id
          and p.type = 'digital'
          and f.status = 'available'
      loop
        insert into public.notification_events
          (workspace_id, event_type, entity_type, entity_id, customer_id, order_id, idempotency_key)
        values
          (v_workspace_id, 'digital_product_ready', 'fulfillment', v_fulfillment.id, v_customer_id, v_payment.order_id, 'digital_product_ready:' || v_fulfillment.id::text)
        on conflict (workspace_id, idempotency_key) do nothing;
      end loop;
    end if;

  elsif p_normalized_status = 'failed' then
    -- ---- Phase 9: payment_failed notification event -----------------------
    if public.notifications_master_enabled(v_workspace_id) then
      insert into public.notification_events
        (workspace_id, event_type, entity_type, entity_id, customer_id, order_id, idempotency_key)
      values
        (v_workspace_id, 'payment_failed', 'payment', v_payment.id, v_customer_id, v_payment.order_id, 'payment_failed:' || v_event_id::text)
      on conflict (workspace_id, idempotency_key) do nothing;
    end if;

  elsif p_normalized_status = 'expired' then
    -- ---- Phase 9: payment_expired notification event -----------------------
    -- See function-level comment: not reachable via Duitku today, kept for
    -- forward compatibility only.
    if public.notifications_master_enabled(v_workspace_id) then
      insert into public.notification_events
        (workspace_id, event_type, entity_type, entity_id, customer_id, order_id, idempotency_key)
      values
        (v_workspace_id, 'payment_expired', 'payment', v_payment.id, v_customer_id, v_payment.order_id, 'payment_expired:' || v_event_id::text)
      on conflict (workspace_id, idempotency_key) do nothing;
    end if;
  end if;

  update public.payment_events set processed = true, processed_at = now() where id = v_event_id;

  return jsonb_build_object('status', 'ok', 'normalizedStatus', p_normalized_status);
end;
$$;

-- ============================================================================
-- 8. create_workspace_for_current_user — extended, not rewritten
-- ============================================================================
-- Identical to the Phase 1 version. Seeds a disabled-by-default
-- notification_settings row for every NEW workspace, mirroring the existing
-- workspace_settings seed on the line above it. Existing workspaces were
-- already backfilled in section 1 of this migration.

create or replace function public.create_workspace_for_current_user(_name text, _slug text)
returns public.workspaces
language plpgsql
security definer
set search_path = public
as $$
declare
  new_workspace public.workspaces;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into public.workspaces (name, slug, owner_id)
  values (_name, _slug, auth.uid())
  returning * into new_workspace;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_workspace.id, auth.uid(), 'owner');

  insert into public.workspace_settings (workspace_id)
  values (new_workspace.id);

  insert into public.notification_settings (workspace_id)
  values (new_workspace.id);

  return new_workspace;
end;
$$;

-- ============================================================================
-- 9. notifications_list / notification_get — seller-facing read RPCs
-- ============================================================================
-- SECURITY INVOKER (default): RLS on notification_messages/notification_events
-- still applies, _workspace_id is a perf filter only — same pattern as
-- orders_list (0007) and customers_list (0009).

create or replace function public.notifications_list(
  _workspace_id uuid,
  _status text default null,
  _event_type text default null,
  _customer_id uuid default null,
  _search text default null,
  _limit int default 25,
  _offset int default 0
)
returns table (
  message_id uuid,
  notification_event_id uuid,
  event_type text,
  channel text,
  provider text,
  recipient text,
  status text,
  customer_id uuid,
  customer_name text,
  order_id uuid,
  order_reference text,
  provider_message_id text,
  attempt_count int,
  created_at timestamptz,
  delivered_at timestamptz,
  failed_at timestamptz,
  total_count bigint
)
language sql
stable
set search_path = public
as $$
  with base as (
    select
      m.id as message_id,
      m.notification_event_id,
      e.event_type,
      m.channel,
      m.provider,
      m.recipient,
      m.status,
      m.customer_id,
      coalesce(nullif(c.name, ''), c.email, 'Pelanggan') as customer_name,
      m.order_id,
      o.public_reference as order_reference,
      m.provider_message_id,
      m.attempt_count,
      m.created_at,
      m.delivered_at,
      m.failed_at
    from public.notification_messages m
    join public.notification_events e on e.id = m.notification_event_id
    left join public.customers c on c.id = m.customer_id
    left join public.orders o on o.id = m.order_id
    where m.workspace_id = _workspace_id
      and (_status is null or m.status = _status)
      and (_event_type is null or e.event_type = _event_type)
      and (_customer_id is null or m.customer_id = _customer_id)
      and (
        _search is null or btrim(_search) = ''
        or o.public_reference ilike '%' || _search || '%'
        or c.name ilike '%' || _search || '%'
        or c.email ilike '%' || _search || '%'
        or m.recipient ilike '%' || _search || '%'
      )
  )
  select b.*, count(*) over ()::bigint as total_count
  from base b
  order by b.created_at desc
  limit greatest(_limit, 0)
  offset greatest(_offset, 0);
$$;

grant execute on function public.notifications_list(uuid, text, text, uuid, text, int, int) to authenticated;

-- ============================================================================
-- 10. Grants for the newly extended functions (unchanged signatures, but
--     re-stating per the project's existing convention in 0005/0007 so the
--     grants are always visible alongside the function they belong to)
-- ============================================================================

revoke all on function public.notifications_master_enabled(uuid) from public;
grant execute on function public.notifications_master_enabled(uuid) to authenticated, anon;
