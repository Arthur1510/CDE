// TESTE DO BANCO: roda as migrations num Postgres local (PGlite) que imita
// o Supabase (schema auth, auth.uid(), papéis anon/authenticated) e confere
// migração de dados, RLS, permissões e invariantes.
// Rode com: npm run test:banco
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const migDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations");
const db = new PGlite();

const ANA = "00000000-0000-0000-0000-00000000000a";
const BETO = "00000000-0000-0000-0000-00000000000b";
const CARLA = "00000000-0000-0000-0000-00000000000c";
const DAVI = "00000000-0000-0000-0000-00000000000d";

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✓" : "✗ FALHOU:"} ${msg}`); if (!cond) falhas++; };
const como = async (uid, sql, params) => {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid}', false); set role authenticated;`);
  try { return await db.query(sql, params); } finally { await db.exec("reset role"); }
};
const falhaComo = async (uid, sql, trecho) => {
  try { await como(uid, sql); ok(false, `deveria falhar: ${sql}`); }
  catch (e) { ok(e.message.includes(trecho), `bloqueado (${trecho}) → "${e.message}"`); }
};

// --- Simulação mínima do Supabase -----------------------------------
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;

  -- Storage: só o que as políticas da 0004 usam
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text not null,
    owner_id text default auth.uid()::text,
    unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema storage to anon, authenticated;
  grant select, insert, delete on storage.objects to authenticated;
  grant execute on function storage.foldername(text) to authenticated;
