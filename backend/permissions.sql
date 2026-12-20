create table public.ob_invitations (
 digest text primary key,
 email text not null unique, label text not null,
 role text not null check(role in ('teacher','admin')),
 created_by uuid not null references public.ob_members(id),
 expires_at timestamptz not null default now()+interval '24 hours'
);
alter table public.ob_invitations enable row level security;
revoke all on public.ob_invitations from public,anon,authenticated;
grant select,insert,delete on public.ob_invitations to service_role;
alter table public.ob_members add column terms_version text,add column accepted_at timestamptz;
alter table public.ob_games add column permit_code text,add column reviewed_by uuid references public.ob_members(id),add column reviewed_at timestamptz,add column valid_until date;
alter table public.ob_games add constraint ob_publication_proof check(state<>'published' or (permit_code is not null and reviewed_by is not null and reviewed_at is not null and valid_until is not null));
update public.ob_site set intro='Öğrenci oyunlarını keşfet. Kendi fikrini tasarla, kodla ve cihazında dene.' where id=1 and intro like 'Fatsa BİLSEM%';
create extension if not exists pg_cron;
select cron.schedule('ob_expiry','7 * * * *',$job$
delete from public.ob_invitations where expires_at<=now();
update public.ob_games set state='revision',feedback='Yayın izni sona erdi. Yeni izin ve inceleme gerekli.', modified=now()
where state='published' and valid_until < (now() at time zone 'Europe/Istanbul')::date;
$job$);
