-- Phase 1: Authentication + Workspace
-- profiles, workspaces, workspace_members, workspace_settings + RLS

create extension if not exists "pgcrypto";

-- =========================
-- profiles
-- =========================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

-- =========================
-- workspaces
-- =========================
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;

-- =========================
-- workspace_members
-- =========================
create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','editor','support','viewer')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

alter table public.workspace_members enable row level security;

-- =========================
-- workspace_settings
-- =========================
create table public.workspace_settings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  selling_type text,
  main_goal text,
  onboarding_completed boolean not null default false,
  onboarding_step int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workspace_settings enable row level security;

-- =========================
-- helper functions (security definer, avoid RLS recursion)
-- =========================
create or replace function public.is_workspace_member(_workspace_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = _workspace_id and wm.user_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(_workspace_id uuid, _roles text[])
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = _workspace_id and wm.user_id = auth.uid() and wm.role = any(_roles)
  );
$$;

-- =========================
-- policies: workspaces
-- =========================
create policy "workspaces_select_member" on public.workspaces
  for select using (public.is_workspace_member(id));

create policy "workspaces_insert_owner" on public.workspaces
  for insert with check (owner_id = auth.uid());

create policy "workspaces_update_admin" on public.workspaces
  for update using (public.has_workspace_role(id, array['owner','admin']));

create policy "workspaces_delete_owner" on public.workspaces
  for delete using (owner_id = auth.uid());

-- =========================
-- policies: workspace_members
-- =========================
create policy "members_select_same_workspace" on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));

create policy "members_insert_owner_or_self" on public.workspace_members
  for insert with check (
    user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['owner','admin'])
  );

create policy "members_update_admin" on public.workspace_members
  for update using (public.has_workspace_role(workspace_id, array['owner','admin']));

create policy "members_delete_admin" on public.workspace_members
  for delete using (public.has_workspace_role(workspace_id, array['owner','admin']));

-- =========================
-- policies: workspace_settings
-- =========================
create policy "settings_select_member" on public.workspace_settings
  for select using (public.is_workspace_member(workspace_id));

create policy "settings_update_admin" on public.workspace_settings
  for update using (public.has_workspace_role(workspace_id, array['owner','admin']));

create policy "settings_insert_owner" on public.workspace_settings
  for insert with check (public.has_workspace_role(workspace_id, array['owner','admin']));

-- =========================
-- RPC: atomic workspace creation for the current authenticated user
-- =========================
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

  return new_workspace;
end;
$$;

grant execute on function public.create_workspace_for_current_user(text, text) to authenticated;

-- =========================
-- trigger: auto-create profile on new auth user
-- =========================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =========================
-- updated_at triggers
-- =========================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at_profiles
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_workspaces
  before update on public.workspaces
  for each row execute procedure public.set_updated_at();

create trigger set_updated_at_workspace_settings
  before update on public.workspace_settings
  for each row execute procedure public.set_updated_at();

-- =========================
-- indexes
-- =========================
create index idx_workspace_members_user on public.workspace_members(user_id);
create index idx_workspace_members_workspace on public.workspace_members(workspace_id);
create index idx_workspaces_owner on public.workspaces(owner_id);
