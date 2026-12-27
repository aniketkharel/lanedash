-- Lane Dash private 1v1 Duel beta schema, RPCs and Realtime Authorization policies.
-- Apply with `supabase db push` or paste into the Supabase SQL editor.
-- Also enable Anonymous Sign-Ins and disable "Allow public access" in Realtime settings.
create extension if not exists pgcrypto;

create table if not exists public.duel_config (
  id boolean primary key default true check (id),
  max_active_rooms integer not null default 1 check (
    max_active_rooms between 1
    and 50
  )
);

insert into
  public.duel_config (id, max_active_rooms)
values
  (true, 1) on conflict (id) do nothing;

create table if not exists public.duel_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[A-Z0-9]{4}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  phase text not null default 'lobby' check (
    phase in (
      'lobby',
      'countdown',
      'playing',
      'paused',
      'round_end',
      'finished',
      'aborted',
      'expired'
    )
  ),
  match_id uuid not null default gen_random_uuid(),
  round_index integer not null default 0 check (
    round_index >= 0
    and round_index <= 2
  ),
  seed bigint not null,
  start_at timestamptz,
  expires_at timestamptz not null default (now() + interval '2 hours'),
  host_lease_until timestamptz not null default (now() + interval '30 seconds'),
  host_heartbeat_at timestamptz not null default now(),
  final_result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists duel_rooms_active_code_idx on public.duel_rooms (code)
where
  phase in (
    'lobby',
    'countdown',
    'playing',
    'paused',
    'round_end'
  );

create index if not exists duel_rooms_active_lease_idx on public.duel_rooms (phase, expires_at, host_lease_until);

create table if not exists public.duel_members (
  room_id uuid not null references public.duel_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  display_name text not null check (
    char_length(btrim(display_name)) between 1
    and 24
  ),
  ready boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat)
);

create index if not exists duel_members_user_idx on public.duel_members (user_id);

alter table
  public.duel_config enable row level security;

alter table
  public.duel_rooms enable row level security;

alter table
  public.duel_members enable row level security;

revoke all on table public.duel_config
from
  public,
  anon,
  authenticated;

revoke all on table public.duel_rooms
from
  public,
  anon,
  authenticated;

revoke all on table public.duel_members
from
  public,
  anon,
  authenticated;

create
or replace function public._duel_topic_room(p_topic text) returns uuid language sql immutable
set
  search_path = public,
  pg_temp as $ lane_dash $
select
  case
    when p_topic ~ '^duel:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:(state|input:[01])$' then split_part(p_topic, ':', 2) :: uuid
    else null
  end;

$ lane_dash $;

create
or replace function public._duel_can_read_topic(p_topic text) returns boolean language sql stable security definer
set
  search_path = public,
  pg_temp as $ lane_dash $
select
  exists (
    select
      1
    from
      public.duel_members m
      join public.duel_rooms r on r.id = m.room_id
    where
      r.id = public._duel_topic_room(p_topic)
      and m.user_id = auth.uid()
      and r.expires_at > now()
      and r.phase <> 'expired'
  );

$ lane_dash $;

create
or replace function public._duel_can_write_state(p_topic text) returns boolean language sql stable security definer
set
  search_path = public,
  pg_temp as $ lane_dash $
select
  exists (
    select
      1
    from
      public.duel_rooms r
    where
      r.id = public._duel_topic_room(p_topic)
      and r.host_id = auth.uid()
      and r.expires_at > now()
      and r.host_lease_until > now() - interval '15 seconds'
      and p_topic = 'duel:' || r.id :: text || ':state'
      and r.phase in (
        'lobby',
        'countdown',
        'playing',
        'paused',
        'round_end',
        'finished'
      )
  );

$ lane_dash $;

create
or replace function public._duel_can_write_input(p_topic text) returns boolean language sql stable security definer
set
  search_path = public,
  pg_temp as $ lane_dash $
