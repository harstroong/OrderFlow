-- Phase 6 follow-up: cover the foreign keys flagged by the performance
-- advisor after 0007. order_fulfillments.order_item_id is on the hot path
-- (download_record_access() joins on it for every customer download click);
-- the download_events FKs are lower-traffic (insert-only, audit log) but
-- indexed too since they're cheap and the table is append-only/unbounded.
-- Pure index additions — no existing migration file touched, no RLS or
-- function changes.

create index if not exists idx_order_fulfillments_order_item on public.order_fulfillments (order_item_id);
create index if not exists idx_order_fulfillments_product on public.order_fulfillments (product_id);

create index if not exists idx_download_events_order_item on public.download_events (order_item_id);
create index if not exists idx_download_events_product on public.download_events (product_id);
create index if not exists idx_download_events_product_file on public.download_events (product_file_id);
