-- =====================================================================
-- AULA 3: equipes do projeto (task teams da ISO 19650)
-- Rode este arquivo inteiro no SQL Editor do Supabase (depois da 0002).
--
-- Uma equipe agrupa membros do projeto que produzem documentos, como
-- Arquitetura (ARQ) ou Estrutura (EST). O código da equipe será o
-- "originador" no código dos documentos que ela enviar.
--
-- Montar equipes faz parte de gerenciar membros: as regras usam a
-- permissão membros.gerenciar (nenhuma permissão nova no catálogo).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABELAS
-- ---------------------------------------------------------------------
create table public.project_teams (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  -- de 2 a 6 letras/números, sem hífen (o hífen separa campos do código do documento)
  code text not null check (code ~ '^[A-Z0-9]{2,6}$'),
  name text not null check (char_length(trim(name)) between 2 and 80),
  created_at timestamptz not null default now(),
  unique (project_id, code),
  -- alvo da FK composta de team_members (garante equipe e membro do MESMO projeto)
  unique (id, project_id)
);

create table public.team_members (
  team_id uuid not null,
  project_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (team_id, user_id),
  foreign key (team_id, project_id)
    references public.project_teams (id, project_id) on delete cascade,
  -- só membros do projeto entram em equipes; quem sai do projeto (ou da
  -- organização, que remove dos projetos) sai das equipes em cascata
  foreign key (project_id, user_id)
    references public.project_members (project_id, user_id) on delete cascade
);

create index team_members_project_user_idx on public.team_members (project_id, user_id);

-- O código vira originador nos documentos: depois de criado, não muda.
create or replace function public.keep_team_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.code is distinct from old.code or new.project_id is distinct from old.project_id then
    raise exception 'O código da equipe não pode ser alterado';
  end if;
  return new;
end;
$$;

create trigger keep_team_code
  before update on public.project_teams
  for each row execute function public.keep_team_code();

-- ---------------------------------------------------------------------
-- 2. FUNÇÃO DE APOIO (usada pelos documentos, na próxima aula)
-- ---------------------------------------------------------------------
create or replace function public.is_team_member(p_team uuid)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team and user_id = auth.uid()
  )
$$;

-- ---------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------
alter table public.project_teams enable row level security;
alter table public.team_members enable row level security;

create policy "membros veem as equipes" on public.project_teams
  for select to authenticated
  using (public.is_project_member(project_id));

create policy "quem gerencia membros cria equipes" on public.project_teams
  for insert to authenticated
  with check (public.has_permission(project_id, 'membros.gerenciar'));

create policy "quem gerencia membros renomeia equipes" on public.project_teams
  for update to authenticated
  using (public.has_permission(project_id, 'membros.gerenciar'))
  with check (public.has_permission(project_id, 'membros.gerenciar'));

create policy "quem gerencia membros exclui equipes" on public.project_teams
  for delete to authenticated
  using (public.has_permission(project_id, 'membros.gerenciar'));

create policy "membros veem quem está em cada equipe" on public.team_members
  for select to authenticated
  using (public.is_project_member(project_id));

create policy "quem gerencia membros monta as equipes" on public.team_members
  for insert to authenticated
  with check (public.has_permission(project_id, 'membros.gerenciar'));

create policy "quem gerencia membros tira da equipe, ou a pessoa sai" on public.team_members
  for delete to authenticated
  using (
    public.has_permission(project_id, 'membros.gerenciar')
    or user_id = (select auth.uid())
  );
