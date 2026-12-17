begin;
-- This manifest identifies the immutable save/progression layout for content v1.
insert into public.td_content_releases (version, rules_version, save_schema_version, manifest_sha256, accepting_writes)
values (1, 1, 1, encode(sha256(convert_to(
  'tram-den-mua-nuoc/v1:entry,mid,boss;entry,mid,boss;entry,mid,boss;light_spool,heavy_staff;reserve_cell,guard_sole',
  'UTF8'
)), 'hex'), true);

insert into public.td_checkpoint_catalog (content_version, stage_no, gate)
select 1, stage.no, gate.name
from generate_series(1, 3) as stage(no)
cross join (values ('entry'), ('mid'), ('boss')) as gate(name);

create table public.td_rate_windows (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('read', 'write', 'delete')),
  window_started timestamptz not null,
  hits smallint not null check (hits between 1 and 30),
  primary key (user_id, action)
);
alter table public.td_rate_windows enable row level security;
revoke all on public.td_rate_windows from public, anon, authenticated, service_role;

create function public.td_take_request(p_user_id uuid, p_action text)
returns boolean language plpgsql security definer set search_path = pg_catalog as $$
declare
  cap integer;
  bucket timestamptz := date_trunc('minute', now());
begin
  cap := case p_action when 'read' then 30 when 'write' then 12 when 'delete' then 3 end;
  if cap is null then
    return false;
  end if;
  insert into public.td_rate_windows (user_id, action, window_started, hits)
  values (p_user_id, p_action, bucket, 1)
  on conflict (user_id, action) do update set
    window_started = excluded.window_started,
    hits = case when td_rate_windows.window_started = excluded.window_started
      then td_rate_windows.hits + 1 else 1 end
  where td_rate_windows.window_started < excluded.window_started
    or (td_rate_windows.window_started = excluded.window_started and td_rate_windows.hits < cap);
  return found;
end;
$$;

create function public.td_prune_receipts()
returns bigint language sql security definer set search_path = pg_catalog as $$
  with eligible as (
    select user_id, mode, request_id from public.td_save_receipts
    where expires_at < now()
    order by expires_at
    limit 500
    for update skip locked
  ), pruned as (
    delete from public.td_save_receipts as receipts
    using eligible
    where receipts.user_id = eligible.user_id and receipts.mode = eligible.mode
      and receipts.request_id = eligible.request_id
    returning 1
  )
  select count(*) from pruned
$$;

revoke all on function public.td_take_request(uuid, text), public.td_prune_receipts() from public, anon, authenticated, service_role;
grant execute on function public.td_take_request(uuid, text), public.td_prune_receipts() to service_role;
commit;
