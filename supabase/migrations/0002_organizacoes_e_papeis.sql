-- =====================================================================
-- AULA 2: organizações, papéis configuráveis e catálogo de permissões
-- Rode este arquivo inteiro no SQL Editor do Supabase (depois da 0001).
--
-- O que muda:
--   * Nova camada ORGANIZAÇÃO acima dos projetos (dona dos papéis).
--   * O papel fixo (enum admin/editor/leitor) vira PAPÉIS CONFIGURÁVEIS:
--     cada organização cria os seus combinando permissões de um CATÁLOGO
--     fixo, definido por nós.
--   * As policies passam a perguntar "tem a permissão X?" em vez de
--     "é admin?". As regras viram dados: mudar um papel na tela muda o
--     que o banco permite, sem deploy.
--   * Os dados da aula 1 são migrados (nada se perde).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. REMOVER AS REGRAS DA AULA 1 (serão recriadas no novo modelo)
-- ---------------------------------------------------------------------
drop policy if exists "ver perfis" on public.profiles;
drop policy if exists "membros veem o projeto" on public.projects;
drop policy if exists "usuário logado cria projeto" on public.projects;
drop policy if exists "admin edita o projeto" on public.projects;
drop policy if exists "admin exclui o projeto" on public.projects;
drop policy if exists "membros veem a equipe" on public.project_members;
drop policy if exists "admin adiciona membros" on public.project_members;
drop policy if exists "admin altera papéis" on public.project_members;
drop policy if exists "admin remove ou o próprio membro sai" on public.project_members;

drop trigger if exists keep_one_admin on public.project_members;
drop function if exists public.keep_one_admin();
drop function if exists public.add_member_by_email(uuid, text, public.project_role);
drop function if exists public.is_admin(uuid);
drop function if exists public.can_edit(uuid);
drop function if exists public.is_member(uuid);
drop function if exists public.project_role_of(uuid);

-- ---------------------------------------------------------------------
-- 1. ORGANIZAÇÕES
--   admin     -> gerencia membros, papéis e projetos da organização
--   membro    -> pode criar projetos
--   convidado -> só participa dos projetos para os quais foi chamado
--                (ex.: projetistas de empresas parceiras)
-- ---------------------------------------------------------------------
create type public.org_role as enum ('admin', 'membro', 'convidado');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.org_role not null default 'membro',
  added_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

-- ---------------------------------------------------------------------
-- 2. CATÁLOGO DE PERMISSÕES (fixo: só muda por migration)
-- Deve ficar igual a dominio/permissao/catalogo.ts.
-- ---------------------------------------------------------------------
create table public.permissions (
  key text primary key,
  grupo text not null,
  description text not null,
  sort_order int not null
);

insert into public.permissions (key, grupo, description, sort_order) values
  ('projeto.configurar',               'Projeto',      'Editar dados e configurações do projeto',              10),
  ('membros.gerenciar',                'Projeto',      'Adicionar e remover membros e alterar seus papéis',     20),
  ('documento.enviar',                 'Documentos',   'Enviar documentos e novas revisões',                   30),
  ('documento.compartilhar',           'Documentos',   'Mover documentos de Em progresso para Compartilhado',  40),
  ('documento.publicar',               'Documentos',   'Aprovar e publicar documentos',                        50),
  ('documento.ver_wip_outras_equipes', 'Documentos',   'Ver documentos em progresso de outras equipes',        60),
  ('apontamento.criar',                'Apontamentos', 'Criar apontamentos e comentar',                        70),
  ('apontamento.atribuir',             'Apontamentos', 'Atribuir apontamentos e definir prazos',               80),
  ('apontamento.encerrar',             'Apontamentos', 'Encerrar apontamentos',                                90);

