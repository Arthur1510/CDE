import { ErroConflito, ErroValidacao } from "../compartilhado/erros";
import { ehPermissao, PERMISSOES, type Permissao } from "./catalogo";

/** Os 3 papéis criados automaticamente com cada organização. */
export type ChaveSistema = "administrador" | "editor" | "leitor";

/**
 * Um papel é um conjunto nomeado de permissões, definido pela organização.
 * Ex.: "Coordenador BIM" = membros.gerenciar + documento.publicar.
 */
export type Papel = {
  id: string;
  nome: string;
  descricao: string | null;
  chaveSistema: ChaveSistema | null;
  permissoes: Permissao[];
};

export type DadosPapel = {
  nome: string;
  descricao: string | null;
  permissoes: Permissao[];
};

export function ehAdministrador(papel: Pick<Papel, "chaveSistema">): boolean {
  return papel.chaveSistema === "administrador";
}

/** O Administrador tem todas as permissões, inclusive as que forem criadas no futuro. */
export function permissoesEfetivas(papel: Papel): readonly Permissao[] {
  return ehAdministrador(papel) ? PERMISSOES : papel.permissoes;
}

export function temPermissao(papel: Papel | null, permissao: Permissao): boolean {
  return papel !== null && permissoesEfetivas(papel).includes(permissao);
}

export function validarDadosPapel(entrada: {
  nome: string;
  descricao?: string | null;
  permissoes: string[];
}): DadosPapel {
  const nome = entrada.nome.trim();
  if (nome.length < 2 || nome.length > 60) {
    throw new ErroValidacao("O nome do papel deve ter entre 2 e 60 caracteres.");
  }

  const desconhecidas = entrada.permissoes.filter((p) => !ehPermissao(p));
  if (desconhecidas.length) {
    throw new ErroValidacao(`Permissões inexistentes: ${desconhecidas.join(", ")}.`);
  }

  return {
    nome,
    descricao: entrada.descricao?.trim() || null,
    // sem repetições e na ordem do catálogo
    permissoes: PERMISSOES.filter((p) => entrada.permissoes.includes(p)),
  };
}

export function garantirPapelEditavel(papel: Papel): void {
  if (ehAdministrador(papel)) {
    throw new ErroConflito(
      "O papel Administrador sempre tem todas as permissões e não pode ser alterado.",
    );
  }
}

export function garantirPapelExcluivel(papel: Papel): void {
  if (papel.chaveSistema) {
    throw new ErroConflito(
      "Os papéis padrão (Administrador, Editor e Leitor) não podem ser excluídos.",
    );
  }
}
