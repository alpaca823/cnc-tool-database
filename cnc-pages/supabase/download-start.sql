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
