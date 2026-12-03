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