`);

// --- Aula 1 ----------------------------------------------------------
await db.exec(readFileSync(path.join(migDir, "0001_projetos_e_membros.sql"), "utf8"));
await db.exec(`insert into auth.users (id, email) values
  ('${ANA}', 'ana@x.com'), ('${BETO}', 'beto@x.com'), ('${CARLA}', 'carla@x.com'), ('${DAVI}', 'davi@x.com')`);

const p1 = (await como(ANA, `insert into projects (code, name) values ('EDF01', 'Aurora') returning id`)).rows[0].id;
await como(ANA, `select add_member_by_email('${p1}', 'beto@x.com', 'editor')`);
await como(ANA, `select add_member_by_email('${p1}', 'carla@x.com', 'leitor')`);
await como(BETO, `insert into projects (code, name) values ('EDF02', 'Do Beto')`);
console.log("— dados da aula 1 criados (2 projetos, 2 criadores, 4 vínculos)");

// --- Aula 2 ----------------------------------------------------------
await db.exec(readFileSync(path.join(migDir, "0002_organizacoes_e_papeis.sql"), "utf8"));
console.log("— migration 0002 aplicada sem erros\n");

// Migração dos dados
const orgs = (await db.query(`select o.name, p.email from organizations o join profiles p on p.id = o.created_by order by p.email`)).rows;
ok(orgs.length === 2 && orgs[0].email === "ana@x.com" && orgs[1].email === "beto@x.com", "uma organização por criador de projeto");
const vinculos = (await db.query(`
  select pr.code, pf.email, r.name from project_members pm
  join projects pr on pr.id = pm.project_id join profiles pf on pf.id = pm.user_id join roles r on r.id = pm.role_id
  order by pr.code, pf.email`)).rows.map((r) => `${r.code}:${r.email}:${r.name}`);
ok(JSON.stringify(vinculos) === JSON.stringify([
  "EDF01:ana@x.com:Administrador", "EDF01:beto@x.com:Editor", "EDF01:carla@x.com:Leitor", "EDF02:beto@x.com:Administrador",
]), `papéis antigos convertidos: ${vinculos.join(", ")}`);
const orgAna = (await db.query(`select organization_id from projects where id = '${p1}'`)).rows[0].organization_id;
const membrosOrgAna = (await db.query(`select pf.email, om.role from organization_members om join profiles pf on pf.id = om.user_id where organization_id = '${orgAna}' order by pf.email`)).rows.map((r) => `${r.email}:${r.role}`);
ok(JSON.stringify(membrosOrgAna) === JSON.stringify(["ana@x.com:admin", "beto@x.com:membro", "carla@x.com:membro"]), `membros da org da Ana: ${membrosOrgAna.join(", ")}`);

// RLS e permissões
ok((await como(DAVI, `select * from projects`)).rows.length === 0, "quem não é membro não vê projetos");
ok((await como(DAVI, `select * from organizations`)).rows.length === 0, "quem não é membro não vê organizações");
ok((await como(CARLA, `select * from projects`)).rows.length === 1, "Carla vê só o projeto em que está");

const upd = await como(BETO, `update projects set name = 'Hackeado' where id = '${p1}'`);
ok(upd.affectedRows === 0, "Editor (sem projeto.configurar) não altera o projeto: 0 linhas");
ok((await como(ANA, `select has_permission('${p1}', 'documento.publicar') as v`)).rows[0].v === true, "Administrador tem permissão implícita (documento.publicar)");
ok((await como(BETO, `select has_permission('${p1}', 'documento.enviar') as v`)).rows[0].v === true, "Editor tem documento.enviar");
ok((await como(BETO, `select has_permission('${p1}', 'membros.gerenciar') as v`)).rows[0].v === false, "Editor não tem membros.gerenciar");

// Papéis configuráveis
const coord = (await como(ANA, `select save_role('${orgAna}', null, 'Coordenador', '', array['membros.gerenciar']) as id`)).rows[0].id;
await como(ANA, `select add_member_by_email('${p1}', 'beto@x.com', '${coord}')`);
ok((await como(BETO, `select has_permission('${p1}', 'membros.gerenciar') as v`)).rows[0].v === true, "Beto virou Coordenador e ganhou membros.gerenciar");
await como(BETO, `select add_member_by_email('${p1}', 'davi@x.com', '${coord}')`);
const daviOrg = (await db.query(`select role from organization_members where organization_id = '${orgAna}' and user_id = '${DAVI}'`)).rows[0]?.role;
ok(daviOrg === "convidado", "Davi (de fora) entrou no projeto e virou convidado da organização");

await como(ANA, `select save_role('${orgAna}', '${coord}', 'Coordenador', '', array['membros.gerenciar','projeto.configurar'])`);
const upd2 = await como(BETO, `update projects set name = 'Aurora II' where id = '${p1}'`);
ok(upd2.affectedRows === 1, "após editar o papel, o Coordenador passa a poder configurar o projeto (sem deploy)");

await falhaComo(BETO, `select save_role('${orgAna}', null, 'Do Beto', '', array[]::text[])`, "row-level security");
await falhaComo(ANA, `select save_role('${orgAna}', null, 'Hacker', '', array['tudo.liberado'])`, "foreign key");
await falhaComo(ANA, `select save_role('${orgAna}', null, 'Coordenador', '', array[]::text[])`, "duplicate key");
const adminRole = (await db.query(`select id from roles where organization_id = '${orgAna}' and system_key = 'administrador'`)).rows[0].id;
await falhaComo(ANA, `select save_role('${orgAna}', '${adminRole}', 'Chefe', '', array[]::text[])`, "não pode ser alterado");
const leitorRole = (await db.query(`select id from roles where organization_id = '${orgAna}' and system_key = 'leitor'`)).rows[0].id;
await falhaComo(ANA, `delete from roles where id = '${leitorRole}'`, "não podem ser excluídos");
await falhaComo(ANA, `delete from roles where id = '${coord}'`, "foreign key");

// Invariantes
await falhaComo(ANA, `delete from project_members where project_id = '${p1}' and user_id = '${ANA}'`, "pelo menos um Administrador");
await falhaComo(ANA, `delete from organization_members where organization_id = '${orgAna}' and user_id = '${ANA}'`, "pelo menos um administrador");
const outraOrg = (await como(DAVI, `insert into organizations (name) values ('Org do Davi') returning id`)).rows[0].id;
const papelDeFora = (await db.query(`select id from roles where organization_id = '${outraOrg}' and system_key = 'leitor'`)).rows[0].id;
await falhaComo(ANA, `select add_member_by_email('${p1}', 'carla@x.com', '${papelDeFora}')`, "não pertence à organização");
await falhaComo(DAVI, `insert into projects (organization_id, code, name) values ('${orgAna}', 'INV', 'Invasão')`, "row-level security");
await falhaComo(ANA, `insert into projects (organization_id, code, name) values ('${orgAna}', 'WCC--47', 'Ruim')`, "projects_code_check");
const p3 = (await como(ANA, `insert into projects (organization_id, code, name) values ('${orgAna}', 'WCC-47-ALT', 'Hifens') returning id`)).rows[0].id;
ok(!!p3, "código com hífens (WCC-47-ALT) aceito");
const p4 = (await como(DAVI, `insert into projects (organization_id, code, name) values ('${outraOrg}', 'WCC-47-ALT', 'Mesmo código, outra org') returning id`)).rows[0].id;
ok(!!p4, "mesmo código em outra organização é permitido");

// Saída da organização remove dos projetos
await como(ANA, `delete from organization_members where organization_id = '${orgAna}' and user_id = '${CARLA}'`);
ok((await db.query(`select 1 from project_members where user_id = '${CARLA}'`)).rows.length === 0, "quem sai da organização sai dos projetos dela");

// Excluir organização inteira (cascata não deve ser bloqueada pelos triggers)
await como(DAVI, `delete from organizations where id = '${outraOrg}'`);
ok((await db.query(`select 1 from roles where organization_id = '${outraOrg}'`)).rows.length === 0, "excluir organização apaga papéis/projetos em cascata");

// Perfis
ok((await como(DAVI, `select email from profiles order by email`)).rows.length >= 2, "Davi vê perfis de colegas de organização");
const anonPode = await db.query(`select has_function_privilege('anon', 'public.save_role(uuid,uuid,text,text,text[])', 'execute') as v`);
ok(anonPode.rows[0].v === false, "anon não pode chamar save_role");

// --- Aula 3: equipes --------------------------------------------------
await db.exec(readFileSync(path.join(migDir, "0003_equipes.sql"), "utf8"));
console.log("\n— migration 0003 aplicada sem erros\n");

// p3 (WCC-47-ALT): Ana é Administradora; Beto entra como Leitor
await como(ANA, `select add_member_by_email('${p3}', 'beto@x.com', '${leitorRole}')`);
const arq = (await como(ANA, `insert into project_teams (project_id, code, name) values ('${p3}', 'ARQ', 'Arquitetura') returning id`)).rows[0].id;
ok(!!arq, "Administrador cria a equipe ARQ");
await falhaComo(BETO, `insert into project_teams (project_id, code, name) values ('${p3}', 'EST', 'Estrutura')`, "row-level security");
await falhaComo(ANA, `insert into project_teams (project_id, code, name) values ('${p3}', 'arq-1', 'Ruim')`, "project_teams_code_check");
await falhaComo(ANA, `insert into project_teams (project_id, code, name) values ('${p3}', 'ARQ', 'Repetida')`, "duplicate key");
await falhaComo(ANA, `update project_teams set code = 'ARQ2' where id = '${arq}'`, "não pode ser alterado");
const renomeou = await como(ANA, `update project_teams set name = 'Arquitetura e Interiores' where id = '${arq}'`);
ok(renomeou.affectedRows === 1, "o nome da equipe pode mudar");

await como(ANA, `insert into team_members (team_id, project_id, user_id) values ('${arq}', '${p3}', '${ANA}'), ('${arq}', '${p3}', '${BETO}')`);
ok((await db.query(`select 1 from team_members where team_id = '${arq}'`)).rows.length === 2, "Ana e Beto entram na ARQ");
await falhaComo(ANA, `insert into team_members (team_id, project_id, user_id) values ('${arq}', '${p3}', '${DAVI}')`, "foreign key");
// Davi é membro do p1, mas a ARQ é do p3: a FK composta impede misturar projetos
await falhaComo(ANA, `insert into team_members (team_id, project_id, user_id) values ('${arq}', '${p1}', '${DAVI}')`, "team_members_team_id_project_id_fkey");
await falhaComo(BETO, `insert into team_members (team_id, project_id, user_id) values ('${arq}', '${p3}', '${ANA}')`, "row-level security");

ok((await como(BETO, `select * from project_teams`)).rows.length === 1, "membro do projeto vê as equipes");
ok((await como(DAVI, `select * from project_teams where project_id = '${p3}'`)).rows.length === 0, "quem não é do projeto não vê as equipes");
ok((await como(BETO, `select is_team_member('${arq}') as v`)).rows[0].v === true, "is_team_member reconhece o Beto na ARQ");

ok((await como(BETO, `delete from team_members where team_id = '${arq}' and user_id = '${ANA}'`)).affectedRows === 0, "Leitor não tira os outros da equipe: 0 linhas");
ok((await como(BETO, `delete from team_members where team_id = '${arq}' and user_id = '${BETO}'`)).affectedRows === 1, "cada um pode sair da equipe sozinho");

await como(ANA, `insert into team_members (team_id, project_id, user_id) values ('${arq}', '${p3}', '${BETO}')`);
await como(ANA, `delete from project_members where project_id = '${p3}' and user_id = '${BETO}'`);
ok((await db.query(`select 1 from team_members where user_id = '${BETO}'`)).rows.length === 0, "quem sai do projeto sai das equipes (cascata)");

await como(ANA, `delete from projects where id = '${p3}'`);
ok((await db.query(`select 1 from project_teams where id = '${arq}'`)).rows.length === 0, "excluir o projeto apaga as equipes e seus membros");

// --- Aula 4: pastas, documentos, revisões, storage e marca ----------------
await db.exec(readFileSync(path.join(migDir, "0004_documentos_e_marca.sql"), "utf8"));
console.log("\n— migration 0004 aplicada sem erros\n");

// Projeto DOC: Beto é Editor e está na ARQ; Davi (convidado) é Leitor
const editorRole = (await db.query(`select id from roles where organization_id = '${orgAna}' and system_key = 'editor'`)).rows[0].id;
const p5 = (await como(ANA, `insert into projects (organization_id, code, name) values ('${orgAna}', 'DOC', 'Documentos') returning id`)).rows[0].id;
await como(ANA, `select add_member_by_email('${p5}', 'beto@x.com', '${editorRole}')`);
await como(ANA, `select add_member_by_email('${p5}', 'davi@x.com', '${leitorRole}')`);
const arq5 = (await como(ANA, `insert into project_teams (project_id, code, name) values ('${p5}', 'ARQ', 'Arquitetura') returning id`)).rows[0].id;
await como(ANA, `insert into team_members (team_id, project_id, user_id) values ('${arq5}', '${p5}', '${BETO}')`);

// Pastas
const plantas = (await como(BETO, `insert into folders (project_id, name) values ('${p5}', 'Plantas') returning id`)).rows[0].id;
ok(!!plantas, "Editor (documento.enviar) cria pasta");
await falhaComo(BETO, `insert into folders (project_id, name) values ('${p5}', 'PLANTAS')`, "duplicate key");
await falhaComo(BETO, `insert into folders (project_id, name) values ('${p5}', 'a/b')`, "folders_name_check");
await falhaComo(DAVI, `insert into folders (project_id, name) values ('${p5}', 'Do Leitor')`, "row-level security");
ok((await como(DAVI, `select * from folders where project_id = '${p5}'`)).rows.length === 1, "Leitor vê as pastas");
const subPlantas = (await como(BETO, `insert into folders (project_id, parent_id, name) values ('${p5}', '${plantas}', 'Plantas') returning id`)).rows[0].id;
ok(!!subPlantas, "o mesmo nome pode existir em outra pasta-mãe");

// Documento + revisão 1 (função atômica)
const doc = (await como(BETO, `select create_document('${p5}', '${plantas}', '${arq5}', 'planta', 'planta.pdf', 'application/pdf', 100, '${p5}/a.pdf') as id`)).rows[0].id;
const rev1 = (await db.query(`select number, uploaded_by from document_revisions where document_id = '${doc}'`)).rows[0];
ok(rev1.number === 1 && rev1.uploaded_by === BETO, "revisão 1, com autor vindo da sessão");
await falhaComo(ANA, `select create_document('${p5}', null, '${arq5}', 'da-ana', 'x.pdf', 'application/pdf', 1, '${p5}/b.pdf')`, "row-level security");
await falhaComo(BETO, `select create_document('${p5}', '${plantas}', '${arq5}', 'PLANTA', 'p.pdf', 'application/pdf', 1, '${p5}/c.pdf')`, "duplicate key");

// Visibilidade e storage
await como(BETO, `insert into storage.objects (bucket_id, name) values ('documentos', '${p5}/a.pdf')`);
await falhaComo(DAVI, `insert into storage.objects (bucket_id, name) values ('documentos', '${p5}/z.pdf')`, "row-level security");
ok((await como(DAVI, `select * from documents`)).rows.length === 0, "Leitor não vê o documento Em progresso");
ok((await como(DAVI, `select * from document_revisions`)).rows.length === 0, "…nem as revisões dele");
ok((await como(DAVI, `select * from storage.objects where bucket_id = 'documentos'`)).rows.length === 0, "…nem o arquivo no storage");
ok((await como(ANA, `select * from documents`)).rows.length === 1, "Administrador vê o WIP de todas as equipes");

// Estados
await falhaComo(DAVI, `select advance_document_state('${doc}', 'compartilhado')`, "não encontrado");
await falhaComo(ANA, `select advance_document_state('${doc}', 'compartilhado')`, "equipe originadora");
await falhaComo(BETO, `select advance_document_state('${doc}', 'publicado')`, "Transição de estado inválida");
await como(BETO, `select advance_document_state('${doc}', 'compartilhado')`);
ok((await como(DAVI, `select * from documents`)).rows.length === 1, "compartilhado: o Leitor passa a ver o documento");
ok((await como(DAVI, `select * from storage.objects where bucket_id = 'documentos'`)).rows.length === 1, "…e o arquivo");
await falhaComo(BETO, `select advance_document_state('${doc}', 'publicado')`, "publicar");
await como(ANA, `select advance_document_state('${doc}', 'publicado')`);
ok((await db.query(`select state from documents where id = '${doc}'`)).rows[0].state === "publicado", "Administrador publica");
ok((await como(BETO, `update documents set state = 'wip' where id = '${doc}'`)).affectedRows === 0, "estado não muda por update direto");

// Revisão nova
await como(BETO, `insert into document_revisions (document_id, number, file_name, mime_type, size_bytes, storage_path, uploaded_by) values ('${doc}', 99, 'planta.pdf', 'application/pdf', 120, '${p5}/d.pdf', '${ANA}')`);
const rev2 = (await db.query(`select number, uploaded_by from document_revisions where document_id = '${doc}' order by number desc limit 1`)).rows[0];
ok(rev2.number === 2 && rev2.uploaded_by === BETO, "revisão 2: número e autor definidos pelo banco");
ok((await db.query(`select state from documents where id = '${doc}'`)).rows[0].state === "wip", "revisão nova volta o documento para Em progresso");
await falhaComo(DAVI, `insert into document_revisions (document_id, number, file_name, mime_type, size_bytes, storage_path, uploaded_by) values ('${doc}', 0, 'x.pdf', 'application/pdf', 1, '${p5}/e.pdf', '${DAVI}')`, "row-level security");

// Restrições de exclusão
await falhaComo(BETO, `delete from folders where id = '${plantas}'`, "foreign key");
await falhaComo(ANA, `delete from project_teams where id = '${arq5}'`, "foreign key");
ok((await como(BETO, `delete from folders where id = '${subPlantas}'`)).affectedRows === 1, "pasta vazia é excluída");

// Marca
ok((await como(ANA, `update organizations set brand_name = 'Construtora', brand_color = '#0b5fff' where id = '${orgAna}'`)).affectedRows === 1, "admin altera a marca");
ok((await como(BETO, `update organizations set brand_name = 'Hack' where id = '${orgAna}'`)).affectedRows === 0, "membro não altera a marca: 0 linhas");
await falhaComo(ANA, `update organizations set brand_color = 'azul' where id = '${orgAna}'`, "organizations_brand_color_check");
await falhaComo(ANA, `update organizations set brand_logo_path = '${orgAna}/logo.png' where id = '${orgAna}'`, "organizations_brand_logo_check");
await como(ANA, `insert into storage.objects (bucket_id, name) values ('marcas', '${orgAna}/logo-1.png')`);
await falhaComo(BETO, `insert into storage.objects (bucket_id, name) values ('marcas', '${orgAna}/logo-2.png')`, "row-level security");
ok((await como(DAVI, `select * from storage.objects where bucket_id = 'marcas'`)).rows.length === 1, "convidado vê o logo da organização");

// Excluir o projeto leva tudo junto (as FKs sem cascata não travam)
await como(ANA, `delete from projects where id = '${p5}'`);
ok((await db.query(`select 1 from documents where project_id = '${p5}'`)).rows.length === 0, "excluir o projeto apaga pastas, documentos e revisões");

console.log(`\n${falhas === 0 ? "TUDO OK" : `${falhas} FALHA(S)`}`);
process.exit(falhas ? 1 : 0);
