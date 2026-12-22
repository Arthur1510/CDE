// Conversões linha do banco (inglês) → objeto do domínio (português).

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