select
  exists (
    select
      1
    from
      public.duel_members m
      join public.duel_rooms r on r.id = m.room_id
    where
      r.id = public._duel_topic_room(p_topic)
      and m.user_id = auth.uid()
      and m.seat = 1
      and split_part(p_topic, ':', 3) = 'input'
      and split_part(p_topic, ':', 4) = m.seat :: text
      and r.expires_at > now()
      and r.phase in (
        'lobby',
        'countdown',
        'playing',
        'paused',
        'round_end',
        'finished'
      )
  );

$ lane_dash $;

revoke all on function public._duel_topic_room(text)
from
  public,
  anon,
  authenticated;

revoke all on function public._duel_can_read_topic(text)
from
  public,
  anon,
  authenticated;

revoke all on function public._duel_can_write_state(text)
from
  public,
  anon,
  authenticated;

revoke all on function public._duel_can_write_input(text)
from
  public,
  anon,
  authenticated;

grant execute on function public._duel_can_read_topic(text) to authenticated;

grant execute on function public._duel_can_write_state(text) to authenticated;

grant execute on function public._duel_can_write_input(text) to authenticated;

create
or replace function public._duel_cleanup_stale() returns void language sql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $
update
  public.duel_rooms
set
  phase = 'expired',
  final_result = coalesce(
    final_result,
    jsonb_build_object('reason', 'expired')
  ),
  updated_at = now()
where
  phase in (
    'lobby',
    'countdown',
    'playing',
    'paused',
    'round_end'
  )
  and (
    expires_at <= now()
    or host_lease_until <= now()
  );

$ lane_dash $;

revoke all on function public._duel_cleanup_stale()
from
  public,
  anon,
  authenticated;

create
or replace function public._duel_room_payload(p_room_id uuid) returns jsonb language sql stable security definer
set
  search_path = public,
  pg_temp as $ lane_dash $
select
  jsonb_build_object(
    'room',
    to_jsonb(r),
    'members',
    coalesce(
      (
        select
          jsonb_agg(
            to_jsonb(m)
            order by
              m.seat
          )
        from
          public.duel_members m
        where
          m.room_id = r.id
      ),
      '[]' :: jsonb
    )
  )
from
  public.duel_rooms r
where
  r.id = p_room_id;

$ lane_dash $;

revoke all on function public._duel_room_payload(uuid)
from
  public,
  anon,
  authenticated;

create
or replace function public.duel_server_time() returns text language sql stable security definer
set
  search_path = public,
  pg_temp as $ lane_dash $
select
  to_char(
    clock_timestamp() at time zone 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
  );

$ lane_dash $;

create
or replace function public.duel_create_room(p_name text) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

v_name text := btrim(coalesce(p_name, ''));

v_code text;

v_room_id uuid;

v_seed bigint;

v_limit integer;

v_active integer;

v_attempt integer := 0;

v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

v_i integer;

begin if v_uid is null then raise exception 'not_authenticated';

end if;

if char_length(v_name) < 1
or char_length(v_name) > 24 then raise exception 'invalid_name';

end if;

perform pg_advisory_xact_lock(hashtext('lane_dash_duel_admission'));

perform public._duel_cleanup_stale();

select
  coalesce(max_active_rooms, 1) into v_limit
from
  public.duel_config
where
  id = true;

v_limit := coalesce(v_limit, 1);

select
  count(*) into v_active
from
  public.duel_rooms
where
  phase in (
    'lobby',
    'countdown',
    'playing',
    'paused',
    'round_end'
  )
  and expires_at > now()
  and host_lease_until > now();

if v_active >= v_limit then raise exception 'room_limit';

end if;

v_seed := floor(random() * 4294967296) :: bigint;

loop v_attempt := v_attempt + 1;

v_code := '';

for v_i in 1..4 loop v_code := v_code || substr(
  v_alphabet,
  1 + floor(random() * length(v_alphabet)) :: integer,
  1
);

