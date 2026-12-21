// Implementações FALSAS das portas, guardando tudo em memória.
// Imitam o que o banco faz por trigger (ex.: quem cria a organização vira
// admin e ganha os 3 papéis padrão), mas NÃO imitam o RLS: assim os testes
// provam que os casos de uso aplicam as regras sozinhos.

import type { Deps } from "@/aplicacao/dependencias";
import { ErroConflito, ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import type { Pessoa } from "@/dominio/compartilhado/usuario";
import type { Organizacao, PapelOrganizacao } from "@/dominio/organizacao/organizacao";
import type { Papel } from "@/dominio/permissao/papel";
import type { Projeto } from "@/dominio/projeto/projeto";

type Usuario = { id: string; email: string; nome: string | null };

export function criarMundoFalso(usuarios: Usuario[], usuarioLogadoId: string | null) {
  const organizacoes: Organizacao[] = [];
  const membrosOrg: { organizacaoId: string; usuarioId: string; papel: PapelOrganizacao }[] = [];
  const papeis: (Papel & { organizacaoId: string })[] = [];
  const projetos: Projeto[] = [];
  const membrosProjeto: { projetoId: string; usuarioId: string; papelId: string }[] = [];
  let logado = usuarioLogadoId;
  let seq = 0;
  const novoId = (prefixo: string) => `${prefixo}${++seq}`;

  const pessoa = (usuarioId: string): Pessoa => {
    const u = usuarios.find((x) => x.id === usuarioId)!;
    return { usuarioId: u.id, email: u.email, nome: u.nome };
  };
  const usuarioPorEmail = (email: string) => {
    const u = usuarios.find((x) => x.email === email);
    if (!u) throw new ErroNaoEncontrado(`Nenhum usuário cadastrado com o e-mail ${email}`);
    return u;
  };
  const papel = (id: string): Papel => {
    const { organizacaoId: _org, ...p } = papeis.find((x) => x.id === id)!;
    void _org;
    return p;
  };
  const papelSistema = (organizacaoId: string, chave: string) =>
    papeis.find((p) => p.organizacaoId === organizacaoId && p.chaveSistema === chave)!;

  const deps: Deps = {
    sessao: { usuarioAtualId: async () => logado },

    organizacoes: {
      async listarDoUsuario(usuarioId) {
        return membrosOrg
          .filter((m) => m.usuarioId === usuarioId)
          .map((m) => ({ ...organizacoes.find((o) => o.id === m.organizacaoId)!, meuPapel: m.papel }));
      },
      async buscarPorId(id) {
        return organizacoes.find((o) => o.id === id) ?? null;
      },
      async criar(nome) {
        const org = { id: novoId("org"), nome };
        organizacoes.push(org);
        // o que o trigger setup_new_organization faz no banco:
        membrosOrg.push({ organizacaoId: org.id, usuarioId: logado!, papel: "admin" });
        papeis.push(
          { organizacaoId: org.id, id: novoId("papel"), nome: "Administrador", descricao: null, chaveSistema: "administrador", permissoes: [] },
          { organizacaoId: org.id, id: novoId("papel"), nome: "Editor", descricao: null, chaveSistema: "editor", permissoes: ["documento.enviar", "apontamento.criar"] },
          { organizacaoId: org.id, id: novoId("papel"), nome: "Leitor", descricao: null, chaveSistema: "leitor", permissoes: ["apontamento.criar"] },
        );
        return org;
      },
      async listarMembros(organizacaoId) {
        return membrosOrg
          .filter((m) => m.organizacaoId === organizacaoId)
          .map((m) => ({ ...pessoa(m.usuarioId), papel: m.papel }));
      },
      async definirMembroPorEmail(organizacaoId, email, papelOrg) {
        const u = usuarioPorEmail(email);
        const existente = membrosOrg.find((m) => m.organizacaoId === organizacaoId && m.usuarioId === u.id);
        if (existente) existente.papel = papelOrg;
        else membrosOrg.push({ organizacaoId, usuarioId: u.id, papel: papelOrg });
      },
      async removerMembro(organizacaoId, usuarioId) {
        membrosOrg.splice(membrosOrg.findIndex((m) => m.organizacaoId === organizacaoId && m.usuarioId === usuarioId), 1);
        // trigger remove_from_org_projects:
        const projetosDaOrg = projetos.filter((p) => p.organizacaoId === organizacaoId).map((p) => p.id);
        for (let i = membrosProjeto.length - 1; i >= 0; i--) {
          const m = membrosProjeto[i];
          if (m.usuarioId === usuarioId && projetosDaOrg.includes(m.projetoId)) membrosProjeto.splice(i, 1);
        }
      },
    },

    papeis: {
      async listar(organizacaoId) {
        return papeis.filter((p) => p.organizacaoId === organizacaoId).map((p) => papel(p.id));
      },
      async salvar(organizacaoId, papelId, dados) {
        if (papeis.some((p) => p.organizacaoId === organizacaoId && p.nome === dados.nome && p.id !== papelId)) {
          throw new ErroConflito(`Já existe um papel chamado "${dados.nome}" nesta organização.`);
        }
        if (papelId) {
          Object.assign(papeis.find((p) => p.id === papelId)!, dados);
          return papelId;
        }
        const id = novoId("papel");
        papeis.push({ organizacaoId, id, chaveSistema: null, ...dados });
        return id;
      },
      async excluir(papelId) {
        if (membrosProjeto.some((m) => m.papelId === papelId)) {
          throw new ErroConflito("Este papel está atribuído a membros de algum projeto.");
        }
        papeis.splice(papeis.findIndex((p) => p.id === papelId), 1);
      },
    },

    projetos: {
      async listarDoUsuario(organizacaoId, usuarioId) {
        return membrosProjeto
          .filter((m) => m.usuarioId === usuarioId)
          .map((m) => ({ projeto: projetos.find((p) => p.id === m.projetoId)!, papelId: m.papelId }))
          .filter(({ projeto }) => projeto.organizacaoId === organizacaoId)
          .map(({ projeto, papelId }) => ({ ...projeto, meuPapel: papel(papelId) }));
      },
      async buscarPorId(id) {
        return projetos.find((p) => p.id === id) ?? null;
      },
      async criar(organizacaoId, dados) {
        if (projetos.some((p) => p.organizacaoId === organizacaoId && p.codigo === dados.codigo)) {
          throw new ErroConflito(`Já existe um projeto com o código ${dados.codigo} nesta organização.`);
        }
        const projeto = { id: novoId("proj"), organizacaoId, ...dados };
        projetos.push(projeto);
        // trigger add_creator_as_admin:
        membrosProjeto.push({ projetoId: projeto.id, usuarioId: logado!, papelId: papelSistema(organizacaoId, "administrador").id });
        return projeto;
      },
      async atualizar(id, dados) {
        Object.assign(projetos.find((p) => p.id === id)!, dados);
      },
    },

    membros: {
      async listar(projetoId) {
        return membrosProjeto
          .filter((m) => m.projetoId === projetoId)
          .map((m) => ({ ...pessoa(m.usuarioId), papel: papel(m.papelId) }));
      },
      async definirPorEmail(projetoId, email, papelId) {
        const u = usuarioPorEmail(email);
        const existente = membrosProjeto.find((m) => m.projetoId === projetoId && m.usuarioId === u.id);
        if (existente) existente.papelId = papelId;
        else membrosProjeto.push({ projetoId, usuarioId: u.id, papelId });
        // trigger check_project_member: quem não é da organização entra como convidado
        const orgId = projetos.find((p) => p.id === projetoId)!.organizacaoId;
        if (!membrosOrg.some((m) => m.organizacaoId === orgId && m.usuarioId === u.id)) {
          membrosOrg.push({ organizacaoId: orgId, usuarioId: u.id, papel: "convidado" });
        }
      },
      async remover(projetoId, usuarioId) {
        membrosProjeto.splice(membrosProjeto.findIndex((m) => m.projetoId === projetoId && m.usuarioId === usuarioId), 1);
      },
    },
  };

  return {
    deps,
    projetos,
    entrarComo: (id: string | null) => {
      logado = id;
    },
    papelSistema,
  };
}
