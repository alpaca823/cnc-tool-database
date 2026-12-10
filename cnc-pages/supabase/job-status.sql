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
