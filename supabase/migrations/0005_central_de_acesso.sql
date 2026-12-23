-- =====================================================================
-- AULA 5: central de acesso, convites e suspensão de organizações
-- Rode este arquivo inteiro no SQL Editor do Supabase (depois da 0004).
-- Ele não apaga organizações, projetos nem documentos.
--
-- Três níveis, de fora para dentro:
--   Central      → dona da instalação: cria organizações, escolhe o primeiro
--                  administrador de cada uma, suspende e reativa o acesso
--   Organização  → o administrador convida pessoas e define papéis
--   Projeto      → cada um trabalha conforme as permissões do papel
--
-- A Central controla o ACESSO, não o CONTEÚDO: ela não vê projetos nem
-- documentos de uma organização, a menos que seja convidada para ela.
--
-- DEPOIS DE RODAR, inclua a primeira pessoa da Central. Troque o e-mail
-- pelo de uma conta que já existe e rode no SQL Editor:
--
--   insert into public.platform_admins (user_id)
--   select id from auth.users where lower(email) = lower('voce@exemplo.com');
--
-- Enquanto a Central estiver vazia, o cadastro continua aberto (senão, numa
-- instalação nova, ninguém conseguiria criar a primeira conta). A partir da
-- primeira pessoa, só cria conta quem foi convidado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. A CENTRAL
-- Só se entra nela pelo SQL Editor: não há política de escrita.
-- ---------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;

-- ---------------------------------------------------------------------
-- 2. PERFIL: o e-mail é o da conta, e a pessoa só muda o próprio nome
-- Os convites procuram as pessoas pelo e-mail do perfil. Se cada um pudesse
-- editar o seu, alguém poderia se passar por um colega.
-- O RLS escolhe as LINHAS; quem limita as COLUNAS é o grant.
-- ---------------------------------------------------------------------
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Desfaz qualquer e-mail de perfil que esteja diferente do da conta
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and u.email is not null and p.email is distinct from u.email;

-- ---------------------------------------------------------------------
-- 3. CONVITES
-- Guardam o e-mail de quem ainda não tem conta. Ao confirmar o cadastro, a
-- pessoa entra na organização e o convite some.
-- ---------------------------------------------------------------------
create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null
    check (email = lower(trim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  role public.org_role not null default 'membro',
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);

create index organization_invitations_email_idx on public.organization_invitations (email);

alter table public.organization_invitations enable row level security;
-- criar e alterar, só pelas funções abaixo
revoke all on public.organization_invitations from anon, authenticated;
grant select, delete on public.organization_invitations to authenticated;

create policy "admin vê os convites" on public.organization_invitations
  for select to authenticated
  using (public.is_org_admin(organization_id));

create policy "admin cancela convites" on public.organization_invitations
  for delete to authenticated
  using (public.is_org_admin(organization_id));

-- ---------------------------------------------------------------------
-- 4. SUSPENSÃO
-- Nada é apagado: as funções de permissão passam a responder "não" enquanto
-- a organização está suspensa, e todo o RLS (inclusive o do Storage) depende
-- delas. Ao reativar, tudo volta como estava.
-- ---------------------------------------------------------------------
alter table public.organizations add column suspended_at timestamptz;

-- O admin edita o nome e a marca, mas não pode reativar a própria organização.
revoke insert, update on public.organizations from anon, authenticated;
grant update (name, brand_name, brand_color, brand_logo_path, brand_logo_type)
  on public.organizations to authenticated;

create or replace function public.org_role_of(p_org uuid)
returns public.org_role
language sql stable
security definer set search_path = ''
as $$
  select m.role
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.organization_id = p_org and m.user_id = auth.uid() and o.suspended_at is null
$$;

create or replace function public.is_project_member(p_project uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.projects p on p.id = pm.project_id
    join public.organizations o on o.id = p.organization_id
    where pm.project_id = p_project and pm.user_id = auth.uid() and o.suspended_at is null
  )
$$;

create or replace function public.has_permission(p_project uuid, p_permission text)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.roles r on r.id = pm.role_id
    join public.organizations o on o.id = r.organization_id
    where pm.project_id = p_project
      and pm.user_id = auth.uid()
      and o.suspended_at is null
      and (
        r.system_key = 'administrador'
        or exists (
          select 1 from public.role_permissions rp
          where rp.role_id = r.id and rp.permission = p_permission
        )
      )
  )
$$;

-- Pertenço a esta organização, mesmo suspensa? Só para a pessoa ver, na lista,
-- que o acesso está suspenso. NÃO use para liberar conteúdo.
create or replace function public.belongs_to_org(p_org uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org and user_id = auth.uid()
  )
