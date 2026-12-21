import { ErroDominio } from "@/dominio/compartilhado/erros";

// Estado que toda Server Action de formulário devolve para a tela.
export type EstadoForm = { erro: string | null };

export const estadoInicial: EstadoForm = { erro: null };

// Lê um campo de texto do formulário (sempre string).
export function campo(formData: FormData, nome: string): string {
  return String(formData.get(nome) ?? "");
}

// Lê todos os valores de um campo repetido (ex.: vários checkboxes com o mesmo name).
export function lista(formData: FormData, nome: string): string[] {
  return formData.getAll(nome).map(String);
}

/**
 * Converte um erro em mensagem para o usuário.
 * Erros do domínio já têm mensagem amigável; os inesperados são logados
 * no servidor e o usuário vê uma mensagem genérica (sem vazar detalhes).
 */
export function erroParaEstado(erro: unknown): EstadoForm {
  if (erro instanceof ErroDominio) return { erro: erro.message };
  console.error(erro);
  return { erro: "Ocorreu um erro inesperado. Tente novamente." };
}
