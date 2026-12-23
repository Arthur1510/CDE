import "server-only";
import { cookies } from "next/headers";
import { souDaCentral } from "@/aplicacao/central/casos-de-uso";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import { deps } from "@/infra/container";
import { COOKIE_USUARIO_MOCK, modoMock, usuarioMock } from "@/infra/memoria/mock";
import { createClient } from "@/infra/supabase/server";

export type UsuarioDaCasca = { nome: string; email: string; mock: boolean; central: boolean };

/** Quem está logado, para o menu do usuário (só exibição, não é checagem de permissão). */
export async function usuarioAtual(): Promise<UsuarioDaCasca | null> {
  if (modoMock) {
    const usuario = usuarioMock((await cookies()).get(COOKIE_USUARIO_MOCK)?.value);
    if (!usuario) return null;
    const central = await souDaCentral(await deps());
    return { nome: usuario.nome ?? usuario.email, email: usuario.email, mock: true, central };
  }
  const { data } = await (await createClient()).auth.getClaims();
  if (!data) return null;
  const { sub, email = "", user_metadata: dados } = data.claims;
  const nome = typeof dados?.full_name === "string" ? dados.full_name : null;
  const central = await souDaCentral(await deps());
  return { nome: nomeDeExibicao({ usuarioId: sub, email, nome }), email, mock: false, central };
}
