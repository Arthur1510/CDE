import "server-only";
import { cookies } from "next/headers";
import { nomeDeExibicao } from "@/dominio/compartilhado/usuario";
import { COOKIE_USUARIO_MOCK, modoMock, usuarioMock } from "@/infra/memoria/mock";
import { createClient } from "@/infra/supabase/server";

export type UsuarioDaCasca = { nome: string; email: string; mock: boolean };

/** Quem está logado, para o menu do usuário (só exibição, não é checagem de permissão). */
export async function usuarioAtual(): Promise<UsuarioDaCasca | null> {
  if (modoMock) {
    const usuario = usuarioMock((await cookies()).get(COOKIE_USUARIO_MOCK)?.value);
    return usuario && { nome: usuario.nome ?? usuario.email, email: usuario.email, mock: true };
  }
  const { data } = await (await createClient()).auth.getClaims();
  if (!data) return null;
  const { sub, email = "", user_metadata: dados } = data.claims;
  const nome = typeof dados?.nome === "string" ? dados.nome : null;
  return { nome: nomeDeExibicao({ usuarioId: sub, email, nome }), email, mock: false };
}
