// CATÁLOGO DE PERMISSÕES: as "peças" fixas com que os usuários montam papéis.
// Os usuários combinam estas permissões, mas não criam permissões novas.
// Deve ficar igual à tabela public.permissions (migration 0002).

export const CATALOGO = [
  { chave: "projeto.configurar", grupo: "Projeto", descricao: "Editar dados e configurações do projeto" },
  { chave: "membros.gerenciar", grupo: "Projeto", descricao: "Adicionar e remover membros e alterar seus papéis" },
  { chave: "documento.enviar", grupo: "Documentos", descricao: "Enviar documentos e novas revisões" },
  { chave: "documento.compartilhar", grupo: "Documentos", descricao: "Mover documentos de Em progresso para Compartilhado" },
  { chave: "documento.publicar", grupo: "Documentos", descricao: "Aprovar e publicar documentos" },
  { chave: "documento.ver_wip_outras_equipes", grupo: "Documentos", descricao: "Ver documentos em progresso de outras equipes" },
  { chave: "apontamento.criar", grupo: "Apontamentos", descricao: "Criar apontamentos e comentar" },
  { chave: "apontamento.atribuir", grupo: "Apontamentos", descricao: "Atribuir apontamentos e definir prazos" },
  { chave: "apontamento.encerrar", grupo: "Apontamentos", descricao: "Encerrar apontamentos" },
] as const;

export type Permissao = (typeof CATALOGO)[number]["chave"];

export const PERMISSOES: readonly Permissao[] = CATALOGO.map((p) => p.chave);

export function ehPermissao(valor: string): valor is Permissao {
  return (PERMISSOES as readonly string[]).includes(valor);
}

/** O catálogo agrupado, na ordem de exibição (para montar telas). */
export function catalogoPorGrupo() {
  const grupos = new Map<string, (typeof CATALOGO)[number][]>();
  for (const item of CATALOGO) {
    grupos.set(item.grupo, [...(grupos.get(item.grupo) ?? []), item]);
  }
  return [...grupos].map(([grupo, permissoes]) => ({ grupo, permissoes }));
}
