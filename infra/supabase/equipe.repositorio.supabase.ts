// ADAPTADOR: equipes do projeto no Supabase (tabelas project_teams e team_members).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { EquipeRepositorio } from "@/dominio/equipe/repositorio";
import type { Database } from "./database.types";
import { exigirLinhasAfetadas, traduzirErro } from "./erros";
import { COLUNAS_EQUIPE, paraEquipe } from "./mapeadores";

type Db = SupabaseClient<Database>;

export function criarEquipeRepositorioSupabase(db: Db): EquipeRepositorio {
  return {
    async listar(projetoId) {
      const { data, error } = await db
        .from("project_teams")
        .select(COLUNAS_EQUIPE)
        .eq("project_id", projetoId)
        .order("code");
      if (error) throw traduzirErro(error);
      return data.map(paraEquipe);
    },

    async criar(projetoId, dados) {
      const { data, error } = await db
        .from("project_teams")
        .insert({ project_id: projetoId, code: dados.codigo, name: dados.nome })
        .select(COLUNAS_EQUIPE)
        .single();
      if (error) {
        throw traduzirErro(error, {
          duplicado: `Já existe uma equipe com o código ${dados.codigo} neste projeto.`,
        });
      }
      return paraEquipe(data);
    },

    async renomear(equipeId, nome) {
      const { error, count } = await db
        .from("project_teams")
        .update({ name: nome }, { count: "exact" })
        .eq("id", equipeId);
      if (error) throw traduzirErro(error);
      exigirLinhasAfetadas(count);
    },

    async excluir(equipeId) {
      const { error, count } = await db
        .from("project_teams")
        .delete({ count: "exact" })
        .eq("id", equipeId);
      if (error) {
        throw traduzirErro(error, {
          emUso: "Esta equipe já tem documentos e não pode ser excluída.",
        });
      }
      exigirLinhasAfetadas(count);
    },

    async adicionarMembro(projetoId, equipeId, usuarioId) {
      const { error } = await db
        .from("team_members")
        .insert({ project_id: projetoId, team_id: equipeId, user_id: usuarioId });
      if (error) {
        throw traduzirErro(error, {
          duplicado: "Essa pessoa já faz parte da equipe.",
          emUso: "Só membros do projeto podem entrar em uma equipe.",
        });
      }
    },

    async removerMembro(equipeId, usuarioId) {
      const { error, count } = await db
        .from("team_members")
        .delete({ count: "exact" })
        .eq("team_id", equipeId)
        .eq("user_id", usuarioId);
      if (error) throw traduzirErro(error);
      exigirLinhasAfetadas(count);
    },
  };
}
