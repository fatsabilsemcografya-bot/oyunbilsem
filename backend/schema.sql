create table public.ob_members(
 id uuid primary key references auth.users(id) on delete cascade,
 label text not null check(length(label) between 2 and 48),
 email text unique not null,
 role text not null check(role in ('admin','teacher','student')),
 active boolean not null default true
);
create table public.ob_games(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references public.ob_members(id),
 title text not null check(length(title) between 2 and 50),
 team text not null check(length(team) between 2 and 50),
 category smallint not null check(category between 1 and 10),
 cover text not null check(length(cover)<220000),
 body text not null check(octet_length(body) between 10 and 2097152),
 state text not null default 'pending' check(state in ('pending','published','revision')),
 feedback text not null default '' check(length(feedback)<=600),
 modified timestamptz not null default now()
);
create index ob_owner on public.ob_games(owner,modified desc);
create index ob_status on public.ob_games(state,modified desc);
create table public.ob_site(
 id int primary key check(id=1),
 headline text not null check(length(headline) between 2 and 32),
 accent text not null check(length(accent) between 2 and 32),
 intro text not null check(length(intro) between 2 and 150),
 notice text not null default '' check(length(notice)<=180),
 banner text not null check(banner in ('evren','sergi')),
 demos boolean not null default true
);
insert into public.ob_site values(1,'Bilimden sanata,','oyunla keşfet!','Fatsa BİLSEM öğrencilerinin oyunlarını keşfet. Kendi fikrini tasarla, kodla ve paylaş.','','evren',true);
alter table public.ob_members enable row level security;
alter table public.ob_games enable row level security;
alter table public.ob_site enable row level security;
revoke all on public.ob_members, public.ob_games, public.ob_site from public,anon,authenticated;
grant select,insert,update,delete on public.ob_members, public.ob_games, public.ob_site to service_role;
