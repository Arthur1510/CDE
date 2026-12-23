// IDENTIDADE VISUAL PADRÃO DO CDE
//
// Tudo o que identifica a empresa dona desta instalação fica AQUI e em
// public/marca/. Para trocar de marca:
//   1. Substitua os arquivos de public/marca/ (mesmos nomes, ou ajuste os caminhos abaixo).
//   2. Edite os textos, as cores e as fontes deste arquivo.
// Nenhum outro arquivo do projeto deve ter nome, cor ou logo da empresa escritos à mão.
//
// Cada organização ainda pode personalizar nome, cor e logo pela tela "Marca"
// (salvo no banco). O que ela não definir vem deste padrão.
//
// Marca atual: WCC Participações (wccparticipacoes.com.br).

export type MarcaPadrao = {
  /** Nome completo da empresa: rodapé, tela de login, textos. */
  nome: string;
  /** Nome curto: usado onde há pouco espaço e no texto alternativo da logo. */
  nomeCurto: string;
  /** Nome do produto, mostrado ao lado da logo e na aba do navegador ("CDE · WCC"). */
  produto: string;
  logos: {
    /** Para fundos claros (barra do topo no tema claro). */
    sobreFundoClaro: string;
    /** Para fundos escuros (tema escuro, tela de login). */
    sobreFundoEscuro: string;
    /** Ícone quadrado: aba do navegador e menu recolhido. */
    icone: string;
  };
  /** Cores em hexadecimal (#rrggbb). */
  cores: {
    /** Cor principal: botões principais, links, item ativo do menu. */
    primaria: string;
    /** Cor de destaque, para chamar atenção sem competir com a principal. */
    destaque: string;
    /** Cor secundária da marca, para gráficos e detalhes. */
    secundaria: string;
    /** Fundo escuro da marca (tela de login, áreas de destaque). */
    fundoEscuro: string;
  };
  /** Fontes do Google Fonts. Os nomes precisam bater com as importações em app/fontes.ts. */
  fontes: {
    texto: string;
    titulos: string;
  };
};

export const MARCA_PADRAO: MarcaPadrao = {
  nome: "WCC Participações",
  nomeCurto: "WCC",
  produto: "CDE",
  logos: {
    sobreFundoClaro: "/marca/logo.png",
    sobreFundoEscuro: "/marca/logo-negativa.png",
    icone: "/marca/icone.png",
  },
  cores: {
    primaria: "#103663", // azul-marinho WCC
    destaque: "#28a8ff", // azul vivo dos botões do site
    secundaria: "#833ca3", // roxo
    fundoEscuro: "#0c3047",
  },
  fontes: {
    texto: "Inter",
    titulos: "Montserrat",
  },
};

/** Título da aba do navegador: "CDE · WCC". */
export const tituloDoApp = (marca: MarcaPadrao = MARCA_PADRAO) => `${marca.produto} · ${marca.nomeCurto}`;
