// Mundo falso dos testes: o banco em memória (infra/memoria) com um
// "usuário logado" que o teste troca com entrarComo().

import { criarOrganizacao } from "@/aplicacao/central/casos-de-uso";
import { criarBancoEmMemoria, type UsuarioEmMemoria } from "@/infra/memoria/banco";

/** Envio completo de um arquivo, como o navegador faria. */
export { enviarDocumento, enviarRevisao } from "@/infra/memoria/envio";

const CENTRAL: UsuarioEmMemoria = { id: "central", email: "central@cde.com", nome: "Central" };

export function criarMundoFalso(usuarios: UsuarioEmMemoria[], usuarioLogadoId: string | null) {
  const banco = criarBancoEmMemoria([...usuarios, CENTRAL], [CENTRAL.id]);
  let logado = usuarioLogadoId;

  return {
    deps: banco.depsPara(() => logado),
    projetos: banco.projetos,
    papelSistema: banco.papelSistema,
    arquivos: banco.arquivos,
    logos: banco.logos,
    /** A Central cria a organização, com a pessoa logada como administradora. */
    novaOrganizacao: async (nome: string) => {
      const admin = usuarios.find((u) => u.id === logado)!;
      return (await criarOrganizacao(banco.depsPara(() => CENTRAL.id), { nome, emailAdmin: admin.email })).id;
    },
    entrarComo: (id: string | null) => {
      logado = id;
    },
  };
}
