// Mundo falso dos testes: o banco em memória (infra/memoria) com um
// "usuário logado" que o teste troca com entrarComo().

import { criarBancoEmMemoria, type UsuarioEmMemoria } from "@/infra/memoria/banco";

export function criarMundoFalso(usuarios: UsuarioEmMemoria[], usuarioLogadoId: string | null) {
  const banco = criarBancoEmMemoria(usuarios);
  let logado = usuarioLogadoId;

  return {
    deps: banco.depsPara(() => logado),
    projetos: banco.projetos,
    papelSistema: banco.papelSistema,
    arquivos: banco.arquivos,
    logos: banco.logos,
    entrarComo: (id: string | null) => {
      logado = id;
    },
  };
}
