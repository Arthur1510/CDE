import { ErroConflito, ErroValidacao } from "../compartilhado/erros";
import type { Pessoa } from "../compartilhado/usuario";

/**
 * EQUIPE (task team, na ISO 19650): um grupo de membros do projeto que
 * produz documentos, por exemplo Arquitetura (ARQ) ou Estrutura (EST).
 * O código da equipe é o "originador" no código dos documentos que ela envia.
 */
export type Equipe = {
  id: string;
  projetoId: string;
  codigo: string;
  nome: string;
  membros: Pessoa[];
};

export type DadosEquipe = { codigo: string; nome: string };

// De 2 a 6 letras ou números, sem hífen: o hífen separa os campos do código do documento
const FORMATO_CODIGO = /^[A-Z0-9]{2,6}$/;

/** Normaliza e valida o código da equipe. Ex.: " arq " → "ARQ". */
export function normalizarCodigoEquipe(bruto: string): string {
  const codigo = bruto.trim().toUpperCase();
  if (!FORMATO_CODIGO.test(codigo)) {
    throw new ErroValidacao("O código da equipe deve ter de 2 a 6 letras ou números, sem espaços nem hífens (ex.: ARQ).");
  }
  return codigo;
}

export function validarNomeEquipe(bruto: string): string {
  const nome = bruto.trim();
  if (nome.length < 2 || nome.length > 80) {
    throw new ErroValidacao("O nome da equipe deve ter entre 2 e 80 caracteres.");
  }
  return nome;
}

export function validarDadosEquipe(entrada: { codigo: string; nome: string }): DadosEquipe {
  return { codigo: normalizarCodigoEquipe(entrada.codigo), nome: validarNomeEquipe(entrada.nome) };
}

export function ehMembroDaEquipe(equipe: Equipe, usuarioId: string): boolean {
  return equipe.membros.some((m) => m.usuarioId === usuarioId);
}

/** As equipes de que o usuário participa (uma pessoa pode estar em mais de uma). */
export function equipesDoUsuario(equipes: Equipe[], usuarioId: string): Equipe[] {
  return equipes.filter((e) => ehMembroDaEquipe(e, usuarioId));
}

/** Regra: só quem é membro do projeto pode entrar numa equipe dele, e uma vez só. */
export function garantirQuePodeEntrarNaEquipe(
  equipe: Equipe,
  membrosDoProjeto: Pessoa[],
  usuarioId: string,
): void {
  if (!membrosDoProjeto.some((m) => m.usuarioId === usuarioId)) {
    throw new ErroValidacao("Só membros do projeto podem entrar em uma equipe.");
  }
  if (ehMembroDaEquipe(equipe, usuarioId)) {
    throw new ErroConflito("Essa pessoa já faz parte da equipe.");
  }
}
