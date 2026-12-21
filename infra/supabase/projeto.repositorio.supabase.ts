// ADAPTADORES: implementam as portas do domínio usando o Supabase.
// Aqui (e só aqui) aparecem nomes de tabelas/colunas do banco.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Membro } from "@/dominio/projeto/membro";
import type { MembroRepositorio, ProjetoRepositorio } from "@/dominio/projeto/repositorios";
import type { Database } from "./database.types";
import { exigirLinhasAfetadas, traduzirErro } from "./erros";
import { COLUNAS_PAPEL, COLUNAS_PROJETO, paraPapel, paraProjeto } from "./mapeadores";

type Db = SupabaseClient<Database>;

export function criarProjetoRepositorioSupabase(db: Db): ProjetoRepositorio {
  return {
    async listarDoUsuario(organizacaoId, usuarioId) {
      const { data, error } = await db
        .from("project_members")
        .select(`role:roles(${COLUNAS_PAPEL}), project:projects!inner(${COLUNAS_PROJETO})`)
        .eq("user_id", usuarioId)
        .eq("project.organization_id", organizacaoId)
        .order("added_at", { ascending: false });
      if (error) throw traduzirErro(error);
      return data.map((linha) => ({
        ...paraProjeto(linha.project),
        meuPapel: paraPapel(linha.role),
      }));
    },

    async buscarPorId(id) {
      const { data, error } = await db
        .from("projects")
        .select(COLUNAS_PROJETO)
        .eq("id", id)
        .maybeSingle();
      if (error) throw traduzirErro(error);
      return data ? paraProjeto(data) : null;
    },

    async criar(organizacaoId, dados) {
      const { data, error } = await db
        .from("projects")
        .insert({
          organization_id: organizacaoId,
          code: dados.codigo,
          name: dados.nome,
          description: dados.descricao,
        })
        .select(COLUNAS_PROJETO)
        .single();
      if (error) {
        throw traduzirErro(error, {
          duplicado: `Já existe um projeto com o código ${dados.codigo} nesta organização.`,
        });
      }
      return paraProjeto(data);
    },

    async atualizar(id, dados) {
      const { error, count } = await db
        .from("projects")
        .update({ name: dados.nome, description: dados.descricao }, { count: "exact" })
        .eq("id", id);
      if (error) throw traduzirErro(error);
      exigirLinhasAfetadas(count);
    },
  };
}

export function criarMembroRepositorioSupabase(db: Db): MembroRepositorio {
  return {
    async listar(projetoId) {
      const { data, error } = await db
        .from("project_members")
        .select(`user_id, profile:profiles(email, full_name), role:roles(${COLUNAS_PAPEL})`)
        .eq("project_id", projetoId)
        .order("added_at");
      if (error) throw traduzirErro(error);
      return data.map(
        (linha): Membro => ({
          usuarioId: linha.user_id,
          email: linha.profile.email,
          nome: linha.profile.full_name,
          papel: paraPapel(linha.role),
        }),
      );
    },

    async definirPorEmail(projetoId, email, papelId) {
      const { error } = await db.rpc("add_member_by_email", {
        p_project: projetoId,
        p_email: email,
        p_role: papelId,
      });
      if (error) throw traduzirErro(error);
    },

    async remover(projetoId, usuarioId) {
      const { error, count } = await db
        .from("project_members")
        .delete({ count: "exact" })
        .eq("project_id", projetoId)
        .eq("user_id", usuarioId);
      if (error) throw traduzirErro(error);
      exigirLinhasAfetadas(count);
    },
  };
}