$$;

-- Ter criado a organização deixa de dar acesso a ela (quem cria é a Central).
drop policy "membros veem a organização" on public.organizations;
create policy "membros veem a organização" on public.organizations
  for select to authenticated
  using (public.belongs_to_org(id));

drop policy "membros veem os colegas" on public.organization_members;
create policy "membros veem os colegas" on public.organization_members
  for select to authenticated
  using (public.is_org_member(organization_id) or user_id = (select auth.uid()));

-- "created_by" continua aqui porque o insert do projeto devolve a linha criada,
-- mas agora só vale para quem está numa organização ativa.
drop policy "membros veem o projeto" on public.projects;
create policy "membros veem o projeto" on public.projects
  for select to authenticated
  using (
    public.is_project_member(id)
    or (created_by = (select auth.uid()) and public.is_org_member(organization_id))
  );

-- ---------------------------------------------------------------------
-- 5. CRIAR ORGANIZAÇÃO: só pela Central
-- ---------------------------------------------------------------------
drop policy "usuário logado cria organização" on public.organizations;

-- Continua criando os 3 papéis padrão, mas quem cria não vira mais admin.
create or replace function public.setup_new_organization()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_editor uuid;
  v_leitor uuid;
begin
  insert into public.roles (organization_id, name, description, system_key)
  values (new.id, 'Administrador', 'Acesso total ao projeto. Sempre tem todas as permissões.', 'administrador');

  insert into public.roles (organization_id, name, description, system_key)
  values (new.id, 'Editor', 'Produz e envia documentos e trata apontamentos.', 'editor')
  returning id into v_editor;

  insert into public.roles (organization_id, name, description, system_key)
  values (new.id, 'Leitor', 'Consulta documentos e registra apontamentos.', 'leitor')
  returning id into v_leitor;

  insert into public.role_permissions (role_id, permission) values
    (v_editor, 'documento.enviar'),
    (v_editor, 'documento.compartilhar'),
    (v_editor, 'apontamento.criar'),
    (v_editor, 'apontamento.atribuir'),
    (v_editor, 'apontamento.encerrar'),
    (v_leitor, 'apontamento.criar');

  return new;
end;
$$;

-- Peça interna: quem já tem conta entra na hora; quem não tem fica convidado.
-- Não confere permissão, por isso ninguém pode chamá-la de fora (ver o fim).
create or replace function public.add_or_invite(p_org uuid, p_email text, p_role public.org_role)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
begin
  select id into v_user from public.profiles where lower(email) = v_email;

  if v_user is not null then
    insert into public.organization_members (organization_id, user_id, role)
    values (p_org, v_user, p_role)
    on conflict (organization_id, user_id) do update set role = excluded.role;
    return 'membro';
  end if;

  insert into public.organization_invitations (organization_id, email, role)
  values (p_org, v_email, p_role)
  on conflict (organization_id, email) do update set role = excluded.role;
  return 'convite';
end;
$$;

