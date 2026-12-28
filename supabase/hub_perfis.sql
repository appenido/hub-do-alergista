create table public.hub_perfis (
  usuario uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (length(nome) <= 150 and trim(nome) ~ '^[^[:space:]]+[[:space:]]+[^[:space:]]+'),
  telefone text not null check (telefone ~ '^[1-9][0-9]{9,10}$'),
  estudante boolean not null,
  area text not null check (length(trim(area)) between 2 and 90),
  outra_area text check (length(trim(outra_area)) between 2 and 90),
  crm text check (crm ~ '^[0-9]{1,9}$' and crm ~ '[1-9]'),
  uf_crm text,
  especialista boolean,
  especialidade text check (length(trim(especialidade)) between 2 and 100),
  possui_rqe boolean,
  rqe text check (rqe ~ '^[0-9]{1,9}$' and rqe ~ '[1-9]'),
  cep text not null check (cep ~ '^[0-9]{8}$' and cep <> '00000000'),
  logradouro text not null check (length(trim(logradouro)) between 2 and 150),
  numero text not null check (length(trim(numero)) between 1 and 16),
  complemento text check (length(complemento)<=90),
  bairro text not null check (length(trim(bairro)) between 1 and 90),
  cidade text not null check (length(trim(cidade)) between 2 and 90),
  uf text not null,
  check (uf = any(string_to_array('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO',' '))),
  check (uf_crm = any(string_to_array('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO',' '))),
  check (area = any(string_to_array('Medicina|Enfermagem|Farmácia|Fisioterapia|Nutrição|Odontologia|Biomedicina|Psicologia|Fonoaudiologia|Terapia ocupacional|Educação física|Outra','|'))),
  check ((area='Outra') = (outra_area is not null)),
  check (estudante = (especialista is null)),
  check ((especialista is true) = (especialidade is not null)),
  check (case when area='Medicina' and not estudante then
    crm is not null and uf_crm is not null and possui_rqe is not null
    and possui_rqe = (rqe is not null) and (not possui_rqe or especialista is true)
    else crm is null and uf_crm is null and possui_rqe is null and rqe is null end)
);
alter table public.hub_perfis enable row level security;
revoke all on public.hub_perfis from public, anon, authenticated;
grant select, insert, update on public.hub_perfis to authenticated;
create policy perfil_proprio on public.hub_perfis for all to authenticated
 using (usuario=(select auth.uid()) and (select auth.jwt()->>'email') <> '' and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
 with check (usuario=(select auth.uid()) and (select auth.jwt()->>'email') <> '' and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
