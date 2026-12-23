// O que aparece no menu lateral em cada lugar do app. Só entram telas que
// existem: módulo novo ganha a sua linha aqui quando a tela ficar pronta.

import type { ContextoNavegacao } from "@/aplicacao/navegacao/casos-de-uso";

export type ItemMenu = {
  rotulo: string;
  href: string;
  /** Nome no Modus Icons 2.0. */
  icone: string;
  /** Marcado só nesta URL exata; sem isto, também nas páginas abaixo dela. */
  exato?: boolean;
};

export type SecaoMenu = { titulo: string | null; itens: ItemMenu[] };

export function secoesDoMenu({ organizacao, projeto }: ContextoNavegacao, central: boolean): SecaoMenu[] {
  const secoes: SecaoMenu[] = [
    { titulo: null, itens: [{ rotulo: "Organizações", href: "/organizacoes", icone: "buildings", exato: true }] },
  ];
  if (central) secoes[0].itens.push({ rotulo: "Central de acesso", href: "/central", icone: "key" });
  if (organizacao) {
    const base = `/organizacoes/${organizacao.id}`;
    secoes.push({
      titulo: organizacao.nome,
      itens: [
        { rotulo: "Projetos", href: base, icone: "squares-four", exato: true },
        { rotulo: "Papéis", href: `${base}/papeis`, icone: "shield-check" },
        { rotulo: "Marca", href: `${base}/marca`, icone: "palette" },
      ],
    });
  }
  if (projeto) {
    const base = `/projetos/${projeto.id}`;
    secoes.push({
      titulo: `${projeto.codigo} · ${projeto.nome}`,
      itens: [
        { rotulo: "Visão geral", href: base, icone: "house", exato: true },
        { rotulo: "Documentos", href: `${base}/documentos`, icone: "folder" },
      ],
    });
  }
  return secoes;
}

export const estaAtivo = (item: ItemMenu, caminho: string) =>
  caminho === item.href || (!item.exato && caminho.startsWith(`${item.href}/`));
