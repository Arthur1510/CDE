import { ErroValidacao } from "./erros";

/** Dados básicos de uma pessoa, como aparecem em listas de membros. */
export type Pessoa = {
  usuarioId: string;
  email: string;
  nome: string | null;
};

/** Nome para exibir: o nome, se houver; senão, o e-mail. */
export function nomeDeExibicao(pessoa: Pessoa): string {
  return pessoa.nome || pessoa.email;
}

export function normalizarEmail(bruto: string): string {
  const email = bruto.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErroValidacao("Informe um e-mail válido.");
  }
  return email;
}
