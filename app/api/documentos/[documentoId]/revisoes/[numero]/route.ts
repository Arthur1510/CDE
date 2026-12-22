// GET /api/documentos/<id>/revisoes/<n>[?baixar=1]
// Entrega o arquivo de uma revisão a quem pode vê-la (o caso de uso confere).
// Abrir no navegador (inline) ou baixar (?baixar=1).

import { lerArquivoDaRevisao } from "@/aplicacao/documento/casos-de-uso";
import { ErroNaoAutenticado, ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";

export async function GET(request: Request, ctx: RouteContext<"/api/documentos/[documentoId]/revisoes/[numero]">) {
  const { documentoId, numero } = await ctx.params;
  try {
    const arquivo = await lerArquivoDaRevisao(await deps(), documentoId, Number(numero));
    const baixar = new URL(request.url).searchParams.has("baixar");
    // nome com acentos: filename* (RFC 5987); filename simples para navegadores antigos
    const nomeAscii = arquivo.nomeArquivo.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/"/g, "");
    return new Response(arquivo.conteudo as BodyInit, {
      headers: {
        "Content-Type": arquivo.tipoMime,
        "Content-Length": String(arquivo.conteudo.byteLength),
        "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename="${nomeAscii}"; filename*=UTF-8''${encodeURIComponent(arquivo.nomeArquivo)}`,
        // quem pode ver muda com o estado do documento: sempre revalidar
        "Cache-Control": "private, no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) return new Response("Não encontrado", { status: 404 });
    if (erro instanceof ErroNaoAutenticado) return new Response("Faça login", { status: 401 });
    throw erro;
  }
}
