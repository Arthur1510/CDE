// SÓ NO MODO MOCK: faz o papel do Supabase Storage para o navegador.
//   PUT ?caminho=…              guarda o arquivo na memória
//   GET ?caminho=…[&baixarComo] entrega o arquivo
// O caminho é aleatório e vem dos casos de uso, que já conferiram as permissões.

import type { NextRequest } from "next/server";
import { tipoMimeSeguro } from "@/dominio/documento/documento";
import { bancoMock, COOKIE_USUARIO_MOCK, modoMock } from "@/infra/memoria/mock";

function caminhoPedido(request: NextRequest): string | null {
  if (!modoMock || !request.cookies.has(COOKIE_USUARIO_MOCK)) return null;
  return request.nextUrl.searchParams.get("caminho");
}

export async function PUT(request: NextRequest) {
  const caminho = caminhoPedido(request);
  if (!caminho) return new Response(null, { status: 404 });
  const { arquivos } = await bancoMock();
  await arquivos.salvar(caminho, new Uint8Array(await request.arrayBuffer()), "");
  return new Response(null, { status: 204 });
}

export async function GET(request: NextRequest) {
  const caminho = caminhoPedido(request);
  const conteudo = caminho && (await (await bancoMock()).arquivos.ler(caminho));
  if (!caminho || !conteudo) return new Response("Não encontrado", { status: 404 });
  const nome = request.nextUrl.searchParams.get("baixarComo");
  return new Response(conteudo as BodyInit, {
    headers: {
      "Content-Type": tipoMimeSeguro(caminho),
      "Content-Length": String(conteudo.byteLength),
      "Content-Disposition": nome ? `attachment; filename*=UTF-8''${encodeURIComponent(nome)}` : "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
