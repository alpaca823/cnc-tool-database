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