end loop;

begin
insert into
  public.duel_rooms (
    code,
    host_id,
    phase,
    match_id,
    round_index,
    seed,
    expires_at,
    host_lease_until,
    host_heartbeat_at
  )
values
  (
    v_code,
    v_uid,
    'lobby',
    gen_random_uuid(),
    0,
    v_seed,
    now() + interval '2 hours',
    now() + interval '30 seconds',
    now()
  ) returning id into v_room_id;

exit;

exception
when unique_violation then if v_attempt >= 12 then raise exception 'room_limit';

end if;

end;

end loop;

insert into
  public.duel_members (room_id, user_id, seat, display_name, ready)
values
  (v_room_id, v_uid, 0, v_name, false);

return public._duel_room_payload(v_room_id);

end;

$ lane_dash $;

create
or replace function public.duel_join_room(p_code text, p_name text) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

v_name text := btrim(coalesce(p_name, ''));

v_code text := upper(
  regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')
);

v_room public.duel_rooms % rowtype;

v_existing public.duel_members % rowtype;

v_count integer;

begin if v_uid is null then raise exception 'not_authenticated';

end if;

if char_length(v_name) < 1
or char_length(v_name) > 24 then raise exception 'invalid_name';

end if;

if v_code !~ '^[A-Z0-9]{4}$' then raise exception 'invalid_code';

end if;

perform pg_advisory_xact_lock(hashtext('lane_dash_duel_join:' || v_code));

perform public._duel_cleanup_stale();

select
  * into v_room
from
  public.duel_rooms r
where
  r.code = v_code
  and r.phase in (
    'lobby',
    'countdown',
    'playing',
    'paused',
    'round_end',
    'finished'
  )
  and r.expires_at > now()
order by
  (r.phase = 'finished') asc,
  r.created_at desc
limit
  1 for
update
;

if not found then raise exception 'room_not_found';

end if;

select
  * into v_existing
from
  public.duel_members m
where
  m.room_id = v_room.id
  and m.user_id = v_uid;

if found then return public._duel_room_payload(v_room.id);

end if;

if v_room.phase <> 'lobby' then raise exception 'room_in_progress';

end if;

if v_room.host_lease_until <= now() then raise exception 'room_expired';

end if;

select
  count(*) into v_count
from
  public.duel_members m
where
  m.room_id = v_room.id;

if v_count >= 2 then raise exception 'room_full';

end if;

begin
insert into
  public.duel_members (room_id, user_id, seat, display_name, ready)
values
  (v_room.id, v_uid, 1, v_name, false);

exception
when unique_violation then raise exception 'room_full';

end;

return public._duel_room_payload(v_room.id);

end;

$ lane_dash $;

create
or replace function public.duel_get_room(p_room_id uuid) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

begin if v_uid is null then raise exception 'not_authenticated';

end if;

if not exists (
  select
    1
  from
    public.duel_members m
  where
    m.room_id = p_room_id
    and m.user_id = v_uid
) then raise exception 'not_member';

end if;

return public._duel_room_payload(p_room_id);

end;

$ lane_dash $;

create
or replace function public.duel_set_ready(p_room_id uuid, p_ready boolean) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

v_phase text;

begin if v_uid is null then raise exception 'not_authenticated';

end if;

select
  r.phase into v_phase
from
  public.duel_rooms r
where
  r.id = p_room_id for
update
;

if not found then raise exception 'room_not_found';

end if;

if not exists (
  select
    1
  from
    public.duel_members m
  where
    m.room_id = p_room_id
    and m.user_id = v_uid
) then raise exception 'not_member';

end if;

if v_phase <> 'lobby' then raise exception 'room_in_progress';

end if;

update
  public.duel_members
set
  ready = coalesce(p_ready, false)
where
  room_id = p_room_id
  and user_id = v_uid;

return public._duel_room_payload(p_room_id);

end;

$ lane_dash $;

