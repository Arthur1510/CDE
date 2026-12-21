// Erros do domínio. As camadas de fora (actions, páginas) decidem como
// mostrá-los; o domínio só diz O QUE deu errado, em linguagem do negócio.

export class ErroDominio extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = new.target.name;
  }
}

/** Dado de entrada inválido (código mal formatado, campo vazio…). */
export class ErroValidacao extends ErroDominio {}

/** O usuário não tem papel suficiente para a operação. */
export class ErroPermissao extends ErroDominio {}

/** O recurso não existe ou o usuário não pode vê-lo. */
export class ErroNaoEncontrado extends ErroDominio {}

/** Violaria uma regra de unicidade ou de consistência. */
export class ErroConflito extends ErroDominio {}

/** É preciso estar logado. */
export class ErroNaoAutenticado extends ErroDominio {
  constructor() {
    super("Você precisa estar logado.");
  }
}
