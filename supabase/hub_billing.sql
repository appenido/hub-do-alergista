-- Aplicação manual, idempotente. Esquema existente hub_subscriptions mantém as políticas de leitura.
begin;
alter table public.hub_subscriptions add column if not exists provider_checkout_id text,
 add column if not exists provider_subscription_id text, add column if not exists checkout_url text,
 add column if not exists checkout_expires_at timestamptz, add column if not exists checkout_state text, add column if not exists billing_attempt uuid;
create unique index if not exists hub_subscription_checkout_uidx on public.hub_subscriptions(provider_checkout_id) where provider_checkout_id is not null;
create unique index if not exists hub_subscription_provider_uidx on public.hub_subscriptions(provider_subscription_id) where provider_subscription_id is not null;
revoke insert, update, delete on public.hub_subscriptions from anon, authenticated;
alter table public.hub_subscriptions enable row level security;
grant select, insert, update on public.hub_subscriptions to service_role;
create or replace function public.hub_billing_reserve(p_user uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.hub_subscriptions; a uuid;
begin
 insert into public.hub_subscriptions(user_id,plan_code,status,billing_provider) values(p_user,'mensal','gratuito','asaas') on conflict(user_id) do nothing;
 select * into r from public.hub_subscriptions where user_id=p_user for update;
 if r.current_period_ends_at>now() or (r.provider_subscription_id is not null and r.status<>'cancelado') then return jsonb_build_object('result','existing'); end if;
 if r.checkout_state='open' and r.checkout_expires_at>now() and r.checkout_url is not null then return jsonb_build_object('result','open','url',r.checkout_url); end if;
 if r.checkout_state in ('creating','open','settled') then return jsonb_build_object('result','pending'); end if;
 a:=gen_random_uuid();
 update public.hub_subscriptions set plan_code='mensal',status='gratuito',billing_provider='asaas',provider_checkout_id=null,provider_subscription_id=null,provider_customer_id=null,checkout_url=null,checkout_expires_at=null,current_period_ends_at=null,checkout_state='creating',billing_attempt=a,updated_at=now() where user_id=p_user;
 return jsonb_build_object('result','new','attempt',a);
end; $$;
revoke all on function public.hub_billing_reserve(uuid) from public,anon,authenticated;
grant execute on function public.hub_billing_reserve(uuid) to service_role;
create or replace function public.hub_billing_overview() returns jsonb language sql stable security invoker set search_path='' as $$
select case when exists(select 1 from public.hub_admin_roles where user_id=auth.uid()) then
(select jsonb_build_object('ativos',count(*) filter(where status='ativo' and current_period_ends_at>now()),'pendentes',count(*) filter(where checkout_state in ('creating','open','settled') and provider_subscription_id is null),'vencidos',count(*) filter(where status='vencido' or (status='ativo' and current_period_ends_at<=now())),'cancelados',count(*) filter(where status='cancelado'),'receita_mensal_estimada',29.90 * count(*) filter(where status='ativo' and current_period_ends_at>now())) from public.hub_subscriptions) else null end; $$;
revoke all on function public.hub_billing_overview() from public,anon;
grant execute on function public.hub_billing_overview() to authenticated;
commit;