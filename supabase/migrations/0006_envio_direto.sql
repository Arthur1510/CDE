-- =====================================================================
-- AULA 6: envio direto do navegador para o Storage, com IFC compactado
-- Rode este arquivo inteiro no SQL Editor do Supabase (depois da 0005).
-- Ele não apaga nem altera documentos: os que já existem continuam iguais.
--
-- Antes, o arquivo passava pelo servidor do app. Agora são três passos:
--   1. o servidor confere as permissões e escolhe o caminho do arquivo;
--   2. o navegador manda o arquivo direto para o Storage, em partes;
--   3. o servidor confere que o arquivo chegou e só então cria a revisão.
-- Entre o 2 e o 3 o arquivo está "órfão": existe, mas nenhuma revisão o usa.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ARQUIVO COMPACTADO
-- size_bytes continua sendo o tamanho do arquivo ORIGINAL (o que se mostra).
-- stored_bytes é o espaço ocupado no Storage; null nas revisões antigas,
-- em que os dois são iguais.
-- ---------------------------------------------------------------------
alter table public.document_revisions
  add column compressed boolean not null default false,
  add column stored_bytes bigint check (stored_bytes > 0);

-- ---------------------------------------------------------------------
-- 2. O ARQUIVO JÁ É DE ALGUMA REVISÃO?
-- security definer de propósito: com o RLS, uma revisão que eu não posso ver
-- pareceria não existir, e eu apagaria um arquivo em uso achando que é órfão.
-- ---------------------------------------------------------------------
create or replace function public.is_file_in_use(p_path text)
returns boolean
language sql stable
security definer set search_path = ''
as $$
  select exists (select 1 from public.document_revisions where storage_path = p_path)
$$;

revoke execute on function public.is_file_in_use(text) from anon, public;
grant execute on function public.is_file_in_use(text) to authenticated;

-- Quem enviou vê o próprio órfão: é assim que o servidor, agindo em nome da
-- pessoa, confere que o arquivo chegou. Depois de virar revisão, vale a
-- política da 0004 (lê quem vê a revisão).
create policy "documentos: vê o próprio envio órfão" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documentos'
    and owner_id = (select auth.uid()::text)
    and public.has_permission(((storage.foldername(name))[1])::uuid, 'documento.enviar')
    and not public.is_file_in_use(name)
  );

-- a mesma regra da 0004, agora sem depender do que a pessoa consegue ver
drop policy "documentos: apaga o próprio envio órfão" on storage.objects;
create policy "documentos: apaga o próprio envio órfão" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documentos'
    and owner_id = (select auth.uid()::text)
    and not public.is_file_in_use(name)
  );

-- ---------------------------------------------------------------------
-- 3. REVISÃO SÓ COM ARQUIVO QUE CHEGOU
-- O caminho agora passa pelo navegador, então o banco também confere:
-- o arquivo existe, foi a própria pessoa que enviou e é deste projeto.
-- ---------------------------------------------------------------------
create or replace function public.check_revision_file()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not exists (
    select 1
    from storage.objects o
    join public.documents d on d.id = new.document_id
    where o.bucket_id = 'documentos'
      and o.name = new.storage_path
      and o.owner_id = auth.uid()::text
      and o.name like d.project_id::text || '/%'
  ) then
    raise exception 'O arquivo da revisão não foi encontrado no armazenamento';
  end if;
  return new;
end;
$$;

create trigger check_revision_file
  before insert on public.document_revisions
  for each row execute function public.check_revision_file();

-- ---------------------------------------------------------------------
-- 4. create_document COM OS DADOS NOVOS
-- Mudar os parâmetros de uma função cria outra ao lado; por isso, apaga a
-- antiga. Os valores padrão mantêm a versão anterior do app funcionando.
-- ---------------------------------------------------------------------
drop function public.create_document(uuid, uuid, uuid, text, text, text, bigint, text);

create function public.create_document(
  p_project uuid,
  p_folder uuid,
  p_team uuid,
  p_name text,
  p_file_name text,
  p_mime_type text,
  p_size bigint,
  p_storage_path text,
  p_compressed boolean default false,
  p_stored_size bigint default null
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

  insert into public.document_revisions
    (document_id, number, file_name, mime_type, size_bytes, storage_path, uploaded_by, compressed, stored_bytes)
  values
    (v_id, 0, p_file_name, p_mime_type, p_size, p_storage_path, auth.uid(), p_compressed, p_stored_size);

  return v_id;
end;
$$;

revoke execute on function public.create_document(uuid, uuid, uuid, text, text, text, bigint, text, boolean, bigint) from anon, public;
grant execute on function public.create_document(uuid, uuid, uuid, text, text, text, bigint, text, boolean, bigint) to authenticated;