-- ---------------------------------------------------------------------
-- 3. PAPÉIS (configuráveis por organização)
-- system_key marca os 3 papéis padrão criados com a organização.
-- O "administrador" tem TODAS as permissões implicitamente (inclusive as
-- que forem criadas no futuro) e não pode ser alterado nem excluído.
-- ---------------------------------------------------------------------
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 60),
  description text,
  system_key text check (system_key in ('administrador', 'editor', 'leitor')),
  created_at timestamptz not null default now(),
  unique (organization_id, name),
  unique (organization_id, system_key)
);

create table public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission text not null references public.permissions (key) on delete cascade,
  primary key (role_id, permission)
);

-- Toda organização nova: o criador vira admin e ganha os 3 papéis padrão
create or replace function public.setup_new_organization()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_editor uuid;
  v_leitor uuid;
begin
  insert into public.organization_members (organization_id, user_id, role)
  values (new.id, new.created_by, 'admin');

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

create trigger on_organization_created
  after insert on public.organizations
  for each row execute function public.setup_new_organization();

-- ---------------------------------------------------------------------
-- 4. MIGRAR OS DADOS DA AULA 1
-- Cada pessoa que criou projetos ganha uma organização "Minha organização"
-- com os seus projetos; o papel antigo (enum) vira o papel padrão equivalente.
-- ---------------------------------------------------------------------
alter table public.projects
  add column organization_id uuid references public.organizations (id) on delete cascade;

insert into public.organizations (name, created_by)
select 'Minha organização', created_by
from (select distinct created_by from public.projects) criadores;

update public.projects p
set organization_id = o.id
from public.organizations o
where o.created_by = p.created_by;

alter table public.projects alter column organization_id set not null;

-- Quem já participava de projetos passa a ser membro da organização
insert into public.organization_members (organization_id, user_id, role)
select distinct p.organization_id, pm.user_id, 'membro'::public.org_role
from public.project_members pm
join public.projects p on p.id = pm.project_id
on conflict do nothing;

-- Papel fixo (enum) -> papel configurável (FK para roles, criada logo abaixo)
alter table public.project_members add column role_id uuid;

update public.project_members pm
set role_id = r.id
from public.projects p, public.roles r
where p.id = pm.project_id
  and r.organization_id = p.organization_id
  and r.system_key = case pm.role
    when 'admin' then 'administrador'
    when 'editor' then 'editor'
    else 'leitor'
  end;

alter table public.project_members alter column role_id set not null;
alter table public.project_members drop column role;
drop type public.project_role;

-- "deferrable initially deferred": a checagem da FK acontece no fim da
-- transação. Sem isso, excluir uma organização falha, porque a cascata
-- apaga os papéis antes dos vínculos que apontam para eles. Excluir um
-- papel em uso continua bloqueado (o erro só aparece no commit).
-- A FK é criada só agora, depois de migrar os dados, porque o Postgres
-- não permite ALTER TABLE com checagens adiadas pendentes.
alter table public.project_members
  add constraint project_members_role_id_fkey
  foreign key (role_id) references public.roles (id)
  deferrable initially deferred;

-- O código do projeto agora aceita hífens (ex.: WCC-47-ALT) e é único
-- dentro da organização (e não mais no sistema inteiro).
alter table public.projects drop constraint projects_code_check;
alter table public.projects add constraint projects_code_check
  check (code ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' and char_length(code) between 2 and 20);
alter table public.projects drop constraint projects_code_key;
alter table public.projects add constraint projects_org_code_key unique (organization_id, code);

-- ---------------------------------------------------------------------
-- 5. FUNÇÕES DE PERMISSÃO (security definer: rodam sem RLS)
-- ---------------------------------------------------------------------
create or replace function public.org_role_of(p_org uuid)
returns public.org_role
language sql stable
security definer set search_path = ''
as $$
  select role from public.organization_members
  where organization_id = p_org and user_id = auth.uid()
$$;

create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable set search_path = ''
as $$ select public.org_role_of(p_org) is not null $$;

create or replace function public.is_org_admin(p_org uuid)
returns boolean language sql stable set search_path = ''
as $$ select coalesce(public.org_role_of(p_org) = 'admin', false) $$;

create or replace function public.is_project_member(p_project uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.project_members
    where project_id = p_project and user_id = auth.uid()
  )
$$;

-- A função central: "o usuário atual tem a permissão X neste projeto?"
create or replace function public.has_permission(p_project uuid, p_permission text)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.roles r on r.id = pm.role_id
    where pm.project_id = p_project
      and pm.user_id = auth.uid()
      and (
        r.system_key = 'administrador'
        or exists (
          select 1 from public.role_permissions rp
          where rp.role_id = r.id and rp.permission = p_permission
        )
      )
  )
