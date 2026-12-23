import { ErroConflito, ErroValidacao } from "../compartilhado/erros";

/**
 * PASTA: organiza os documentos do projeto em árvore. paiId = null é a raiz.
 * As pastas não têm estado nem dono: quem controla o acesso é o documento
 * (pelo estado dele e pela equipe que o enviou).
 */
export type Pasta = {
  id: string;
  projetoId: string;
  paiId: string | null;
  nome: string;
};

/** Quem exclui pode não ver tudo o que está na pasta: a mensagem explica. */
export const PASTA_COM_CONTEUDO =
  "Só é possível excluir pastas vazias. Esta tem subpastas ou documentos, talvez Em progresso de outra equipe.";

// Barras confundiriam o caminho; o resto é livre (acentos, espaços…)
const CARACTERES_PROIBIDOS = /[\\/]/;

export function validarNomePasta(bruto: string): string {
  const nome = bruto.trim();
  if (nome.length < 1 || nome.length > 80) {
    throw new ErroValidacao("O nome da pasta deve ter entre 1 e 80 caracteres.");
  }
  if (CARACTERES_PROIBIDOS.test(nome)) {
    throw new ErroValidacao("O nome da pasta não pode ter barras (/ ou \\).");
  }
  return nome;
}

/** As pastas logo abaixo de paiId, em ordem alfabética. */
export function subpastas(pastas: Pasta[], paiId: string | null): Pasta[] {
  return pastas
    .filter((p) => p.paiId === paiId)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** A árvore em lista: cada pasta seguida das que estão dentro dela. */
export function pastasEmOrdem(pastas: Pasta[], paiId: string | null = null): Pasta[] {
  return subpastas(pastas, paiId).flatMap((p) => [p, ...pastasEmOrdem(pastas, p.id)]);
}

/** Da raiz até a pasta (inclusive), para montar a trilha de navegação. */
export function caminhoDaPasta(pastas: Pasta[], pastaId: string | null): Pasta[] {
  const caminho: Pasta[] = [];
  let atual = pastas.find((p) => p.id === pastaId);
  while (atual) {
    caminho.unshift(atual);
    atual = pastas.find((p) => p.id === atual!.paiId);
  }
  return caminho;
}

/** Regra: dentro da mesma pasta não há duas subpastas com o mesmo nome (sem diferenciar maiúsculas). */
export function garantirNomeLivre(pastas: Pasta[], paiId: string | null, nome: string, ignorarId?: string): void {
  const repetida = pastas.some(
    (p) => p.paiId === paiId && p.id !== ignorarId && p.nome.toLowerCase() === nome.toLowerCase(),
  );
  if (repetida) throw new ErroConflito(`Já existe uma pasta chamada "${nome}" aqui.`);
}
