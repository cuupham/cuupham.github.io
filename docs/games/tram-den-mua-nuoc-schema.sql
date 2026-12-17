-- Proposed PostgreSQL migration for a dedicated Supabase project.
-- Run after managed Auth is available. Seed releases and checkpoints from the
-- published asset manifest in the implementation. This file does not seed production.
begin;

create table public.td_content_releases (
  version integer primary key check (version > 0),
  rules_version integer not null check (rules_version > 0),
  save_schema_version smallint not null check (save_schema_version = 1),
  manifest_sha256 text not null unique check (manifest_sha256 ~ '^[0-9a-f]{64}$'),
  accepting_writes boolean not null default false,
  published_at timestamptz not null default now(),
  unique (version, save_schema_version)
);

create table public.td_checkpoint_catalog (
  content_version integer not null references public.td_content_releases(version),
  stage_no smallint not null check (stage_no between 1 and 3),
  gate text not null check (gate in ('entry', 'mid', 'boss')),
  ordinal smallint generated always as (
    ((stage_no - 1) * 3 + case gate when 'entry' then 1 when 'mid' then 2 else 3 end)::smallint
  ) stored,
  primary key (content_version, stage_no, gate),
  unique (content_version, ordinal)
);

create table public.td_campaign_saves (
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('standard', 'assist')),
  revision integer not null check (revision > 0),
  run_id uuid not null,
  schema_version smallint not null,
  content_version integer not null,
  stage_no smallint not null,
  gate text not null,
  cleared boolean not null,
  upgrade_1 text check (upgrade_1 in ('light_spool', 'heavy_staff')),
  upgrade_2 text check (upgrade_2 in ('reserve_cell', 'guard_sole')),
  active_ms integer not null check (active_ms between 0 and 604800000),
  deaths integer not null check (deaths between 0 and 10000),
  best_combo integer not null check (best_combo between 0 and 10000),
  updated_at timestamptz not null default now(),
  primary key (user_id, mode),
  foreign key (content_version, schema_version)
    references public.td_content_releases(version, save_schema_version),
  foreign key (content_version, stage_no, gate)
    references public.td_checkpoint_catalog(content_version, stage_no, gate),
  check (not cleared or (stage_no = 3 and gate = 'boss')),
  check ((upgrade_1 is not null) = (stage_no >= 2)),
  check ((upgrade_2 is not null) = (stage_no >= 3))
);

create table public.td_save_receipts (
  user_id uuid not null,
  mode text not null,
  request_id uuid not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  result_revision integer not null check (result_revision > 0),
  response jsonb not null check (jsonb_typeof(response) = 'object' and octet_length(response::text) <= 4096),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  primary key (user_id, mode, request_id),
  foreign key (user_id, mode) references public.td_campaign_saves(user_id, mode) on delete cascade,
  check (expires_at > created_at)
);
create index td_save_receipts_expiration_idx on public.td_save_receipts(expires_at);
create index td_campaign_saves_checkpoint_idx on public.td_campaign_saves(content_version, stage_no, gate);

alter table public.td_content_releases enable row level security;
alter table public.td_checkpoint_catalog enable row level security;
alter table public.td_campaign_saves enable row level security;
alter table public.td_save_receipts enable row level security;

revoke all on public.td_content_releases, public.td_checkpoint_catalog,
  public.td_campaign_saves, public.td_save_receipts from public, anon, authenticated, service_role;
grant select on public.td_content_releases, public.td_checkpoint_catalog to service_role;
grant select on public.td_campaign_saves to service_role;
grant select, delete on public.td_save_receipts to service_role;

