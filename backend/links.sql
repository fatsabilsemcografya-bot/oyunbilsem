create table public.ob_used_links (slug text primary key);
alter table public.ob_used_links enable row level security;
revoke all on public.ob_used_links from anon,authenticated,public;
grant select,insert on public.ob_used_links to service_role;
alter table public.ob_games add column slug text unique;
create function public.ob_game_link() returns trigger
language plpgsql set search_path='' as $$
declare base text; n int:=1;
begin
 if new.state='published' and new.slug is null then
  base:=trim(both '-' from regexp_replace(lower(translate(normalize(new.title),'İIıŞşÇçĞğÜüÖöÂâÎîÛû','iiissccgguuooaaiiuu') collate "C"),'[^a-z0-9]+','-','g'));
  if base='' or base ~ '^(ornek-[0-3]|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$' then base:='oyun'||case when base='' then '' else '-'||base end; end if;
  loop
   new.slug:=base||case when n=1 then '' else '-'||n end;
   insert into public.ob_used_links(slug) values(new.slug) on conflict do nothing;
   exit when found;
   n:=n+1;
  end loop;
 end if;
 return new;
end $$;
create trigger ob_game_link before insert or update of state on public.ob_games for each row execute function public.ob_game_link();
update public.ob_games set state=state where state='published' and slug is null;
