-- Phase 5 follow-up: pin search_path on the two trigger/helper functions
-- added by 0005 that the Postgres linter flagged as "Function Search Path
-- Mutable" (WARN). Every other function in 0005 already has
-- `set search_path to 'public'`; these two were the only ones missing it.
-- Behavior is unchanged — this only closes the mutable-search-path warning.

create or replace function public.generate_order_reference()
returns text
language plpgsql
set search_path to 'public'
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
set search_path to 'public'
as $$
begin
  if new.public_reference is null then
    new.public_reference := public.generate_order_reference();
  end if;
  return new;
end;
$$;
