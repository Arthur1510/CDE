-- =====================================================================
-- AULA 4: pastas, documentos com revisões (ISO 19650) e marca da organização
-- Rode este arquivo inteiro no SQL Editor do Supabase (depois da 0003).
--
-- Documento = container de informação. Tem a equipe que o produz
-- (originadora), um estado e uma lista de revisões (os arquivos).
--   wip           → Em progresso: só a equipe originadora vê
--   compartilhado → todo o projeto vê, para coordenar
--   publicado     → aprovado para uso
-- Toda revisão nova volta o documento para "wip".
--
-- Os arquivos ficam no Supabase Storage (bucket privado "documentos"),
-- e o logo das organizações no bucket "marcas".
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. MARCA DA ORGANIZAÇÃO (white-label). null = padrão do CDE.
-- A política "admin edita a organização" (0002) já protege estas colunas.
-- ---------------------------------------------------------------------
alter table public.organizations
  add column brand_name text
    check (brand_name is null or char_length(trim(brand_name)) between 1 and 40),
  add column brand_color text
    check (brand_color is null or brand_color ~ '^#[0-9a-f]{6}$'),
  add column brand_logo_path text,
  add column brand_logo_type text
    check (brand_logo_type in ('image/png', 'image/jpeg', 'image/webp', 'image/svg+xml')),
  add constraint organizations_brand_logo_check
    check ((brand_logo_path is null) = (brand_logo_type is null));

-- ---------------------------------------------------------------------
-- 2. PASTAS (árvore: parent_id null = raiz)
-- ---------------------------------------------------------------------
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  parent_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 80 and name !~ '[\\/]'),
  created_at timestamptz not null default now(),
  unique (id, project_id),
  -- a pasta-mãe é do MESMO projeto; sem cascata: só se exclui pasta vazia
  foreign key (parent_id, project_id) references public.folders (id, project_id)
);

-- nome único dentro da mesma pasta-mãe, sem diferenciar maiúsculas
create unique index folders_name_key on public.folders
  (project_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'), lower(name));

-- ---------------------------------------------------------------------
-- 3. DOCUMENTOS E REVISÕES
-- ---------------------------------------------------------------------
create type public.document_state as enum ('wip', 'compartilhado', 'publicado');

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  folder_id uuid,
  team_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  state public.document_state not null default 'wip',
  created_at timestamptz not null default now(),
  -- pasta e equipe do MESMO projeto. Sem cascata: pasta com documentos
  -- não é excluída, e equipe que já produziu documentos também não.
  foreign key (folder_id, project_id) references public.folders (id, project_id),
  foreign key (team_id, project_id) references public.project_teams (id, project_id)
);

create unique index documents_name_key on public.documents
  (project_id, coalesce(folder_id, '00000000-0000-0000-0000-000000000000'), lower(name));
create index documents_team_idx on public.documents (team_id);

create table public.document_revisions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  number int not null,
  file_name text not null check (char_length(file_name) between 1 and 160),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  storage_path text not null unique,
  uploaded_by uuid not null references public.profiles (id),
  uploaded_at timestamptz not null default now(),
  unique (document_id, number)
);

-- Número, autor e data da revisão são do banco, não de quem envia.
-- security definer: precisa travar e alterar o documento, o que o RLS
-- não permite a ninguém diretamente.
create or replace function public.next_revision()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- trava o documento: dois envios ao mesmo tempo não pegam o mesmo número
  perform 1 from public.documents where id = new.document_id for update;
  select coalesce(max(number), 0) + 1 into new.number
  from public.document_revisions where document_id = new.document_id;
  new.uploaded_by := auth.uid();
  new.uploaded_at := now();
  return new;
end;
$$;

create trigger next_revision
  before insert on public.document_revisions
  for each row execute function public.next_revision();

-- Revisão nova = trabalho novo: o documento volta para Em progresso.
create or replace function public.revision_resets_state()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.documents set state = 'wip' where id = new.document_id;
  return new;
end;
$$;

create trigger revision_resets_state
  after insert on public.document_revisions
  for each row execute function public.revision_resets_state();

-- ---------------------------------------------------------------------
-- 4. FUNÇÕES DE APOIO
-- ---------------------------------------------------------------------

-- A regra de visibilidade da ISO 19650 (igual a podeVerDocumento no domínio).
create or replace function public.can_see_document(p_project uuid, p_team uuid, p_state public.document_state)
returns boolean
language sql stable set search_path = ''
as $$
  select public.is_project_member(p_project)
    and (
      p_state <> 'wip'
      or public.is_team_member(p_team)
      or public.has_permission(p_project, 'documento.ver_wip_outras_equipes')
    )
$$;

