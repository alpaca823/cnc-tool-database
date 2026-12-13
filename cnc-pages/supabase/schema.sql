-- Run once in the Supabase SQL Editor. All app access goes through cnc-api.
create table if not exists public.cnc_state (
  id text primary key check (id = 'main'),
  revision bigint not null default 0,
  data jsonb
);
insert into public.cnc_state (id) values ('main') on conflict do nothing;
create table if not exists public.cnc_sessions (
  token_hash text primary key,
  data jsonb not null,
  expires_at timestamptz not null
);
alter table public.cnc_state enable row level security;
alter table public.cnc_sessions enable row level security;
revoke all on public.cnc_state, public.cnc_sessions from anon, authenticated;
grant all on public.cnc_state, public.cnc_sessions to service_role;
-- No browser SELECT policies: credential hashes and sessions remain server-only.

-- Additive upgrade for existing installations. Inventory/auth data is untouched.
create table if not exists public.cnc_visit_days (
  day date primary key,
  visits bigint not null default 0 check (visits >= 0)
);
create table if not exists public.cnc_visit_sessions (
  session_hash text primary key check (session_hash ~ '^[0-9a-f]{64}$'),
  last_counted timestamptz not null
);
create index if not exists cnc_visit_sessions_last_counted_idx
  on public.cnc_visit_sessions (last_counted);
alter table public.cnc_visit_days enable row level security;
alter table public.cnc_visit_sessions enable row level security;
revoke all on public.cnc_visit_days, public.cnc_visit_sessions from public, anon, authenticated;
grant all on public.cnc_visit_days, public.cnc_visit_sessions to service_role;

create or replace function public.cnc_get_visitor_stats()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'today', coalesce(sum(visits) filter (where day = (current_timestamp at time zone 'America/New_York')::date), 0),
    'total', coalesce(sum(visits), 0),
    'timezone', 'America/New_York'
  ) from public.cnc_visit_days;
$$;

create or replace function public.cnc_track_visit(p_session_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  counted boolean := false;
  visit_time timestamptz := current_timestamp;
begin
  if p_session_hash is null or p_session_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid visit session';
  end if;
  -- The conditional UPSERT serializes concurrent requests for the same session.
  insert into public.cnc_visit_sessions as sessions (session_hash, last_counted)
    values (p_session_hash, visit_time)
    on conflict (session_hash) do update set last_counted = excluded.last_counted
    where sessions.last_counted <= visit_time - interval '30 minutes'
    returning true into counted;
  if counted then
    insert into public.cnc_visit_days as days (day, visits)
      values ((visit_time at time zone 'America/New_York')::date, 1)
      on conflict (day) do update set visits = days.visits + 1;
  end if;
  -- Only anonymous, short-lived hashes are retained; totals contain no identities.
  delete from public.cnc_visit_sessions where last_counted < visit_time - interval '1 day';
  return public.cnc_get_visitor_stats();
end;
$$;
revoke execute on function public.cnc_get_visitor_stats() from public, anon, authenticated;
revoke execute on function public.cnc_track_visit(text) from public, anon, authenticated;
grant execute on function public.cnc_get_visitor_stats() to service_role;
grant execute on function public.cnc_track_visit(text) to service_role;

-- Forward-only, per-job drawing request totals. No visitor identity is stored.
create table if not exists public.cnc_drawing_downloads (
  job_id text not null check (length(job_id) between 1 and 100),
  drawing_id text not null check (length(drawing_id) between 1 and 100),
  download_count bigint not null check (download_count between 1 and 9007199254740991),
  last_download_at timestamptz not null,
  primary key (job_id, drawing_id)
);
alter table public.cnc_drawing_downloads enable row level security;
revoke all on public.cnc_drawing_downloads from public, anon, authenticated;
grant select, insert, update on public.cnc_drawing_downloads to service_role;

create or replace function public.cnc_track_drawing_download(p_job_id text, p_drawing_id text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_job_id is null or length(p_job_id) not between 1 and 100
     or p_drawing_id is null or length(p_drawing_id) not between 1 and 100 then
    raise exception 'Invalid job or drawing';
  end if;
  insert into public.cnc_drawing_downloads as totals
    (job_id, drawing_id, download_count, last_download_at)
    values (p_job_id, p_drawing_id, 1, clock_timestamp())
    on conflict (job_id, drawing_id) do update
      set download_count = totals.download_count + 1,
          last_download_at = greatest(totals.last_download_at, clock_timestamp());
end;
$$;
create or replace function public.cnc_get_drawing_downloads()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'job_id', job_id, 'drawing_id', drawing_id,
    'download_count', download_count, 'last_download_at', last_download_at
  )), '[]'::jsonb) from public.cnc_drawing_downloads;