create or replace function public.create_organization(p_name text, p_admin_email text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_platform_admin() then
    raise exception 'Apenas a Central pode criar organizações';
  end if;

  insert into public.organizations (name, created_by)
  values (trim(p_name), auth.uid())
  returning id into v_id;

  perform public.add_or_invite(v_id, p_admin_email, 'admin');
  return v_id;
end;
$$;

-- Corrige o convite do primeiro administrador (e-mail errado, por exemplo).
-- Depois que a organização tem um administrador, só ele decide quem entra:
-- assim a Central não consegue se colocar dentro de uma organização em uso.
create or replace function public.set_first_org_admin(p_org uuid, p_email text)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Apenas a Central pode definir o primeiro administrador';
  end if;

  -- trava a organização: o convite antigo não pode ser aceito no meio da troca
  perform 1 from public.organizations where id = p_org for update;
  if not found then
    raise exception 'Organização não encontrada';
  end if;
  if exists (select 1 from public.organization_members where organization_id = p_org and role = 'admin') then
    raise exception 'Esta organização já tem administrador. Só ele pode convidar outras pessoas';
  end if;

  delete from public.organization_invitations where organization_id = p_org and role = 'admin';
  perform public.add_or_invite(p_org, p_email, 'admin');
end;
$$;

create or replace function public.set_organization_suspended(p_org uuid, p_suspended boolean)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Apenas a Central pode suspender ou reativar organizações';
  end if;

  update public.organizations
  set suspended_at = case when p_suspended then coalesce(suspended_at, now()) end
  where id = p_org;
  if not found then
    raise exception 'Organização não encontrada';
  end if;
end;
$$;

-- O que a Central enxerga: nome, situação, quantas pessoas e quem administra.
create or replace function public.list_platform_organizations()
returns table (
  id uuid,
  name text,
  created_at timestamptz,
  suspended_at timestamptz,
  member_count int,
  admin_emails text[],
  invited_admin_emails text[]
)
language plpgsql stable
security definer set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Apenas a Central pode ver esta lista';
  end if;

  return query
  select o.id, o.name, o.created_at, o.suspended_at,
    (select count(*)::int from public.organization_members m where m.organization_id = o.id),
    array(
      select p.email from public.organization_members m
      join public.profiles p on p.id = m.user_id
      where m.organization_id = o.id and m.role = 'admin' order by p.email
    ),
    array(
      select i.email from public.organization_invitations i
      where i.organization_id = o.id and i.role = 'admin' order by i.email
    )
  from public.organizations o
  order by lower(o.name);
end;
$$;

-- ---------------------------------------------------------------------
-- 6. O ADMIN CONVIDA: a função da Aula 2 agora aceita quem não tem conta
-- (drop + create porque ela passa a devolver 'membro' ou 'convite')
-- ---------------------------------------------------------------------
drop function public.add_org_member_by_email(uuid, text, public.org_role);

create function public.add_org_member_by_email(p_org uuid, p_email text, p_role public.org_role)
returns text
language plpgsql
security definer set search_path = ''
as $$
begin
  if not public.is_org_admin(p_org) then
    raise exception 'Apenas administradores podem gerenciar membros da organização';
  end if;
  return public.add_or_invite(p_org, p_email, p_role);
end;
$$;

-- ---------------------------------------------------------------------
-- 7. CADASTRO: só com convite
-- ---------------------------------------------------------------------

-- O Supabase mostra só "Database error saving new user" para quem se cadastra;
-- a tela traduz (lib/erros-conta.ts).
create or replace function public.require_invitation()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.platform_admins)
     and not exists (
       select 1
       from public.organization_invitations i
       join public.organizations o on o.id = i.organization_id
       where i.email = lower(new.email) and o.suspended_at is null
     )
  then
    raise exception 'Este e-mail não tem convite';
  end if;
  return new;
end;
$$;

create trigger require_invitation
  before insert on auth.users
  for each row execute function public.require_invitation();

create or replace function public.accept_invitations(p_user uuid, p_email text)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  with aceitos as (
    delete from public.organization_invitations where email = lower(p_email)
    returning organization_id, role
  )
  insert into public.organization_members (organization_id, user_id, role)
  select organization_id, p_user, role from aceitos
  on conflict do nothing;
end;
$$;

-- O convite só vale com o e-mail CONFIRMADO: senão, bastaria digitar o e-mail
-- de outra pessoa no cadastro para entrar no lugar dela.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name');
  if new.email_confirmed_at is not null then
    perform public.accept_invitations(new.id, new.email);
  end if;
  return new;
end;
$$;

-- Confirmou o e-mail, ou trocou o da conta: o perfil acompanha.
create or replace function public.handle_user_email()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  if new.email_confirmed_at is not null then
    perform public.accept_invitations(new.id, new.email);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email
  after update of email, email_confirmed_at on auth.users
  for each row
  when (old.email is distinct from new.email
        or old.email_confirmed_at is distinct from new.email_confirmed_at)
  execute function public.handle_user_email();

-- ---------------------------------------------------------------------
-- 8. QUEM PODE CHAMAR CADA FUNÇÃO
-- O Supabase libera toda função nova para todos: aqui fechamos.
-- ---------------------------------------------------------------------
revoke execute on function public.add_or_invite(uuid, text, public.org_role) from anon, authenticated, public;
revoke execute on function public.accept_invitations(uuid, text) from anon, authenticated, public;

revoke execute on function public.is_platform_admin() from anon, public;
revoke execute on function public.create_organization(text, text) from anon, public;
revoke execute on function public.set_first_org_admin(uuid, text) from anon, public;
revoke execute on function public.set_organization_suspended(uuid, boolean) from anon, public;
revoke execute on function public.list_platform_organizations() from anon, public;
revoke execute on function public.add_org_member_by_email(uuid, text, public.org_role) from anon, public;

grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.create_organization(text, text) to authenticated;
grant execute on function public.set_first_org_admin(uuid, text) to authenticated;
grant execute on function public.set_organization_suspended(uuid, boolean) to authenticated;
grant execute on function public.list_platform_organizations() to authenticated;
grant execute on function public.add_org_member_by_email(uuid, text, public.org_role) to authenticated;
