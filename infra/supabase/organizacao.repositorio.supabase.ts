import type { SupabaseClient } from "@supabase/supabase-js";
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
        .select("role, organization:organizations(id, name)")
        .eq("user_id", usuarioId)
        .order("added_at");
      if (error) throw traduzirErro(error);
      return data.map((linha) => ({
        id: linha.organization.id,
        nome: linha.organization.name,
        meuPapel: linha.role,
      }));
    },

    async buscarPorId(id) {
      const { data, error } = await db
        .from("organizations")
        .select("id, name")
        .eq("id", id)
        .maybeSingle();
      if (error) throw traduzirErro(error);
      return data ? { id: data.id, nome: data.name } : null;
    },

    async criar(nome) {
      const { data, error } = await db
        .from("organizations")
        .insert({ name: nome })
        .select("id, name")
        .single();
      if (error) throw traduzirErro(error);
      return { id: data.id, nome: data.name };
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

    async removerMembro(organizacaoId, usuarioId) {
      const { error, count } = await db
        .from("organization_members")
        .delete({ count: "exact" })
        .eq("organization_id", organizacaoId)
        .eq("user_id", usuarioId);
      if (error) throw traduzirErro(error);
      exigirLinhasAfetadas(count);
    },
  };
}
