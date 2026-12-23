import type { ContextoNavegacao } from "@/aplicacao/navegacao/casos-de-uso";
import { ErroDominio } from "@/dominio/compartilhado/erros";
import { DefinirContexto } from "./contexto";

/**
 * Busca o contexto do menu no servidor. Se a pessoa não tem acesso, o menu só
 * fica sem a seção: quem mostra o 404 é a página.
 */
export async function ContextoDoServidor({ buscar }: { buscar: () => Promise<ContextoNavegacao> }) {
  let contexto: ContextoNavegacao;
  try {
    contexto = await buscar();
  } catch (erro) {
    if (erro instanceof ErroDominio) return null;
    throw erro;
  }
  return <DefinirContexto contexto={contexto} />;
}
