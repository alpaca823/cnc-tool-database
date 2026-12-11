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