$$;
revoke execute on function public.cnc_track_drawing_download(text,text) from public, anon, authenticated;
revoke execute on function public.cnc_get_drawing_downloads() from public, anon, authenticated;
grant execute on function public.cnc_track_drawing_download(text,text) to service_role;
grant execute on function public.cnc_get_drawing_downloads() to service_role;
-- Private atomic download transition. Called by cnc-api after file validation.
create or replace function public.cnc_download_and_start_job(
 p_job_id text, p_drawing_id text, p_expected_version text, p_job jsonb, p_report jsonb
) returns void language plpgsql security invoker set search_path='' as $$
declare saved jsonb; current_job jsonb; job_index integer;
begin
 select data into saved from public.cnc_state where id='main' for update;
 select value, (ordinality-1)::integer into current_job,job_index
 from jsonb_array_elements(saved->'cuts') with ordinality where value->>'id'=p_job_id;
 if current_job is null or not coalesce((current_job->'drawingIds') ? p_drawing_id,false) then
  raise exception 'Drawing is not attached to this job.';
 end if;
 if not coalesce((current_job->>'completed')::boolean,false) and not coalesce((current_job->>'inProcess')::boolean,false) then
  if p_job is null or p_report is null or current_job->>'version' is distinct from p_expected_version then
   raise exception 'This job changed. Refresh and download again.';
  end if;
  if p_job->>'id' is distinct from p_job_id or p_job->>'inProcess' is distinct from 'true'
    or p_job->>'completed' is distinct from 'false' or p_report->>'kind' is distinct from 'plan'
    or p_report#>>'{plan,before,0,version}' is distinct from p_expected_version
    or p_report#>'{plan,after,0}' is distinct from p_job then
   raise exception 'Invalid job download transition.';
  end if;
  if jsonb_array_length(coalesce(saved->'reports','[]'::jsonb))>=10000 then raise exception 'Report history is full.'; end if;
  saved=jsonb_set(saved,array['cuts',job_index::text],p_job);
  saved=jsonb_set(saved,'{reports}',jsonb_build_array(p_report)||coalesce(saved->'reports','[]'::jsonb));
  saved=jsonb_set(saved,'{revision}',to_jsonb((saved->>'revision')::bigint+1));
  update public.cnc_state set data=saved,revision=revision+1 where id='main';
 end if;
 perform public.cnc_track_drawing_download(p_job_id,p_drawing_id);