$$;

-- ---------------------------------------------------------------------
-- 6. TRIGGERS DE CONSISTÊNCIA (as invariantes que o banco garante)
-- ---------------------------------------------------------------------

-- Quem cria o projeto vira Administrador dele
create or replace function public.add_creator_as_admin()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.project_members (project_id, user_id, role_id)
  select new.id, new.created_by, r.id
  from public.roles r
  where r.organization_id = new.organization_id and r.system_key = 'administrador';
  return new;
end;
$$;

-- O papel precisa ser da mesma organização do projeto, e quem entra num
-- projeto sem ser da organização vira "convidado" automaticamente.
create or replace function public.check_project_member()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.projects where id = new.project_id;

  if not exists (
    select 1 from public.roles where id = new.role_id and organization_id = v_org
  ) then
    raise exception 'O papel escolhido não pertence à organização do projeto';
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org, new.user_id, 'convidado')
  on conflict do nothing;

  return new;
end;
$$;

create trigger check_project_member
  before insert or update of role_id on public.project_members
  for each row execute function public.check_project_member();

-- Todo projeto mantém pelo menos um Administrador
create or replace function public.keep_one_project_admin()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.projects where id = old.project_id) then
    return coalesce(new, old); -- projeto sendo excluído
  end if;

  if exists (select 1 from public.roles where id = old.role_id and system_key = 'administrador')
     and (
       tg_op = 'DELETE'
       or not exists (select 1 from public.roles where id = new.role_id and system_key = 'administrador')
     )
  then
    if not exists (
      select 1
      from public.project_members pm
      join public.roles r on r.id = pm.role_id
      where pm.project_id = old.project_id
        and r.system_key = 'administrador'
        and pm.user_id <> old.user_id
    ) then
      raise exception 'O projeto precisa ter pelo menos um Administrador';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger keep_one_project_admin
  before update or delete on public.project_members
  for each row execute function public.keep_one_project_admin();

-- Toda organização mantém pelo menos um admin
create or replace function public.keep_one_org_admin()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.organizations where id = old.organization_id) then
    return coalesce(new, old); -- organização sendo excluída
  end if;

  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    if not exists (
      select 1 from public.organization_members
      where organization_id = old.organization_id
        and role = 'admin'
        and user_id <> old.user_id
    ) then
      raise exception 'A organização precisa ter pelo menos um administrador';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger keep_one_org_admin
  before update or delete on public.organization_members
  for each row execute function public.keep_one_org_admin();

-- Quem sai da organização sai também de todos os projetos dela
create or replace function public.remove_from_org_projects()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  delete from public.project_members pm
  using public.projects p
  where p.id = pm.project_id
    and p.organization_id = old.organization_id
    and pm.user_id = old.user_id;
  return old;
end;
$$;

create trigger remove_from_org_projects
  after delete on public.organization_members
  for each row execute function public.remove_from_org_projects();

