// ADAPTADOR DO NAVEGADOR: compacta e manda o arquivo direto ao armazenamento,
// sem passar pelo servidor do app. Quem diz para onde é o caso de uso
// prepararEnvio; as permissões valem de novo no próprio Supabase (RLS).

import { Upload } from "tus-js-client";
import { deveCompactar } from "@/dominio/documento/documento";
import type { DestinoEnvio } from "@/dominio/documento/repositorio";
import { createClient } from "@/infra/supabase/client";

/** Recebe a fração concluída, de 0 a 1. */
type AoProgredir = (fracao: number) => void;
type Opcoes = { aoProgredir: AoProgredir; sinal: AbortSignal };

/** Tamanho fixo exigido pelo Supabase no envio em partes. Não mude. */
const PARTE = 6 * 1024 * 1024;

/** Esperas entre tentativas (ms): aguenta uns 3 minutos sem conexão. */
const TENTATIVAS = [0, 1000, 3000, 5000, 10000, 20000, 30000, 60000, 60000];

/** Conta os bytes que passam, sem alterá-los. */
function contador(total: number, aoProgredir: AoProgredir) {
  let lidos = 0;
  return new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(pedaco, saida) {
      lidos += pedaco.byteLength;
      if (total > 0) aoProgredir(Math.min(lidos / total, 1));
      saida.enqueue(pedaco);
    },
  });
}

/** Compacta (gzip) os arquivos que encolhem bem; os outros voltam como estão. */
export async function compactarSeValer(arquivo: File, { aoProgredir, sinal }: Opcoes) {
  // navegador antigo, sem CompressionStream: envia o original
  if (!deveCompactar(arquivo.name) || typeof CompressionStream === "undefined") {
    return { conteudo: arquivo as Blob, compactado: false };
  }
  const fluxo = arquivo
    .stream()
    .pipeThrough(contador(arquivo.size, aoProgredir), { signal: sinal })
    .pipeThrough(new CompressionStream("gzip"));
  return { conteudo: await new Response(fluxo).blob(), compactado: true };
}

export async function enviarDireto(destino: DestinoEnvio, conteudo: Blob, tipoMime: string, opcoes: Opcoes) {
  opcoes.sinal.throwIfAborted();
  if (destino.tipo === "partes") return enviarEmPartes(destino, conteudo, tipoMime, opcoes);

  // modo mock
  const resposta = await fetch(destino.endereco, { method: "PUT", body: conteudo, signal: opcoes.sinal });
  if (!resposta.ok) throw new Error(`Envio recusado (${resposta.status})`);
  opcoes.aoProgredir(1);
}

function enviarEmPartes(
  destino: Extract<DestinoEnvio, { tipo: "partes" }>,
  conteudo: Blob,
  tipoMime: string,
  { aoProgredir, sinal }: Opcoes,
) {
  const supabase = createClient();
  return new Promise<void>((resolver, rejeitar) => {
    const envio = new Upload(conteudo, {
      endpoint: destino.endereco,
      chunkSize: PARTE,
      retryDelays: TENTATIVAS,
      uploadDataDuringCreation: true,
      // cada envio tem um caminho novo: não há o que retomar depois de fechar a página
      storeFingerprintForResuming: false,
      metadata: { bucketName: destino.bucket, objectName: destino.caminho, contentType: tipoMime, cacheControl: "3600" },
      // a cada parte, a sessão atual: num envio longo, o token se renova no meio
      async onBeforeRequest(requisicao) {
        const { data } = await supabase.auth.getSession();
        requisicao.setHeader("Authorization", `Bearer ${data.session?.access_token ?? ""}`);
      },
      // o padrão da biblioteca desiste assim que a conexão cai; aqui, espera voltar
      onShouldRetry(erro) {
        const status = erro.originalResponse?.getStatus() ?? 0;
        return status < 400 || status >= 500 || status === 409 || status === 423;
      },
      onProgress: (enviados, total) => aoProgredir(enviados / total),
      onSuccess: () => resolver(),
      onError: rejeitar,
    });
    sinal.addEventListener("abort", () => {
      void envio.abort();
      rejeitar(sinal.reason);
    }, { once: true });
    envio.start();
  });
}

/** Baixa um arquivo compactado e entrega o original, com o nome original. */
export async function baixarDescompactado(url: string, nomeArquivo: string, aoProgredir: AoProgredir) {
  const resposta = await fetch(url);
  if (!resposta.ok || !resposta.body) throw new Error(`Download recusado (${resposta.status})`);
  // 0 = o servidor não informou: baixa sem mostrar a porcentagem
  const total = Number(resposta.headers.get("Content-Length"));
  const fluxo = resposta.body.pipeThrough(contador(total, aoProgredir)).pipeThrough(new DecompressionStream("gzip"));
  const endereco = URL.createObjectURL(await new Response(fluxo).blob());
  const link = document.createElement("a");
  link.href = endereco;
  link.download = nomeArquivo;
  link.click();
  // dá tempo de o navegador começar a salvar antes de liberar a memória
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
}