end;
$$;
revoke all on function public.cnc_download_and_start_job(text,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.cnc_download_and_start_job(text,text,text,jsonb,jsonb) to service_role;
-- Update one job and its undo report without transferring the full shop database.
create or replace function public.cnc_set_job_status(
  p_job_id text, p_expected_version text, p_status text, p_reopen boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  saved jsonb;
  previous_job jsonb;
  next_job jsonb;
  report jsonb;
  job_index integer;
  was_done boolean;
  was_in_process boolean;
  is_done boolean;
  is_in_process boolean;
  event_time text;
begin
  if p_status is null or p_status not in ('queued', 'in-process', 'done')
     or (p_reopen and p_status <> 'queued') then
    return jsonb_build_object('error', 'Choose Queued, In process or Done.');
  end if;

  select data into saved from public.cnc_state where id = 'main' for update;
  select value, (ordinality - 1)::integer into previous_job, job_index
  from jsonb_array_elements(saved->'cuts') with ordinality where value->>'id' = p_job_id;
  if previous_job is null or previous_job->>'version' is distinct from p_expected_version then
    return jsonb_build_object('error', 'This cut changed or was deleted. Refresh and select it again.');
  end if;

  was_done := coalesce((previous_job->>'completed')::boolean, false);
  was_in_process := coalesce((previous_job->>'inProcess')::boolean, false);
  if p_reopen and not was_done then
    return jsonb_build_object('error', 'This cut is already pending.');
  end if;
  is_done := p_status = 'done';
  is_in_process := p_status = 'in-process';
  next_job := previous_job;
  if was_done <> is_done or was_in_process <> is_in_process then
    if jsonb_array_length(coalesce(saved->'reports', '[]'::jsonb)) >= 10000 then
      return jsonb_build_object('error', 'Report history is full. No changes were saved.');
    end if;
    event_time := to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
    next_job := (previous_job - 'completedAt') || jsonb_build_object(
      'completed', is_done, 'inProcess', is_in_process, 'version', gen_random_uuid()::text
    );
    if is_done then next_job := next_job || jsonb_build_object('completedAt', event_time); end if;
    report := jsonb_build_object(
      'id', gen_random_uuid()::text, 'version', gen_random_uuid()::text,
      'kind', 'plan', 'undone', false, 'time', event_time,
      'label', 'Job status · ' || (previous_job->>'title'), 'reporter', '',
      'details', 'Status: ' || p_status || '. No stock changes.',
      'plan', jsonb_build_object('action', 'edit', 'before', jsonb_build_array(previous_job), 'after', jsonb_build_array(next_job))
    );
    saved := jsonb_set(saved, array['cuts', job_index::text], next_job);
    saved := jsonb_set(saved, '{reports}', jsonb_build_array(report) || coalesce(saved->'reports', '[]'::jsonb));
    saved := jsonb_set(saved, '{revision}', to_jsonb((saved->>'revision')::bigint + 1));
    update public.cnc_state set data = saved, revision = revision + 1 where id = 'main';
  end if;
  return jsonb_build_object('id', p_job_id, 'version', next_job->>'version',
    'completed', is_done, 'inProcess', is_in_process, 'completedAt', next_job->'completedAt');
end;
$$;
revoke all on function public.cnc_set_job_status(text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.cnc_set_job_status(text,text,text,boolean) to service_role;
-- The Edge Function validates changes before submitting a patch. The database
-- applies it only to the exact revision that the Edge Function read.
create or replace function public.cnc_apply_state_patch(
  p_expected_revision bigint, p_set jsonb, p_remove text[], p_splices jsonb
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  saved jsonb;
  updates jsonb := p_set;
  section text;
  patch jsonb;
  original jsonb;
  start_index integer;
  remove_count integer;
  replacement jsonb;
begin
  select data into saved from public.cnc_state
  where id = 'main' and revision = p_expected_revision for update;
  if not found then return false; end if;
  if jsonb_typeof(p_set) is distinct from 'object'
     or jsonb_typeof(p_splices) is distinct from 'object'
     or p_remove is null then
    raise exception 'Invalid workspace patch';
  end if;

  saved := coalesce(saved, '{}'::jsonb);
  for section, patch in select * from jsonb_each(p_splices) loop
    original := saved->section;
    start_index := (patch->>'start')::integer;
    remove_count := (patch->>'remove')::integer;
    if jsonb_typeof(original) is distinct from 'array'
       or jsonb_typeof(patch->'items') is distinct from 'array'
       or start_index is null or remove_count is null
       or start_index < 0 or remove_count < 0
       or start_index > jsonb_array_length(original)
       or remove_count > jsonb_array_length(original) - start_index then
      raise exception 'Invalid workspace array patch';
    end if;
    select coalesce(jsonb_agg(item order by position) filter (where position <= start_index), '[]'::jsonb)
        || (patch->'items')
        || coalesce(jsonb_agg(item order by position) filter (where position > start_index + remove_count), '[]'::jsonb)
    into replacement from jsonb_array_elements(original) with ordinality as rows(item, position);
    updates := updates || jsonb_build_object(section, replacement);
  end loop;

  update public.cnc_state
  set data = (case when cardinality(p_remove) > 0 then saved - p_remove else saved end) || updates,
      revision = revision + 1
  where id = 'main';
  return true;
end;
$$;

-- Preview and sizing reads return a single drawing attached to a current job.
create or replace function public.cnc_get_attached_drawing(p_drawing_id text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', file->'id', 'name', file->'name',
    'type', file->'type', 'size', file->'size', 'data', file->'data')
  from public.cnc_state as state
  cross join lateral jsonb_array_elements(state.data->'cutDrawings') as drawings(file)
  where state.id = 'main' and file->>'id' = p_drawing_id
    and exists (
      select 1 from jsonb_array_elements(state.data->'cuts') as cuts(job)
      where (job->'drawingIds') ? p_drawing_id
    )
  limit 1;
$$;

revoke all on function public.cnc_apply_state_patch(bigint,jsonb,text[],jsonb) from public, anon, authenticated;
revoke all on function public.cnc_get_attached_drawing(text) from public, anon, authenticated;
grant execute on function public.cnc_apply_state_patch(bigint,jsonb,text[],jsonb) to service_role;
grant execute on function public.cnc_get_attached_drawing(text) to service_role;
-- Service-only reads. Keep complete drawing bytes and undo history in the saved record.
create or replace function public.cnc_read_workspace(p_known_revision bigint)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case
    when state.revision = p_known_revision then
      jsonb_build_object('revision', state.revision, 'unchanged', true)
    when state.data is null
      or not (state.data ?& array['materials','mills','rawMaterials'])
      or exists (
        select from jsonb_array_elements(state.data->'settings') setting
        where lower(btrim(setting->>'units')) = 'mm'
      ) then jsonb_build_object('revision', state.revision, 'data', null)
    else jsonb_build_object('revision', state.revision, 'data', jsonb_build_object(
      'format', state.data->'format', 'schemaVersion', state.data->'schemaVersion',
      'revision', state.data->'revision', 'settings', state.data->'settings',
      'mills', state.data->'mills', 'materials', state.data->'materials',
      'rawMaterials', state.data->'rawMaterials',
      'notes', coalesce(state.data->'notes', '[]'::jsonb),
      'cuts', coalesce(state.data->'cuts', '[]'::jsonb),
      'cutDrawings', coalesce((
        select jsonb_agg(file - 'data' order by position)
        from jsonb_array_elements(state.data->'cutDrawings') with ordinality as drawings(file, position)
      ), '[]'::jsonb),
      'reports', coalesce((
        -- Material reports identify exhausted remnants. Creation reports recover legacy job dates.
        select jsonb_agg(case when report->>'kind' = 'material'
          then report #- '{source,cutoutsBefore}'
          else report #- '{plan,after,0,partImage}' end order by position)
        from jsonb_array_elements(state.data->'reports') with ordinality as reports(report, position)
        where report->>'kind' = 'material'
           or (report->>'kind' = 'plan' and report#>>'{plan,action}' = 'create')
      ), '[]'::jsonb)
    ))
  end
  from public.cnc_state state where state.id = 'main';
$$;

create or replace function public.cnc_get_job_drawing(p_job_id text, p_drawing_id text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('version', job->>'version', 'file', file)
  from public.cnc_state state
  cross join lateral jsonb_array_elements(state.data->'cuts') jobs(job)
  cross join lateral jsonb_array_elements(state.data->'cutDrawings') drawings(file)
  where state.id = 'main' and job->>'id' = p_job_id
    and job->'drawingIds' ? p_drawing_id and file->>'id' = p_drawing_id
  limit 1;
$$;

-- Confirm the same attachment is still valid and count exactly once after the file has been read.
create or replace function public.cnc_confirm_job_download(
  p_job_id text, p_drawing_id text, p_expected_version text, p_start boolean
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  saved jsonb;
  job jsonb;
  next_job jsonb;
  report jsonb;
  event_time text;
begin
  if p_start then
    select data into saved from public.cnc_state where id = 'main' for update;
  else
    select data into saved from public.cnc_state where id = 'main' for share;
  end if;
  select value into job from jsonb_array_elements(saved->'cuts') where value->>'id' = p_job_id;
  if job is null or not coalesce(job->'drawingIds' ? p_drawing_id, false)
     or not exists (select from jsonb_array_elements(saved->'cutDrawings') where value->>'id' = p_drawing_id) then
    raise exception 'Drawing is not attached to this job.';
  end if;

  if p_start and not coalesce((job->>'completed')::boolean, false)
             and not coalesce((job->>'inProcess')::boolean, false) then
    if job->>'version' is distinct from p_expected_version then
      raise exception 'This job changed. Refresh and download again.';
    end if;
    event_time := to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
    next_job := job || jsonb_build_object('inProcess', true, 'completed', false, 'version', gen_random_uuid()::text);
    report := jsonb_build_object(
      'id', gen_random_uuid()::text, 'version', gen_random_uuid()::text,
      'kind', 'plan', 'undone', false, 'time', event_time,
      'label', 'Started by drawing download · ' || (job->>'title'), 'reporter', '',
      'details', 'Successful drawing Download request. No stock changes.',
      'plan', jsonb_build_object('action', 'edit', 'before', jsonb_build_array(job), 'after', jsonb_build_array(next_job))
    );
    perform public.cnc_download_and_start_job(p_job_id, p_drawing_id, p_expected_version, next_job, report);
  else
    perform public.cnc_track_drawing_download(p_job_id, p_drawing_id);
  end if;
end;
$$;

revoke all on function public.cnc_read_workspace(bigint) from public, anon, authenticated;
revoke all on function public.cnc_get_job_drawing(text,text) from public, anon, authenticated;
revoke all on function public.cnc_confirm_job_download(text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.cnc_read_workspace(bigint) to service_role;
grant execute on function public.cnc_get_job_drawing(text,text) to service_role;
grant execute on function public.cnc_confirm_job_download(text,text,text,boolean) to service_role;
