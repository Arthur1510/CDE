// ADAPTADOR: pastas, documentos e revisões no Supabase (tabelas folders,
// documents e document_revisions). O RLS já filtra o que cada um pode ver;
// os casos de uso conferem as mesmas regras antes (ver infra/memoria/banco.ts).

import type { SupabaseClient } from "@supabase/supabase-js";
import { ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { PASTA_COM_CONTEUDO } from "@/dominio/documento/pasta";
import type { DocumentoRepositorio, PastaRepositorio } from "@/dominio/documento/repositorio";
import type { Database } from "./database.types";
import { exigirLinhasAfetadas, traduzirErro } from "./erros";
import { COLUNAS_DOCUMENTO, COLUNAS_PASTA, COLUNAS_REVISAO, paraDocumento, paraPasta, paraRevisao } from "./mapeadores";

type Db = SupabaseClient<Database>;

export function criarPastaRepositorioSupabase(db: Db): PastaRepositorio {
  return {
    async listar(projetoId) {
      const { data, error } = await db.from("folders").select(COLUNAS_PASTA).eq("project_id", projetoId);
      if (error) throw traduzirErro(error);
      return data.map(paraPasta);
    },

    async criar(projetoId, paiId, nome) {
      const { data, error } = await db
        .from("folders")
        .insert({ project_id: projetoId, parent_id: paiId, name: nome })
        .select(COLUNAS_PASTA)
        .single();
      if (error) throw traduzirErro(error, { duplicado: `Já existe uma pasta chamada "${nome}" aqui.` });
      return paraPasta(data);
    },

    async renomear(pastaId, nome) {
      const { error, count } = await db.from("folders").update({ name: nome }, { count: "exact" }).eq("id", pastaId);
      if (error) throw traduzirErro(error, { duplicado: `Já existe uma pasta chamada "${nome}" aqui.` });
      exigirLinhasAfetadas(count);
    },

    async excluir(pastaId) {
      const { error, count } = await db.from("folders").delete({ count: "exact" }).eq("id", pastaId);
      // a FK barra pasta com subpastas ou documentos (inclusive os que eu não vejo)
      if (error) throw traduzirErro(error, { emUso: PASTA_COM_CONTEUDO });
      exigirLinhasAfetadas(count);
    },
  };
}

export function criarDocumentoRepositorioSupabase(db: Db): DocumentoRepositorio {
  const buscarPorId: DocumentoRepositorio["buscarPorId"] = async (documentoId) => {
    const { data, error } = await db.from("documents").select(COLUNAS_DOCUMENTO).eq("id", documentoId).maybeSingle();
    if (error) throw traduzirErro(error);
    return data ? paraDocumento(data) : null;
  };

  return {
    async listar(projetoId) {
      const { data, error } = await db.from("documents").select(COLUNAS_DOCUMENTO).eq("project_id", projetoId);
      if (error) throw traduzirErro(error);
      return data.map(paraDocumento);
    },

    buscarPorId,

    async criar(dados, revisao) {
      const { data: id, error } = await db.rpc("create_document", {
        p_project: dados.projetoId,
        p_folder: dados.pastaId,
        p_team: dados.equipeId,
        p_name: dados.nome,
        p_file_name: revisao.nomeArquivo,
        p_mime_type: revisao.tipoMime,
        p_size: revisao.tamanho,
        p_storage_path: revisao.caminho,
        p_compressed: revisao.compactado,
        p_stored_size: revisao.tamanhoGuardado,
      });
      if (error) {
        throw traduzirErro(error, {
          duplicado: `Já existe um documento "${dados.nome}" nesta pasta. Envie o arquivo como nova revisão dele.`,
        });
      }
      const documento = await buscarPorId(id);
      if (!documento) throw new ErroNaoEncontrado("Documento não encontrado.");
      return documento;
    },

    async adicionarRevisao(documentoId, revisao) {
      const { data, error } = await db
        .from("document_revisions")
        .insert({
          document_id: documentoId,
          file_name: revisao.nomeArquivo,
          mime_type: revisao.tipoMime,
          size_bytes: revisao.tamanho,
          storage_path: revisao.caminho,
          compressed: revisao.compactado,
          stored_bytes: revisao.tamanhoGuardado,
        })
        .select(COLUNAS_REVISAO)
        .single();
      if (error) throw traduzirErro(error);
      return paraRevisao(data);
    },

    async mudarEstado(documentoId, estado) {
      const { error } = await db.rpc("advance_document_state", { p_document: documentoId, p_state: estado });
      if (error) throw traduzirErro(error);
    },
  };
}
