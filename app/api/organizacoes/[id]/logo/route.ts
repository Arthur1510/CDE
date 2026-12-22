// GET /api/organizacoes/<id>/logo?v=<versão>
// O logo da organização, para os membros dela (inclusive convidados).

import { lerLogo } from "@/aplicacao/organizacao/marca";
import { ErroNaoAutenticado, ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import { deps } from "@/infra/container";

export async function GET(_request: Request, ctx: RouteContext<"/api/organizacoes/[id]/logo">) {
  const { id } = await ctx.params;
  try {
    const logo = await lerLogo(await deps(), id);
    return new Response(logo.conteudo as BodyInit, {
      headers: {
        "Content-Type": logo.tipoMime,
        // a URL muda a cada logo novo (?v=), então pode ficar em cache
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
        // SVG pode ter script: aberto direto, ele roda sem nenhum poder
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (erro) {
    if (erro instanceof ErroNaoEncontrado) return new Response("Não encontrado", { status: 404 });
    if (erro instanceof ErroNaoAutenticado) return new Response("Faça login", { status: 401 });
    throw erro;
  }
}