-- Os 3 papéis padrão não podem ser excluídos nem perder a marcação
create or replace function public.protect_system_roles()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.organizations where id = old.organization_id) then
    return coalesce(new, old); -- organização sendo excluída
  end if;

  if old.system_key is not null then
    if tg_op = 'DELETE' then
      raise exception 'Os papéis padrão (Administrador, Editor e Leitor) não podem ser excluídos';
    end if;
    if new.system_key is distinct from old.system_key then
      raise exception 'Não é possível alterar o tipo de um papel padrão';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger protect_system_roles
  before update or delete on public.roles
  for each row execute function public.protect_system_roles();

-- ---------------------------------------------------------------------
-- 7. RLS
-- ---------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.permissions enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;

-- PERFIS: vejo o meu e o de quem está em alguma organização comigo
create policy "ver perfis" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.organization_members m
      where m.user_id = profiles.id and public.is_org_member(m.organization_id)
    )
  );

-- ORGANIZAÇÕES
create policy "membros veem a organização" on public.organizations
  for select to authenticated
  using (public.is_org_member(id) or created_by = (select auth.uid()));

create policy "usuário logado cria organização" on public.organizations
  for insert to authenticated
  with check (created_by = (select auth.uid()));

create policy "admin edita a organização" on public.organizations
  for update to authenticated
  using (public.is_org_admin(id))
  with check (public.is_org_admin(id));

create policy "admin exclui a organização" on public.organizations
  for delete to authenticated
  using (public.is_org_admin(id));

-- MEMBROS DA ORGANIZAÇÃO
create policy "membros veem os colegas" on public.organization_members
  for select to authenticated
  using (public.is_org_member(organization_id));

create policy "admin adiciona membros à organização" on public.organization_members
  for insert to authenticated
  with check (public.is_org_admin(organization_id));

create policy "admin altera papel na organização" on public.organization_members
  for update to authenticated
  using (public.is_org_admin(organization_id))
  with check (public.is_org_admin(organization_id));

create policy "admin remove ou o próprio membro sai da organização" on public.organization_members
  for delete to authenticated
  using (public.is_org_admin(organization_id) or user_id = (select auth.uid()));

-- CATÁLOGO: todos leem, ninguém altera (só migrations)
create policy "todos leem o catálogo" on public.permissions
  for select to authenticated
  using (true);

-- PAPÉIS
create policy "membros veem os papéis" on public.roles
  for select to authenticated
  using (public.is_org_member(organization_id));

create policy "admin cria papéis" on public.roles
  for insert to authenticated
  with check (public.is_org_admin(organization_id) and system_key is null);

create policy "admin edita papéis" on public.roles
  for update to authenticated
  using (public.is_org_admin(organization_id))
  with check (public.is_org_admin(organization_id));

create policy "admin exclui papéis" on public.roles
  for delete to authenticated
  using (public.is_org_admin(organization_id));

-- PERMISSÕES DOS PAPÉIS (as do Administrador são implícitas: não se mexe)
create policy "membros veem as permissões dos papéis" on public.role_permissions
  for select to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = role_id and public.is_org_member(r.organization_id)
    )
  );

create policy "admin concede permissões" on public.role_permissions
  for insert to authenticated
  with check (
    exists (
      select 1 from public.roles r
      where r.id = role_id
        and r.system_key is distinct from 'administrador'
        and public.is_org_admin(r.organization_id)
    )
  );

create policy "admin revoga permissões" on public.role_permissions
  for delete to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = role_id
        and r.system_key is distinct from 'administrador'
        and public.is_org_admin(r.organization_id)
    )
  );

-- PROJETOS
create policy "membros veem o projeto" on public.projects
  for select to authenticated
  using (public.is_project_member(id) or created_by = (select auth.uid()));

create policy "admin ou membro da organização cria projeto" on public.projects
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and coalesce(public.org_role_of(organization_id) in ('admin', 'membro'), false)
  );

create policy "quem pode configurar edita o projeto" on public.projects
  for update to authenticated
  using (public.has_permission(id, 'projeto.configurar'))
  with check (public.has_permission(id, 'projeto.configurar'));

create policy "admin da organização exclui o projeto" on public.projects
  for delete to authenticated
  using (public.is_org_admin(organization_id));

