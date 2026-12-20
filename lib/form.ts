// Estado que toda Server Action de formulário devolve para a tela.
export type EstadoForm = { erro: string | null };

export const estadoInicial: EstadoForm = { erro: null };

// Lê um campo de texto do formulário (sempre string, sem espaços nas pontas).
export function campo(formData: FormData, nome: string): string {
  return String(formData.get(nome) ?? "").trim();
}
