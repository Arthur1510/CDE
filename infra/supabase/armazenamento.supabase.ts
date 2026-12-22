// ADAPTADOR: arquivos no Supabase Storage. Um bucket por uso:
// "documentos" (revisões) e "marcas" (logos). As políticas de acesso
// estão na migration 0004 e valem para o usuário logado.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ArmazenamentoArquivos } from "@/dominio/documento/repositorio";
import type { Database } from "./database.types";

export function criarArmazenamentoSupabase(db: SupabaseClient<Database>, bucket: "documentos" | "marcas"): ArmazenamentoArquivos {
  const storage = () => db.storage.from(bucket);
  return {
    async salvar(caminho, conteudo, tipoMime) {
      const { error } = await storage().upload(caminho, conteudo, { contentType: tipoMime, upsert: false });
      if (error) throw new Error(`Erro ao guardar o arquivo: ${error.message}`);
    },

    async ler(caminho) {
      const { data, error } = await storage().download(caminho);
      // sem permissão ou inexistente: para quem pergunta, dá no mesmo
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },

    async remover(caminho) {
      const { error } = await storage().remove([caminho]);
      if (error) console.error(`Não foi possível apagar ${bucket}/${caminho}:`, error.message);
    },
  };
}