create
or replace function public.duel_renew_lease(p_room_id uuid) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

v_lease timestamptz;

v_server timestamptz := clock_timestamp();

begin if v_uid is null then raise exception 'not_authenticated';

end if;

update
  public.duel_rooms
set
  host_lease_until = now() + interval '30 seconds',
  host_heartbeat_at = now(),
  expires_at = greatest(expires_at, now() + interval '15 minutes'),
  updated_at = now()
where
  id = p_room_id
  and host_id = v_uid
  and phase in (
    'lobby',
    'countdown',
    'playing',
    'paused',
    'round_end'
  )
  and expires_at > now() returning host_lease_until into v_lease;

if not found then if exists (
  select
    1
  from
    public.duel_rooms
  where
    id = p_room_id
) then raise exception 'not_host';

end if;

raise exception 'room_not_found';

end if;

return jsonb_build_object(
  'host_lease_until',
  v_lease,
  'server_time',
  to_char(
    v_server at time zone 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
  )
);

end;

$ lane_dash $;

create
or replace function public.duel_update_room(
  p_room_id uuid,
  p_phase text default null,
  p_round_index integer default null,
  p_seed bigint default null,
  p_start_at timestamptz default null,
  p_match_id uuid default null,
  p_final_result jsonb default null,
  p_clear_result boolean default false
) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

v_room_id uuid;

begin if v_uid is null then raise exception 'not_authenticated';

end if;

if p_phase is not null
and p_phase not in (
  'lobby',
  'countdown',
  'playing',
  'paused',
  'round_end',
  'finished',
  'aborted'
) then raise exception 'invalid_phase';

end if;

update
  public.duel_rooms
set
  phase = coalesce(p_phase, phase),
  round_index = coalesce(p_round_index, round_index),
  seed = coalesce(p_seed, seed),
  start_at = coalesce(p_start_at, start_at),
  match_id = coalesce(p_match_id, match_id),
  final_result = case
    when coalesce(p_clear_result, false) then null
    else coalesce(p_final_result, final_result)
  end,
  host_lease_until = now() + interval '30 seconds',
  host_heartbeat_at = now(),
  expires_at = greatest(expires_at, now() + interval '15 minutes'),
  updated_at = now()
where
  id = p_room_id
  and host_id = v_uid returning id into v_room_id;

if not found then if exists (
  select
    1
  from
    public.duel_rooms
  where
    id = p_room_id
) then raise exception 'not_host';

end if;

raise exception 'room_not_found';

end if;

return public._duel_room_payload(v_room_id);

end;

$ lane_dash $;

create
or replace function public.duel_leave_room(p_room_id uuid) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

v_host uuid;

v_phase text;

begin if v_uid is null then raise exception 'not_authenticated';

end if;

select
  host_id,
  phase into v_host,
  v_phase
from
  public.duel_rooms
where
  id = p_room_id for
update
;

if not found then raise exception 'room_not_found';

end if;

if not exists (
  select
    1
  from
    public.duel_members
  where
    room_id = p_room_id
    and user_id = v_uid
) then raise exception 'not_member';

end if;

if v_host = v_uid then
update
  public.duel_rooms
set
  phase = case
    when phase in ('finished', 'aborted', 'expired') then phase
    else 'aborted'
  end,
  final_result = case
    when phase in ('finished', 'aborted', 'expired') then final_result
    else coalesce(
      final_result,
      jsonb_build_object('reason', 'host_left')
    )
  end,
  expires_at = least(expires_at, now() + interval '5 minutes'),
  updated_at = now()
where
  id = p_room_id;

delete from
  public.duel_members
where
  room_id = p_room_id;

return jsonb_build_object('room_id', p_room_id, 'phase', 'aborted');

end if;

delete from
  public.duel_members
where
  room_id = p_room_id
  and user_id = v_uid;

if v_phase = 'lobby' then
update
  public.duel_members
