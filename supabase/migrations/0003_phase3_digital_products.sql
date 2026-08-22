-- Phase 3: Digital Products
--
-- Extends the Phase 2 `products` table minimally rather than duplicating it:
--   - adds description / currency / cover_image_url (didn't exist yet)
--   - repurposes the `type` column into a digital/physical delivery-type
--     enum as specified for Phase 3. The Phase 2 `type` column existed only
--     as an unused category placeholder (ebook/course/template/...) with
--     zero real rows and no UI ever built against it, so widening its check
--     constraint here is a safe, non-destructive schema change, not a data
--     migration.
--
-- Adds `product_files` for the digital deliverable attached to a product.
-- The table supports multiple files per product for future phases; Phase 3
-- only ever inserts/shows one (the "primary" file).
--
-- Adds two workspace-scoped Storage buckets:
--   product-covers  (public read - non-sensitive marketing image)
--   product-files   (private - the actual digital deliverable)
-- Both are governed by Storage RLS policies keyed off the object path
-- convention `{workspace_id}/{product_id}/{filename}`, reusing the same
-- is_workspace_member / has_workspace_role helpers as every other table.

-- 1. Extend products -----------------------------------------------------

alter table public.products
  add column if not exists description text,
  add column if not exists currency text not null default 'IDR',
  add column if not exists cover_image_url text;

alter table public.products drop constraint if exists products_type_check;
alter table public.products alter column type set default 'digital';
alter table public.products
  add constraint products_type_check check (type in ('digital', 'physical'));

-- 2. product_files --------------------------------------------------------

create table if not exists public.product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  file_size bigint not null default 0 check (file_size >= 0),
  mime_type text,
  created_at timestamptz not null default now()
);

alter table public.product_files enable row level security;

create index if not exists idx_product_files_product on public.product_files(product_id);
create index if not exists idx_product_files_workspace on public.product_files(workspace_id);

drop policy if exists "product_files_select_member" on public.product_files;
create policy "product_files_select_member" on public.product_files
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "product_files_insert_editor" on public.product_files;
create policy "product_files_insert_editor" on public.product_files
  for insert with check (public.has_workspace_role(workspace_id, array['owner','admin','editor']));

drop policy if exists "product_files_update_editor" on public.product_files;
create policy "product_files_update_editor" on public.product_files
  for update using (public.has_workspace_role(workspace_id, array['owner','admin','editor']));

drop policy if exists "product_files_delete_admin" on public.product_files;
create policy "product_files_delete_admin" on public.product_files
  for delete using (public.has_workspace_role(workspace_id, array['owner','admin']));

-- 3. Storage buckets -------------------------------------------------------
-- product-covers: public read (safe — non-sensitive images), 5 MB cap, image
--   mime types only, matches the spec's "sensible maximum such as 5MB".
-- product-files: private, no public URL ever generated. 200MB bucket cap —
--   see the Phase 3 completion report for the caveat that this project's
--   platform-level Storage upload limit (Dashboard > Settings > Storage) may
--   be lower and, if so, silently overrides this bucket-level number.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-covers', 'product-covers', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('product-files', 'product-files', false, 209715200, null)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 4. Storage policies -------------------------------------------------------
-- Path convention: {workspace_id}/{product_id}/{filename}
-- storage.foldername(name) -> text[] of folder segments (excludes filename),
-- so [1] is always the workspace_id segment of the path.

drop policy if exists "product_covers_select_member" on storage.objects;
create policy "product_covers_select_member" on storage.objects
  for select using (
    bucket_id = 'product-covers'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "product_covers_insert_editor" on storage.objects;
create policy "product_covers_insert_editor" on storage.objects
  for insert with check (
    bucket_id = 'product-covers'
    and public.has_workspace_role(((storage.foldername(name))[1])::uuid, array['owner','admin','editor'])
  );

drop policy if exists "product_covers_update_editor" on storage.objects;
create policy "product_covers_update_editor" on storage.objects
  for update using (
    bucket_id = 'product-covers'
    and public.has_workspace_role(((storage.foldername(name))[1])::uuid, array['owner','admin','editor'])
  );

drop policy if exists "product_covers_delete_editor" on storage.objects;
create policy "product_covers_delete_editor" on storage.objects
  for delete using (
    bucket_id = 'product-covers'
    and public.has_workspace_role(((storage.foldername(name))[1])::uuid, array['owner','admin','editor'])
  );

drop policy if exists "product_files_storage_select_member" on storage.objects;
create policy "product_files_storage_select_member" on storage.objects
  for select using (
    bucket_id = 'product-files'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "product_files_storage_insert_editor" on storage.objects;
create policy "product_files_storage_insert_editor" on storage.objects
  for insert with check (
    bucket_id = 'product-files'
    and public.has_workspace_role(((storage.foldername(name))[1])::uuid, array['owner','admin','editor'])
  );

drop policy if exists "product_files_storage_update_editor" on storage.objects;
create policy "product_files_storage_update_editor" on storage.objects
  for update using (
    bucket_id = 'product-files'
    and public.has_workspace_role(((storage.foldername(name))[1])::uuid, array['owner','admin','editor'])
  );

drop policy if exists "product_files_storage_delete_editor" on storage.objects;
create policy "product_files_storage_delete_editor" on storage.objects
  for delete using (
    bucket_id = 'product-files'
    and public.has_workspace_role(((storage.foldername(name))[1])::uuid, array['owner','admin','editor'])
  );
