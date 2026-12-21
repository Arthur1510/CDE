import type { SupabaseClient } from "@supabase/supabase-js";
import type { PapelRepositorio } from "@/dominio/permissao/repositorio";
import type { Database } from "./database.types";
import { exigirLinhasAfetadas, traduzirErro } from "./erros";
import { COLUNAS_PAPEL, paraPapel } from "./mapeadores";

type Db = SupabaseClient<Database>;

// Ordem de exibição: Administrador, Editor, Leitor e depois os criados pela organização
const ORDEM_SISTEMA = { administrador: 0, editor: 1, leitor: 2 } as const;

export function criarPapelRepositorioSupabase(db: Db): PapelRepositorio {
  return {
    async listar(organizacaoId) {
      const { data, error } = await db
        .from("roles")
        .select(COLUNAS_PAPEL)
        .eq("organization_id", organizacaoId)
        .order("created_at");
      if (error) throw traduzirErro(error);
      const ordem = (chave: keyof typeof ORDEM_SISTEMA | null) => (chave ? ORDEM_SISTEMA[chave] : 9);
      return data
        .map(paraPapel)
        .sort((a, b) => ordem(a.chaveSistema) - ordem(b.chaveSistema));
    },

    async salvar(organizacaoId, papelId, dados) {
      // RPC = uma transação: papel e permissões são gravados juntos ou nada é gravado
      const { data, error } = await db.rpc("save_role", {
        p_org: organizacaoId,
        p_role: papelId,
        p_name: dados.nome,
        p_description: dados.descricao ?? "",
        p_permissions: dados.permissoes,
      });
      if (error) {
        throw traduzirErro(error, {
          duplicado: `Já existe um papel chamado "${dados.nome}" nesta organização.`,
        });
      }
      return data;
    },

    async excluir(papelId) {
      const { error, count } = await db
        .from("roles")
        .delete({ count: "exact" })
        .eq("id", papelId);
      if (error) {
        throw traduzirErro(error, {
          emUso: "Este papel está atribuído a membros de algum projeto. Troque o papel deles antes de excluir.",
        });
      }
      exigirLinhasAfetadas(count);
    },
  };
}
