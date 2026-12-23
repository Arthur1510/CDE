import type { SupabaseClient } from "@supabase/supabase-js";
import type { CentralRepositorio } from "@/dominio/central/repositorio";
import type { Database } from "./database.types";
import { traduzirErro } from "./erros";

// Tudo por função do banco (migration 0005): a Central não tem acesso direto
// às tabelas das organizações, e cada função confere quem está chamando.
export function criarCentralRepositorioSupabase(db: SupabaseClient<Database>): CentralRepositorio {
  return {
    async souDaCentral() {
      const { data, error } = await db.rpc("is_platform_admin");
      if (error) throw traduzirErro(error);
      return data;
    },

    async listarOrganizacoes() {
      const { data, error } = await db.rpc("list_platform_organizations");
      if (error) throw traduzirErro(error);
      return data.map((linha) => ({
        id: linha.id,
        nome: linha.name,
        criadaEm: linha.created_at,
        suspensa: linha.suspended_at !== null,
        totalMembros: linha.member_count,
        administradores: linha.admin_emails,
        administradoresConvidados: linha.invited_admin_emails,
      }));
    },

    async criarOrganizacao(nome, emailAdmin) {
      const { data, error } = await db.rpc("create_organization", { p_name: nome, p_admin_email: emailAdmin });
      if (error) throw traduzirErro(error);
      return { id: data };
    },

    async definirPrimeiroAdmin(organizacaoId, email) {
      const { error } = await db.rpc("set_first_org_admin", { p_org: organizacaoId, p_email: email });
      if (error) throw traduzirErro(error);
    },

    async definirSuspensao(organizacaoId, suspensa) {
      const { error } = await db.rpc("set_organization_suspended", {
        p_org: organizacaoId,
        p_suspended: suspensa,
      });
      if (error) throw traduzirErro(error);
    },
  };
}