-- Only the trusted Edge Function can call this procedure. It verifies the
-- session, parses the strict request contract, and computes the canonical hash.
-- Database checks remain the fallback for malformed data and invalid transitions.
create function public.td_apply_campaign_save(
  p_user_id uuid,
  p_mode text,
  p_request_id uuid,
  p_expected_revision integer,
  p_op text,
  p_snapshot jsonb,
  p_hash text
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  existing public.td_campaign_saves%rowtype;
  receipt public.td_save_receipts%rowtype;
  incoming public.td_campaign_saves%rowtype;
  prior_gate smallint;
  next_gate smallint;
  snapshot jsonb;
  result jsonb;
begin
  if p_user_id is null or p_request_id is null
      or p_mode is null or p_mode not in ('standard', 'assist')
      or p_op is null or p_op not in ('save', 'restart', 'replace')
      or p_expected_revision is null or p_expected_revision < 0
      or p_hash is null or p_hash !~ '^[0-9a-f]{64}$'
      or jsonb_typeof(p_snapshot) is distinct from 'object'
      or octet_length(p_snapshot::text) > 4096 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;

  -- Lock an account first, then the row if present. This also serializes
  -- first inserts, for which there is no slot row to lock yet.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 7019));
  select * into receipt from public.td_save_receipts
    where user_id = p_user_id and mode = p_mode and request_id = p_request_id;
  if found then
    if receipt.payload_sha256 <> p_hash then
      return jsonb_build_object('code', 'request_id_conflict');
    end if;
    return receipt.response;
  end if;

  select * into existing from public.td_campaign_saves
    where user_id = p_user_id and mode = p_mode for update;
  if coalesce(existing.revision, 0) <> p_expected_revision then
    return jsonb_build_object('code', 'revision_conflict', 'revision', coalesce(existing.revision, 0));
  end if;

  incoming.user_id := p_user_id;
  incoming.mode := p_mode;
  incoming.revision := p_expected_revision + 1;
  incoming.run_id := (p_snapshot->>'runId')::uuid;
  incoming.schema_version := (p_snapshot->>'schemaVersion')::smallint;
  incoming.content_version := (p_snapshot->>'contentVersion')::integer;
  incoming.stage_no := (p_snapshot->>'stageNo')::smallint;
  incoming.gate := p_snapshot->>'gate';
  incoming.cleared := (p_snapshot->>'cleared')::boolean;
  incoming.upgrade_1 := p_snapshot->>'upgrade1';
  incoming.upgrade_2 := p_snapshot->>'upgrade2';
  incoming.active_ms := (p_snapshot->>'activeMs')::integer;
  incoming.deaths := (p_snapshot->>'deaths')::integer;
  incoming.best_combo := (p_snapshot->>'bestCombo')::integer;
  incoming.updated_at := clock_timestamp();

  select c.ordinal into next_gate
    from public.td_checkpoint_catalog as c
    join public.td_content_releases as r on r.version = c.content_version
    where r.accepting_writes and r.save_schema_version = incoming.schema_version
      and c.content_version = incoming.content_version
      and c.stage_no = incoming.stage_no and c.gate = incoming.gate;
  if not found then
    return jsonb_build_object('code', 'unsupported_checkpoint');
  end if;

  if p_op = 'restart' and (
    next_gate <> 1 or incoming.cleared or incoming.active_ms <> 0
    or incoming.deaths <> 0 or incoming.best_combo <> 0
    or (existing.run_id is not null and existing.run_id = incoming.run_id)
  ) then
    return jsonb_build_object('code', 'invalid_restart');
  end if;

  if p_op = 'save' and existing.revision is not null then
    select ordinal into prior_gate from public.td_checkpoint_catalog
      where content_version = existing.content_version and stage_no = existing.stage_no
        and gate = existing.gate;
    if incoming.run_id is distinct from existing.run_id
        or incoming.content_version <> existing.content_version
        or next_gate < prior_gate
        or (existing.cleared and not incoming.cleared)
        or incoming.active_ms < existing.active_ms or incoming.deaths < existing.deaths
        or incoming.best_combo < existing.best_combo
        or (existing.upgrade_1 is not null and incoming.upgrade_1 is distinct from existing.upgrade_1)
        or (existing.upgrade_2 is not null and incoming.upgrade_2 is distinct from existing.upgrade_2) then
      return jsonb_build_object('code', 'invalid_transition');
    end if;
  end if;

  insert into public.td_campaign_saves select (incoming).*
  on conflict (user_id, mode) do update set
    revision = excluded.revision, run_id = excluded.run_id,
    schema_version = excluded.schema_version, content_version = excluded.content_version,
    stage_no = excluded.stage_no, gate = excluded.gate, cleared = excluded.cleared,
    upgrade_1 = excluded.upgrade_1, upgrade_2 = excluded.upgrade_2,
    active_ms = excluded.active_ms, deaths = excluded.deaths, best_combo = excluded.best_combo,
    updated_at = excluded.updated_at;

  snapshot := jsonb_build_object(
    'runId', incoming.run_id, 'schemaVersion', incoming.schema_version,
    'contentVersion', incoming.content_version, 'stageNo', incoming.stage_no, 'gate', incoming.gate,
    'cleared', incoming.cleared, 'upgrade1', incoming.upgrade_1, 'upgrade2', incoming.upgrade_2,
    'activeMs', incoming.active_ms, 'deaths', incoming.deaths, 'bestCombo', incoming.best_combo
  );
  result := jsonb_build_object('code', 'ok', 'mode', p_mode, 'revision', incoming.revision,
    'updatedAt', incoming.updated_at, 'snapshot', snapshot);
  insert into public.td_save_receipts (user_id, mode, request_id, payload_sha256, result_revision, response)
    values (p_user_id, p_mode, p_request_id, p_hash, incoming.revision, result);
  return result;
end;
$$;

revoke all on function public.td_apply_campaign_save(uuid, text, uuid, integer, text, jsonb, text)
  from public, anon, authenticated, service_role;
grant execute on function public.td_apply_campaign_save(uuid, text, uuid, integer, text, jsonb, text)
  to service_role;

commit;