-- MEMBROS DO PROJETO
create policy "membros veem a equipe" on public.project_members
  for select to authenticated
  using (public.is_project_member(project_id));

create policy "quem gerencia membros adiciona" on public.project_members
  for insert to authenticated
  with check (public.has_permission(project_id, 'membros.gerenciar'));

create policy "quem gerencia membros altera papéis" on public.project_members
  for update to authenticated
  using (public.has_permission(project_id, 'membros.gerenciar'))
  with check (public.has_permission(project_id, 'membros.gerenciar'));

create policy "quem gerencia membros remove, ou o próprio membro sai" on public.project_members
  for delete to authenticated
  using (
    public.has_permission(project_id, 'membros.gerenciar')
    or user_id = (select auth.uid())
  );

-- ---------------------------------------------------------------------
-- 8. RPCs (operações que precisam de várias etapas ou buscar por e-mail)
-- ---------------------------------------------------------------------

-- Adiciona (ou altera o papel de) um membro do projeto pelo e-mail
create or replace function public.add_member_by_email(
  p_project uuid,
  p_email text,
  p_role uuid
)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_user uuid;
begin
  if not public.has_permission(p_project, 'membros.gerenciar') then
    raise exception 'Você não tem permissão para gerenciar membros deste projeto';
  end if;

  select id into v_user from public.profiles where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'Nenhum usuário cadastrado com o e-mail %', p_email;
  end if;

  insert into public.project_members (project_id, user_id, role_id)
  values (p_project, v_user, p_role)
  on conflict (project_id, user_id) do update set role_id = excluded.role_id;
end;
$$;

-- Adiciona (ou altera o papel de) um membro da organização pelo e-mail
create or replace function public.add_org_member_by_email(
  p_org uuid,
  p_email text,
  p_role public.org_role
)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_user uuid;
begin
  if not public.is_org_admin(p_org) then
    raise exception 'Apenas administradores podem gerenciar membros da organização';
  end if;

  select id into v_user from public.profiles where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'Nenhum usuário cadastrado com o e-mail %', p_email;
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (p_org, v_user, p_role)
  on conflict (organization_id, user_id) do update set role = excluded.role;
end;
$$;

-- Cria (p_role nulo) ou atualiza um papel e suas permissões, de forma
-- ATÔMICA: ou tudo é gravado, ou nada. "security invoker" = roda com as
-- permissões de quem chama, então o RLS acima continua valendo.
create or replace function public.save_role(
  p_org uuid,
  p_role uuid,
  p_name text,
  p_description text,
  p_permissions text[]
)
returns uuid
language plpgsql
security invoker set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_role is null then
    insert into public.roles (organization_id, name, description)
    values (p_org, trim(p_name), nullif(trim(p_description), ''))
    returning id into v_id;
  else
    update public.roles
    set name = trim(p_name), description = nullif(trim(p_description), '')
    where id = p_role
      and organization_id = p_org
      and system_key is distinct from 'administrador'
    returning id into v_id;

    if v_id is null then
      raise exception 'Papel não encontrado ou não pode ser alterado';
    end if;

    delete from public.role_permissions where role_id = v_id;
  end if;

  insert into public.role_permissions (role_id, permission)
  select v_id, unnest(p_permissions)
  on conflict do nothing;

  return v_id;
end;
$$;

revoke execute on function public.add_member_by_email(uuid, text, uuid) from anon, public;
revoke execute on function public.add_org_member_by_email(uuid, text, public.org_role) from anon, public;
revoke execute on function public.save_role(uuid, uuid, text, text, text[]) from anon, public;
grant execute on function public.add_member_by_email(uuid, text, uuid) to authenticated;
grant execute on function public.add_org_member_by_email(uuid, text, public.org_role) to authenticated;
grant execute on function public.save_role(uuid, uuid, text, text, text[]) to authenticated;
