import { ErroValidacao } from "../compartilhado/erros";

/**
 * MARCA da organização (white-label): o nome, a cor e o logo que aparecem
 * no topo do app para quem está nos projetos dela. Campos null = padrão do CDE.
 */
export type Marca = {
  nome: string | null;
  /** Cor principal em hexadecimal (#1a73e8). Botões, links e itens ativos usam esta cor. */
  corPrimaria: string | null;
  /** Logo enviado (caminho no armazenamento) e o tipo do arquivo. */
  logo: { caminho: string; tipoMime: string } | null;
};

export const MARCA_VAZIA: Marca = { nome: null, corPrimaria: null, logo: null };

/**
 * O padrão da instalação (o que vale quando a organização não personalizou).
 * Vem de fora do domínio (config/marca.ts): o domínio não conhece a empresa.
 */
export type PadraoMarca = { nome: string; corPrimaria: string; logoUrl: string };

/** O que a tela usa: a marca já resolvida, com os padrões aplicados. */
export type MarcaExibida = {
  nome: string;
  corPrimaria: string;
  /** Cor do texto sobre a cor principal (preto ou branco, o que contrastar mais). */
  corTextoPrimaria: string;
  logoUrl: string;
  /** true quando a organização definiu algo (nome, cor ou logo) próprio. */
  personalizada: boolean;
};

const FORMATO_COR = /^#[0-9a-f]{6}$/;

export function validarDadosMarca(entrada: { nome?: string | null; corPrimaria?: string | null }) {
  const nome = entrada.nome?.trim() || null;
  if (nome && nome.length > 40) throw new ErroValidacao("O nome da marca pode ter no máximo 40 caracteres.");

  const cor = entrada.corPrimaria?.trim().toLowerCase() || null;
  if (cor && !FORMATO_COR.test(cor)) {
    throw new ErroValidacao("A cor deve estar no formato hexadecimal, por exemplo #1a73e8.");
  }
  return { nome, corPrimaria: cor };
}

// LOGO -------------------------------------------------------------------

export const TAMANHO_MAXIMO_LOGO = 512 * 1024;

const TIPOS_LOGO: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

/** Valida o logo e devolve o tipo MIME pela extensão (não pelo que o navegador disse). */
export function validarLogo(arquivo: { nome: string; tamanho: number }): string {
  const ext = arquivo.nome.slice(arquivo.nome.lastIndexOf(".") + 1).toLowerCase();
  const tipo = TIPOS_LOGO[ext];
  if (!tipo) throw new ErroValidacao("O logo deve ser PNG, JPG, WEBP ou SVG.");
  if (arquivo.tamanho === 0) throw new ErroValidacao("O arquivo do logo está vazio.");
  if (arquivo.tamanho > TAMANHO_MAXIMO_LOGO) throw new ErroValidacao("O logo pode ter no máximo 512 KB.");
  return tipo;
}

// CORES --------------------------------------------------------------------

/** Luminância relativa (WCAG) de uma cor #rrggbb. */
function luminancia(hex: string): number {
  const canal = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

/** Preto ou branco, o que tiver mais contraste com a cor de fundo. */
export function corDeTextoSobre(hex: string): "#000000" | "#ffffff" {
  const l = luminancia(hex);
  const contrasteBranco = 1.05 / (l + 0.05);
  const contrastePreto = (l + 0.05) / 0.05;
  return contrastePreto >= contrasteBranco ? "#000000" : "#ffffff";
}

/** A marca da organização sobre o padrão da instalação: o que ela não definiu vem do padrão. */
export function exibirMarca(marca: Marca, logoUrl: string | null, padrao: PadraoMarca): MarcaExibida {
  const corPrimaria = marca.corPrimaria ?? padrao.corPrimaria;
  return {
    nome: marca.nome ?? padrao.nome,
    corPrimaria,
    corTextoPrimaria: corDeTextoSobre(corPrimaria),
    logoUrl: marca.logo && logoUrl ? logoUrl : padrao.logoUrl,
    personalizada: Boolean(marca.nome || marca.corPrimaria || marca.logo),
  };
}
