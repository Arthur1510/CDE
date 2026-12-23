// GET /api/documentos/<id>/revisoes/<n>[?baixar=1][?link=1]
// Confere se a pessoa pode ver a revisão e a leva ao arquivo no armazenamento,
// por um link que vale poucos minutos. O arquivo não passa por aqui.
// Com ?link=1, devolve o link em JSON (para o navegador descompactar).

import { linkDaRevisao } from "@/aplicacao/documento/casos-de-uso";
import { ErroNaoAutenticado, ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";

// o link é pessoal e vence: nunca guardar em cache
const SEM_CACHE = { "Cache-Control": "no-store" };

export async function GET(request: Request, ctx: RouteContext<"/api/documentos/[documentoId]/revisoes/[numero]">) {
  const { documentoId, numero } = await ctx.params;
  const opcoes = new URL(request.url).searchParams;
  try {
    const link = await linkDaRevisao(await deps(), documentoId, Number(numero), opcoes.has("baixar"));
    if (opcoes.has("link")) return Response.json(link, { headers: SEM_CACHE });
    return new Response(null, { status: 307, headers: { ...SEM_CACHE, Location: link.url } });
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) return new Response("Não encontrado", { status: 404 });
    if (erro instanceof ErroNaoAutenticado) return new Response("Faça login", { status: 401 });
    throw erro;
  }
}
