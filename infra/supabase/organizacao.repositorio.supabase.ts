import type { SupabaseClient } from "@supabase/supabase-js";
import { MARCA_VAZIA } from "@/dominio/organizacao/marca";
import type { MembroOrganizacao } from "@/dominio/organizacao/organizacao";
import type { OrganizacaoRepositorio } from "@/dominio/organizacao/repositorio";
import type { Database } from "./database.types";
import { exigirLinhasAfetadas, traduzirErro } from "./erros";

type Db = SupabaseClient<Database>;

export function criarOrganizacaoRepositorioSupabase(db: Db): OrganizacaoRepositorio {
  return {
    async listarDoUsuario(usuarioId) {
      const { data, error } = await db
        .from("organization_members")
        .select("role, organization:organizations(id, name, suspended_at)")
        .eq("user_id", usuarioId)
        .order("added_at");
      if (error) throw traduzirErro(error);
      return data.map((linha) => ({
        id: linha.organization.id,
        nome: linha.organization.name,
        suspensa: linha.organization.suspended_at !== null,
        meuPapel: linha.role,
      }));
    },

    async buscarPorId(id) {
      const { data, error } = await db
        .from("organizations")
        .select("id, name, suspended_at")
        .eq("id", id)
        .maybeSingle();
      if (error) throw traduzirErro(error);
      return data ? { id: data.id, nome: data.name, suspensa: data.suspended_at !== null } : null;
    },

    async listarMembros(organizacaoId) {
      const { data, error } = await db
        .from("organization_members")
        .select("user_id, role, profile:profiles(email, full_name)")
        .eq("organization_id", organizacaoId)
        .order("added_at");
      if (error) throw traduzirErro(error);
      return data.map(
        (linha): MembroOrganizacao => ({
          usuarioId: linha.user_id,
          email: linha.profile.email,
          nome: linha.profile.full_name,
          papel: linha.role,
        }),
      );
    },

    async definirMembroPorEmail(organizacaoId, email, papel) {
      const { error } = await db.rpc("add_org_member_by_email", {
        p_org: organizacaoId,
        p_email: email,
        p_role: papel,
      });
      if (error) throw traduzirErro(error);
    },

    async listarConvites(organizacaoId) {
      const { data, error } = await db
        .from("organization_invitations")
        .select("id, email, role")
        .eq("organization_id", organizacaoId)
        .order("created_at");
      if (error) throw traduzirErro(error);
      return data.map((linha) => ({ id: linha.id, email: linha.email, papel: linha.role }));
    },

    async cancelarConvite(organizacaoId, conviteId) {
      // Sem conferir as linhas afetadas: se a pessoa acabou de aceitar, o
      // convite já não existe, e a tela recarregada mostra isso.
      const { error } = await db
        .from("organization_invitations")
        .delete()
        .eq("organization_id", organizacaoId)
        .eq("id", conviteId);
      if (error) throw traduzirErro(error);
    },

    async removerMembro(organizacaoId, usuarioId) {
      const { error, count } = await db
        .from("organization_members")
        .delete({ count: "exact" })
        .eq("organization_id", organizacaoId)
        .eq("user_id", usuarioId);
      if (error) throw traduzirErro(error);
      exigirLinhasAfetadas(count);
    },

    async obterMarca(organizacaoId) {
      const { data, error } = await db
        .from("organizations")
        .select("brand_name, brand_color, brand_logo_path, brand_logo_type")
        .eq("id", organizacaoId)
        .maybeSingle();
      if (error) throw traduzirErro(error);
      if (!data) return MARCA_VAZIA;
      return {
        nome: data.brand_name,
        corPrimaria: data.brand_color,
        logo:
          data.brand_logo_path && data.brand_logo_type
            ? { caminho: data.brand_logo_path, tipoMime: data.brand_logo_type }
            : null,
      };
    },

    async salvarMarca(organizacaoId, marca) {
      const { error, count } = await db
        .from("organizations")
        .update(
          {
            brand_name: marca.nome,
            brand_color: marca.corPrimaria,
            brand_logo_path: marca.logo?.caminho ?? null,
            brand_logo_type: marca.logo?.tipoMime ?? null,
          },
          { count: "exact" },
        )
        .eq("id", organizacaoId);
      if (error) throw traduzirErro(error);
      exigirLinhasAfetadas(count);
    },
  };
}
