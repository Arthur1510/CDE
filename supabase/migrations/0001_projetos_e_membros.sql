-- =====================================================================
-- AULA 1: perfis, projetos e membros (a base de todas as permissões)
-- Rode este arquivo inteiro no SQL Editor do Supabase.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PERFIS
-- O Supabase guarda os usuários em auth.users (schema protegido).
-- Criamos public.profiles para poder consultar nome/e-mail no app.
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  created_at timestamptz not null default now()
);

-- Toda vez que alguém se cadastra, cria o perfil automaticamente
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Usuários que já existiam antes desta migration
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. PROJETOS
-- code: sigla curta usada depois na nomenclatura dos arquivos (ex.: EDF01)
-- ---------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{2,10}$'),
  name text not null,
  description text,
  created_by uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. MEMBROS E PAPÉIS
--   admin  -> gerencia membros e tudo do projeto
--   editor -> cria/edita documentos e apontamentos
--   leitor -> apenas visualiza
-- ---------------------------------------------------------------------
create type public.project_role as enum ('admin', 'editor', 'leitor');

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.project_role not null default 'leitor',
  added_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

-- Quem cria o projeto vira admin automaticamente
create or replace function public.add_creator_as_admin()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.created_by, 'admin');
  return new;
end;
$$;

create trigger on_project_created
  after insert on public.projects
  for each row execute function public.add_creator_as_admin();

-- ---------------------------------------------------------------------
-- 4. FUNÇÕES DE PERMISSÃO
-- "security definer" faz a função rodar sem RLS. Isso evita recursão
-- infinita quando uma policy de project_members consulta project_members.
-- Nas próximas aulas, as tabelas de documentos e apontamentos vão
-- reutilizar estas mesmas funções.
-- ---------------------------------------------------------------------
create or replace function public.project_role_of(p_project uuid)
returns public.project_role
language sql stable
security definer set search_path = ''
as $$
  select role from public.project_members
  where project_id = p_project and user_id = auth.uid()
$$;

create or replace function public.is_member(p_project uuid)
returns boolean language sql stable set search_path = ''
as $$ select public.project_role_of(p_project) is not null $$;

create or replace function public.can_edit(p_project uuid)
returns boolean language sql stable set search_path = ''
as $$ select coalesce(public.project_role_of(p_project) in ('admin', 'editor'), false) $$;

create or replace function public.is_admin(p_project uuid)
returns boolean language sql stable set search_path = ''
as $$ select coalesce(public.project_role_of(p_project) = 'admin', false) $$;

-- Impede que o projeto fique sem nenhum admin
create or replace function public.keep_one_admin()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- Projeto sendo excluído (cascade): deixa passar
  if not exists (select 1 from public.projects where id = old.project_id) then
    return coalesce(new, old);
  end if;

  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    if not exists (
      select 1 from public.project_members
      where project_id = old.project_id and role = 'admin' and user_id <> old.user_id
    ) then
      raise exception 'O projeto precisa ter pelo menos um administrador';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger keep_one_admin
  before update or delete on public.project_members
  for each row execute function public.keep_one_admin();

-- ---------------------------------------------------------------------
-- 5. RLS (Row Level Security)
-- Com RLS ligado, NENHUMA linha é acessível até uma policy permitir.
-- É isso que torna seguro usar a chave pública no navegador.
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;

-- PERFIS: vejo o meu e o de quem participa de algum projeto comigo
create policy "ver perfis" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.project_members m
      where m.user_id = profiles.id and public.is_member(m.project_id)
    )
  );

create policy "editar o próprio perfil" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- PROJETOS
create policy "membros veem o projeto" on public.projects
  for select to authenticated
  using (public.is_member(id) or created_by = (select auth.uid()));

create policy "usuário logado cria projeto" on public.projects
  for insert to authenticated
  with check (created_by = (select auth.uid()));

create policy "admin edita o projeto" on public.projects
  for update to authenticated
  using (public.is_admin(id))
  with check (public.is_admin(id));

create policy "admin exclui o projeto" on public.projects
  for delete to authenticated
  using (public.is_admin(id));

-- MEMBROS
create policy "membros veem a equipe" on public.project_members
  for select to authenticated
  using (public.is_member(project_id));

create policy "admin adiciona membros" on public.project_members
  for insert to authenticated
  with check (public.is_admin(project_id));

create policy "admin altera papéis" on public.project_members
  for update to authenticated
  using (public.is_admin(project_id))
  with check (public.is_admin(project_id));

create policy "admin remove ou o próprio membro sai" on public.project_members
  for delete to authenticated
  using (public.is_admin(project_id) or user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 6. RPC: adicionar membro pelo e-mail
-- O admin não pode ver perfis de quem ainda não está no projeto (RLS),
-- então a busca por e-mail é feita aqui dentro, com a checagem de admin.
-- Se o usuário já é membro, apenas atualiza o papel.
-- ---------------------------------------------------------------------
create or replace function public.add_member_by_email(
  p_project uuid,
  p_email text,
  p_role public.project_role default 'leitor'
)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_user uuid;
begin
  if not public.is_admin(p_project) then
    raise exception 'Apenas administradores podem adicionar membros';
  end if;

  select id into v_user
  from public.profiles
  where lower(email) = lower(trim(p_email));

  if v_user is null then
    raise exception 'Nenhum usuário cadastrado com o e-mail %', p_email;
  end if;

  insert into public.project_members (project_id, user_id, role)
  values (p_project, v_user, p_role)
  on conflict (project_id, user_id) do update set role = excluded.role;
end;
$$;

revoke execute on function public.add_member_by_email from anon, public;
grant execute on function public.add_member_by_email to authenticated;
