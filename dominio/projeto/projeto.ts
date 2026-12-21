import { ErroValidacao } from "../compartilhado/erros";
import type { Papel } from "../permissao/papel";

export type Projeto = {
  id: string;
  organizacaoId: string;
  codigo: string;
  nome: string;
  descricao: string | null;
};

export type ProjetoComPapel = Projeto & { meuPapel: Papel };

export type DadosProjeto = {
  nome: string;
  descricao: string | null;
};

export type DadosNovoProjeto = DadosProjeto & { codigo: string };

// Blocos de letras/números separados por hífen: EDF01, WCC-47-ALT
const FORMATO_CODIGO = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;

/** Normaliza e valida o código do projeto. Ex.: " wcc-47-alt " → "WCC-47-ALT". */
export function normalizarCodigo(bruto: string): string {
  const codigo = bruto.trim().toUpperCase();
  if (codigo.length < 2 || codigo.length > 20 || !FORMATO_CODIGO.test(codigo)) {
    throw new ErroValidacao(
      "O código deve ter de 2 a 20 caracteres: letras e números, podendo separar blocos com hífen (ex.: WCC-47-ALT).",
    );
  }
  return codigo;
}

/** Valida nome e descrição. Descrição vazia vira null. */
export function validarDadosProjeto(entrada: {
  nome: string;
  descricao?: string | null;
}): DadosProjeto {
  const nome = entrada.nome.trim();
  if (!nome) throw new ErroValidacao("Informe o nome do projeto.");
  if (nome.length > 120) throw new ErroValidacao("O nome pode ter no máximo 120 caracteres.");

  const descricao = entrada.descricao?.trim() || null;
  return { nome, descricao };
}

export function validarNovoProjeto(entrada: {
  codigo: string;
  nome: string;
  descricao?: string | null;
}): DadosNovoProjeto {
  return { codigo: normalizarCodigo(entrada.codigo), ...validarDadosProjeto(entrada) };
}
