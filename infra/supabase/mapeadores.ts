// Conversões linha do banco (inglês) → objeto do domínio (português).

import type { Documento, Revisao } from "@/dominio/documento/documento";
import type { Pasta } from "@/dominio/documento/pasta";
import type { Equipe } from "@/dominio/equipe/equipe";
import { ehPermissao, type Permissao } from "@/dominio/permissao/catalogo";
import type { Papel } from "@/dominio/permissao/papel";
import type { Projeto } from "@/dominio/projeto/projeto";
import type { Database } from "./database.types";

type Tabelas = Database["public"]["Tables"];

export const COLUNAS_PAPEL = "id, name, description, system_key, role_permissions(permission)";

export function paraPapel(
  linha: Pick<Tabelas["roles"]["Row"], "id" | "name" | "description" | "system_key"> & {
    role_permissions: { permission: string }[];
  },
): Papel {
  return {
    id: linha.id,
    nome: linha.name,
    descricao: linha.description,
    chaveSistema: linha.system_key,
    // ignora permissões que o banco conheça e o código ainda não
    permissoes: linha.role_permissions
      .map((rp) => rp.permission)
      .filter((p): p is Permissao => ehPermissao(p)),
  };
}

export const COLUNAS_PROJETO = "id, organization_id, code, name, description";

export function paraProjeto(
  linha: Pick<Tabelas["projects"]["Row"], "id" | "organization_id" | "code" | "name" | "description">,
): Projeto {
  return {
    id: linha.id,
    organizacaoId: linha.organization_id,
    codigo: linha.code,
    nome: linha.name,
    descricao: linha.description,
  };
}

export const COLUNAS_EQUIPE =
  "id, project_id, code, name, team_members(user_id, added_at, profile:profiles(email, full_name))";

export function paraEquipe(
  linha: Pick<Tabelas["project_teams"]["Row"], "id" | "project_id" | "code" | "name"> & {
    team_members: { user_id: string; added_at: string; profile: { email: string; full_name: string | null } }[];
  },
): Equipe {
  return {
    id: linha.id,
    projetoId: linha.project_id,
    codigo: linha.code,
    nome: linha.name,
    membros: [...linha.team_members]
      .sort((a, b) => a.added_at.localeCompare(b.added_at))
      .map((m) => ({ usuarioId: m.user_id, email: m.profile.email, nome: m.profile.full_name })),
  };
}

export const COLUNAS_PASTA = "id, project_id, parent_id, name";

export function paraPasta(
  linha: Pick<Tabelas["folders"]["Row"], "id" | "project_id" | "parent_id" | "name">,
): Pasta {
  return { id: linha.id, projetoId: linha.project_id, paiId: linha.parent_id, nome: linha.name };
}

export const COLUNAS_REVISAO =
  "id, document_id, number, file_name, mime_type, size_bytes, compressed, storage_path, uploaded_by, uploaded_at, profile:profiles(email, full_name)";

// um literal só (sem concatenar), para o supabase-js inferir o tipo da linha
export const COLUNAS_DOCUMENTO =
  "id, project_id, folder_id, team_id, name, state, document_revisions(id, document_id, number, file_name, mime_type, size_bytes, compressed, storage_path, uploaded_by, uploaded_at, profile:profiles(email, full_name))";

type LinhaRevisao = Omit<Tabelas["document_revisions"]["Row"], "uploaded_by" | "stored_bytes"> & {
  uploaded_by: string;
  // null se o perfil não estiver visível (ex.: a pessoa saiu da organização)
  profile: { email: string; full_name: string | null } | null;
};

export function paraRevisao(linha: LinhaRevisao): Revisao {
  return {
    id: linha.id,
    documentoId: linha.document_id,
    numero: linha.number,
    nomeArquivo: linha.file_name,
    tipoMime: linha.mime_type,
    tamanho: linha.size_bytes,
    compactado: linha.compressed,
    caminho: linha.storage_path,
    enviadoPor: {
      usuarioId: linha.uploaded_by,
      email: linha.profile?.email ?? "",
      nome: linha.profile?.full_name ?? (linha.profile ? null : "Ex-membro"),
    },
    enviadoEm: linha.uploaded_at,
  };
}

export function paraDocumento(
  linha: Pick<Tabelas["documents"]["Row"], "id" | "project_id" | "folder_id" | "team_id" | "name" | "state"> & {
    document_revisions: LinhaRevisao[];
  },
): Documento {
  return {
    id: linha.id,
    projetoId: linha.project_id,
    pastaId: linha.folder_id,
    equipeId: linha.team_id,
    nome: linha.name,
    estado: linha.state,
    revisoes: linha.document_revisions.map(paraRevisao).sort((a, b) => a.numero - b.numero),
  };
}
