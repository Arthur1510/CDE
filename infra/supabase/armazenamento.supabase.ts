// ADAPTADOR: arquivos no Supabase Storage. Um bucket por uso:
// "documentos" (revisões, com envio direto do navegador) e "marcas" (logos).
// As políticas de acesso estão nas migrations 0004 e 0006 e valem para o
// usuário logado, tanto aqui quanto no envio pelo navegador.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ArmazenamentoArquivos, ArmazenamentoDocumentos } from "@/dominio/documento/repositorio";
import type { Database } from "./database.types";

type Db = SupabaseClient<Database>;

/** Validade dos links de leitura. Curta: quem recebe o link não precisa de login. */
const VALIDADE_DO_LINK = 5 * 60; // segundos

async function remover(db: Db, bucket: string, caminho: string) {
  const { error } = await db.storage.from(bucket).remove([caminho]);
  if (error) console.error(`Não foi possível apagar ${bucket}/${caminho}:`, error.message);
}

export function criarArmazenamentoSupabase(db: Db, bucket: "marcas"): ArmazenamentoArquivos {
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

    remover: (caminho) => remover(db, bucket, caminho),
  };
}

export function criarArmazenamentoDocumentosSupabase(db: Db): ArmazenamentoDocumentos {
  const bucket = "documentos";
  const storage = () => db.storage.from(bucket);
  return {
    destinoDoEnvio: (caminho) => ({ tipo: "partes", endereco: enderecoDeEnvio(), bucket, caminho }),

    async tamanhoGuardado(caminho) {
      const { data, error } = await storage().info(caminho);
      if (error || !data) return null;
      return data.size ?? null;
    },

    async urlTemporaria(caminho, baixarComo) {
      const { data, error } = await storage().createSignedUrl(caminho, VALIDADE_DO_LINK);
      if (error || !data) return null;
      const url = new URL(data.signedUrl);
      // montado aqui para o nome aguentar "&", "#" e acentos
      if (baixarComo) url.searchParams.set("download", baixarComo);
      return url.toString();
    },

    remover: (caminho) => remover(db, bucket, caminho),
  };
}

/** O Supabase recomenda o endereço próprio do Storage para arquivos grandes. */
function enderecoDeEnvio(): string {
  const url = new URL("/storage/v1/upload/resumable", process.env.NEXT_PUBLIC_SUPABASE_URL!);
  url.hostname = url.hostname.replace(/^([^.]+)\.supabase\.co$/, "$1.storage.supabase.co");
  return url.toString();
}
