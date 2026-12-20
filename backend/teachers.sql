create table public.ob_requests (
 id uuid primary key default gen_random_uuid(),
 email text not null unique,
 label text not null,
 created_at timestamptz not null default now(),
 notified boolean not null default false,
 attempts smallint not null default 0,
 retry_at timestamptz not null default now()
);
alter table public.ob_requests enable row level security;
revoke all on public.ob_requests from public,anon,authenticated;
grant select,insert,update,delete on public.ob_requests to service_role;
create index ob_request_age on public.ob_requests(created_at);
create function public.ob_request_teacher(p_email text, p_label text) returns uuid language plpgsql set search_path='' as $$
declare result uuid;
begin
 perform pg_advisory_xact_lock(30627804);
 if exists(select 1 from public.ob_members where email=p_email) or exists(select 1 from public.ob_invitations where email=p_email and expires_at>now()) or exists(select 1 from public.ob_requests where email=p_email) then return null; end if;
 if (select count(*) from public.ob_requests where created_at > now()-interval '1 hour')>=20 or (select count(*) from public.ob_requests)>=200 then raise exception 'request limit'; end if;
 insert into public.ob_requests(email,label) values(p_email,p_label) returning id into result;
 return result;
end; $$;
revoke execute on function public.ob_request_teacher(text,text) from public,anon,authenticated;
grant execute on function public.ob_request_teacher(text,text) to service_role;
select cron.schedule('ob_request_cleanup','16 * * * *',$job$delete from public.ob_requests where created_at<now()-interval '30 days';$job$);