set
  ready = false
where
  room_id = p_room_id;

end if;

return jsonb_build_object('room_id', p_room_id, 'left', true);

end;

$ lane_dash $;

create
or replace function public.duel_abort_room(p_room_id uuid) returns jsonb language plpgsql security definer
set
  search_path = public,
  pg_temp as $ lane_dash $ declare v_uid uuid := auth.uid();

begin if v_uid is null then raise exception 'not_authenticated';

end if;

update
  public.duel_rooms
set
  phase = case
    when phase in ('finished', 'aborted', 'expired') then phase
    else 'aborted'
  end,
  final_result = case
    when phase in ('finished', 'aborted', 'expired') then final_result
    else coalesce(
      final_result,
      jsonb_build_object('reason', 'aborted')
    )
  end,
  expires_at = least(expires_at, now() + interval '5 minutes'),
  updated_at = now()
where
  id = p_room_id
  and (
    host_id = v_uid
    or exists (
      select
        1
      from
        public.duel_members m
      where
        m.room_id = p_room_id
        and m.user_id = v_uid
    )
  );

if not found then if exists (
  select
    1
  from
    public.duel_rooms
  where
    id = p_room_id
) then raise exception 'not_member';

end if;

raise exception 'room_not_found';

end if;

return public._duel_room_payload(p_room_id);

end;

$ lane_dash $;

revoke all on function public.duel_server_time()
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_create_room(text)
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_join_room(text, text)
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_get_room(uuid)
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_set_ready(uuid, boolean)
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_renew_lease(uuid)
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_update_room(
  uuid,
  text,
  integer,
  bigint,
  timestamptz,
  uuid,
  jsonb,
  boolean
)
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_leave_room(uuid)
from
  public,
  anon,
  authenticated;

revoke all on function public.duel_abort_room(uuid)
from
  public,
  anon,
  authenticated;

grant execute on function public.duel_server_time() to authenticated;

grant execute on function public.duel_create_room(text) to authenticated;

grant execute on function public.duel_join_room(text, text) to authenticated;

grant execute on function public.duel_get_room(uuid) to authenticated;

grant execute on function public.duel_set_ready(uuid, boolean) to authenticated;

grant execute on function public.duel_renew_lease(uuid) to authenticated;

grant execute on function public.duel_update_room(
  uuid,
  text,
  integer,
  bigint,
  timestamptz,
  uuid,
  jsonb,
  boolean
) to authenticated;

grant execute on function public.duel_leave_room(uuid) to authenticated;

grant execute on function public.duel_abort_room(uuid) to authenticated;

drop policy if exists "duel realtime read" on realtime.messages;

drop policy if exists "duel realtime presence" on realtime.messages;

drop policy if exists "duel realtime host state broadcast" on realtime.messages;

drop policy if exists "duel realtime guest input broadcast" on realtime.messages;

create policy "duel realtime read" on realtime.messages for
select
  to authenticated using (
    realtime.messages.extension in ('broadcast', 'presence')
    and public._duel_can_read_topic(
      (
        select
          realtime.topic()
      )
    )
  );

create policy "duel realtime presence" on realtime.messages for
insert
  to authenticated with check (
    realtime.messages.extension = 'presence'
    and (
      select
        realtime.topic()
    ) ~ '^duel:[0-9a-fA-F-]{36}:state$'
    and public._duel_can_read_topic(
      (
        select
          realtime.topic()
      )
    )
  );

create policy "duel realtime host state broadcast" on realtime.messages for
insert
  to authenticated with check (
    realtime.messages.extension = 'broadcast'
    and public._duel_can_write_state(
      (
        select
          realtime.topic()
      )
    )
  );

create policy "duel realtime guest input broadcast" on realtime.messages for
insert
  to authenticated with check (
    realtime.messages.extension = 'broadcast'
    and public._duel_can_write_input(
      (
        select
          realtime.topic()
      )
    )
  );