-- Envia um arquivo novo: cria o documento e a revisão 1 numa só transação.
-- security invoker: o RLS abaixo vale para quem chama.
create or replace function public.create_document(
  p_project uuid,
  p_folder uuid,
  p_team uuid,
  p_name text,
  p_file_name text,
  p_mime_type text,
  p_size bigint,
  p_storage_path text
)
returns uuid
language plpgsql
security invoker set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  -- sem "returning": o retorno passaria pelo RLS de leitura
  insert into public.documents (id, project_id, folder_id, team_id, name)
  values (v_id, p_project, p_folder, p_team, trim(p_name));

  insert into public.document_revisions (document_id, number, file_name, mime_type, size_bytes, storage_path, uploaded_by)
  values (v_id, 0, p_file_name, p_mime_type, p_size, p_storage_path, auth.uid());

  return v_id;
end;
$$;

-- Avança o estado. Única forma de mudar o estado (não há política de update).
create or replace function public.advance_document_state(p_document uuid, p_state public.document_state)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_doc public.documents;
begin
  select * into v_doc from public.documents where id = p_document for update;
  if v_doc.id is null or not public.can_see_document(v_doc.project_id, v_doc.team_id, v_doc.state) then
    raise exception 'Documento não encontrado';
  end if;

  if v_doc.state = 'wip' and p_state = 'compartilhado' then
    if not (public.has_permission(v_doc.project_id, 'documento.compartilhar') and public.is_team_member(v_doc.team_id)) then
      raise exception 'Só a equipe originadora, com permissão, compartilha o documento';
    end if;
  elsif v_doc.state = 'compartilhado' and p_state = 'publicado' then
    if not public.has_permission(v_doc.project_id, 'documento.publicar') then
      raise exception 'Você não tem permissão para publicar documentos';
    end if;
  else
    raise exception 'Transição de estado inválida';
  end if;

  update public.documents set state = p_state where id = p_document;
end;
$$;

revoke execute on function public.create_document(uuid, uuid, uuid, text, text, text, bigint, text) from anon, public;
revoke execute on function public.advance_document_state(uuid, public.document_state) from anon, public;
grant execute on function public.create_document(uuid, uuid, uuid, text, text, text, bigint, text) to authenticated;
grant execute on function public.advance_document_state(uuid, public.document_state) to authenticated;

-- ---------------------------------------------------------------------
-- 5. RLS
-- ---------------------------------------------------------------------
alter table public.folders enable row level security;
alter table public.documents enable row level security;
alter table public.document_revisions enable row level security;

create policy "membros veem as pastas" on public.folders
  for select to authenticated
  using (public.is_project_member(project_id));

create policy "quem envia documentos cria pastas" on public.folders
  for insert to authenticated
  with check (public.has_permission(project_id, 'documento.enviar'));

create policy "quem envia documentos renomeia pastas" on public.folders
  for update to authenticated
  using (public.has_permission(project_id, 'documento.enviar'))
  with check (public.has_permission(project_id, 'documento.enviar'));

create policy "quem envia documentos exclui pastas" on public.folders
  for delete to authenticated
  using (public.has_permission(project_id, 'documento.enviar'));

create policy "cada um vê os documentos que a ISO 19650 permite" on public.documents
  for select to authenticated
  using (public.can_see_document(project_id, team_id, state));

create policy "a equipe originadora envia documentos" on public.documents
  for insert to authenticated
  with check (
    state = 'wip'
    and public.has_permission(project_id, 'documento.enviar')
    and public.is_team_member(team_id)
  );

-- as revisões seguem o documento: o RLS dele vale dentro do exists
create policy "revisões dos documentos visíveis" on public.document_revisions
  for select to authenticated
  using (exists (select 1 from public.documents d where d.id = document_id));

create policy "a equipe originadora envia revisões" on public.document_revisions
  for insert to authenticated
  with check (
    exists (
      select 1 from public.documents d
      where d.id = document_id
        and public.has_permission(d.project_id, 'documento.enviar')
        and public.is_team_member(d.team_id)
    )
  );

-- ---------------------------------------------------------------------
-- 6. STORAGE (arquivos)
-- documentos: <projeto>/<uuid>.<ext>   ·   marcas: <organização>/logo-<uuid>.<ext>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documentos', 'documentos', false), ('marcas', 'marcas', false)
on conflict (id) do nothing;

create policy "documentos: lê quem vê a revisão" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documentos'
    and exists (select 1 from public.document_revisions r where r.storage_path = objects.name)
  );

create policy "documentos: envia quem pode enviar no projeto" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documentos'
    and public.has_permission(((storage.foldername(name))[1])::uuid, 'documento.enviar')
  );

-- só para desfazer um envio que não chegou a virar revisão
create policy "documentos: apaga o próprio envio órfão" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documentos'
    and owner_id = (select auth.uid()::text)
    and not exists (select 1 from public.document_revisions r where r.storage_path = objects.name)
  );

create policy "marcas: membros veem o logo" on storage.objects
  for select to authenticated
  using (bucket_id = 'marcas' and public.is_org_member(((storage.foldername(name))[1])::uuid));

create policy "marcas: admin envia o logo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'marcas' and public.is_org_admin(((storage.foldername(name))[1])::uuid));

create policy "marcas: admin apaga o logo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'marcas' and public.is_org_admin(((storage.foldername(name))[1])::uuid));
