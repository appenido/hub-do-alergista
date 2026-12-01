-- Apply ONLY to a dedicated Hub project after reviewing Auth settings.
begin;
create table public.hub_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check (char_length(trim(full_name)) between 2 and 120),
 profession text not null check (profession in ('medico','residente','estudante')),
 specialty text check (char_length(specialty)<=100),
 crm text check (crm ~ '^[0-9]{1,10}$'),
 uf text check (uf in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
 rqe text check (rqe ~ '^[0-9]{1,12}$'),
 terms_version text not null check (char_length(terms_version) between 1 and 40),
 accepted_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 check (profession='estudante' or (crm is not null and uf is not null and nullif(trim(specialty),'') is not null))
);
alter table public.hub_profiles enable row level security;
revoke all on public.hub_profiles from public,anon,authenticated;
grant select,insert on public.hub_profiles to authenticated;
grant update(full_name,profession,specialty,crm,uf,rqe) on public.hub_profiles to authenticated;
create policy profile_read on public.hub_profiles for select to authenticated using ((select auth.uid())=user_id);
create policy profile_insert on public.hub_profiles for insert to authenticated with check ((select auth.uid())=user_id);
create policy profile_update on public.hub_profiles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create table public.hub_favorites (
 user_id uuid not null references auth.users(id) on delete cascade,
 item_key text not null check (char_length(item_key) between 1 and 200),
 created_at timestamptz not null default now(),
 primary key(user_id,item_key)
);
alter table public.hub_favorites enable row level security;
revoke all on public.hub_favorites from public,anon,authenticated;
grant select,insert,delete on public.hub_favorites to authenticated;
create policy favorites_read on public.hub_favorites for select to authenticated using ((select auth.uid())=user_id);
create policy favorites_add on public.hub_favorites for insert to authenticated with check ((select auth.uid())=user_id);
create policy favorites_remove on public.hub_favorites for delete to authenticated using ((select auth.uid())=user_id);
-- No admin permissions are derived from profession or user-editable metadata.
-- No patient tables or shared-system tables are accessed here.
commit;
