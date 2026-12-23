// ADAPTADOR EM MEMÓRIA: implementa todas as portas guardando os dados em listas.
// Serve para duas coisas:
//   * os testes dos casos de uso (testes/fakes.ts), sem banco nenhum;
//   * o modo mock do app (npm run dev:mock), com usuários de exemplo.
// Imita o que o Postgres faz por trigger e por FK em cascata (ex.: a organização
// nova ganha os 3 papéis padrão), mas NÃO imita o RLS:
// assim os testes provam que os casos de uso aplicam as regras sozinhos.

import { PASTA_COM_CONTEUDO } from "@/dominio/documento/pasta";
import type { Deps } from "@/aplicacao/dependencias";
import { ErroConflito, ErroNaoEncontrado } from "@/dominio/compartilhado/erros";
import type { Pessoa } from "@/dominio/compartilhado/usuario";
import type { Documento, Revisao } from "@/dominio/documento/documento";
import type { Pasta } from "@/dominio/documento/pasta";
import type { ArmazenamentoArquivos, ArmazenamentoDocumentos } from "@/dominio/documento/repositorio";
import type { Equipe } from "@/dominio/equipe/equipe";
import { MARCA_VAZIA, type Marca } from "@/dominio/organizacao/marca";
import type { Convite, Organizacao, PapelOrganizacao } from "@/dominio/organizacao/organizacao";
import type { Papel } from "@/dominio/permissao/papel";
import type { Projeto } from "@/dominio/projeto/projeto";

export type UsuarioEmMemoria = { id: string; email: string; nome: string | null };

/** Armazenamento de arquivos num Map (caminho → bytes). */
export function criarArmazenamentoEmMemoria(): ArmazenamentoArquivos & { caminhos: () => string[] } {
  const arquivos = new Map<string, Uint8Array>();
  return {
    async salvar(caminho, conteudo) {
      arquivos.set(caminho, conteudo);
    },
    async ler(caminho) {
      return arquivos.get(caminho) ?? null;
    },
    async remover(caminho) {
      arquivos.delete(caminho);
    },
    caminhos: () => [...arquivos.keys()],
  };
}

/** O mesmo Map, visto pela porta dos documentos: o navegador fala com /api/mock/arquivos. */
export function criarArmazenamentoDocumentosEmMemoria() {
  const memoria = criarArmazenamentoEmMemoria();
  const endereco = (caminho: string) => `/api/mock/arquivos?${new URLSearchParams({ caminho })}`;
  const documentos: ArmazenamentoDocumentos = {
    destinoDoEnvio: (caminho) => ({ tipo: "simples", endereco: endereco(caminho) }),
    tamanhoGuardado: async (caminho) => (await memoria.ler(caminho))?.byteLength ?? null,
    urlTemporaria: async (caminho, baixarComo) =>
      (await memoria.ler(caminho))
        ? endereco(caminho) + (baixarComo ? `&${new URLSearchParams({ baixarComo })}` : "")
        : null,
    remover: memoria.remover,
  };
  return { ...memoria, ...documentos };
}

export function criarBancoEmMemoria(usuarios: UsuarioEmMemoria[], idsDaCentral: string[] = []) {
  const organizacoes: (Organizacao & { criadaEm: string })[] = [];
  const convites: (Convite & { organizacaoId: string })[] = [];
  const membrosOrg: { organizacaoId: string; usuarioId: string; papel: PapelOrganizacao }[] = [];
  const papeis: (Papel & { organizacaoId: string })[] = [];
  const projetos: Projeto[] = [];
  const membrosProjeto: { projetoId: string; usuarioId: string; papelId: string }[] = [];
  const equipes: Omit<Equipe, "membros">[] = [];
  const membrosEquipe: { equipeId: string; projetoId: string; usuarioId: string }[] = [];
  const marcas = new Map<string, Marca>();
  const pastas: Pasta[] = [];
  const documentos: Omit<Documento, "revisoes">[] = [];
  const revisoes: (Omit<Revisao, "enviadoPor"> & { enviadoPorId: string })[] = [];
  const arquivos = criarArmazenamentoDocumentosEmMemoria();
  const logos = criarArmazenamentoEmMemoria();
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
  const organizacao = (id: string): Organizacao | null => {
    const org = organizacoes.find((o) => o.id === id);
    return org ? { id: org.id, nome: org.nome, suspensa: org.suspensa } : null;
  };
  // o que a função add_or_invite faz no banco:
  const adicionarOuConvidar = (organizacaoId: string, email: string, papelOrg: PapelOrganizacao) => {
    const u = usuarios.find((x) => x.email === email);
    if (!u) {
      const convite = convites.find((c) => c.organizacaoId === organizacaoId && c.email === email);
      if (convite) convite.papel = papelOrg;
      else convites.push({ id: novoId("convite"), organizacaoId, email, papel: papelOrg });
      return;
    }
    const existente = membrosOrg.find((m) => m.organizacaoId === organizacaoId && m.usuarioId === u.id);
    if (existente) existente.papel = papelOrg;
    else membrosOrg.push({ organizacaoId, usuarioId: u.id, papel: papelOrg });
  };
  const papel = (id: string): Papel => {
    const { organizacaoId: _org, ...p } = papeis.find((x) => x.id === id)!;
    void _org;
    return p;
  };
  const papelSistema = (organizacaoId: string, chave: string) =>
    papeis.find((p) => p.organizacaoId === organizacaoId && p.chaveSistema === chave)!;
  const remover = <T>(lista: T[], pred: (x: T) => boolean) => {
    for (let i = lista.length - 1; i >= 0; i--) if (pred(lista[i])) lista.splice(i, 1);
  };
  // FK em cascata no banco: quem sai do projeto sai das equipes dele
  const saiuDoProjeto = (projetoId: string, usuarioId: string) => {
    remover(membrosProjeto, (m) => m.projetoId === projetoId && m.usuarioId === usuarioId);
    remover(membrosEquipe, (m) => m.projetoId === projetoId && m.usuarioId === usuarioId);
  };

  const documentoCompleto = (d: Omit<Documento, "revisoes">): Documento => ({
    ...d,
    revisoes: revisoes
      .filter((r) => r.documentoId === d.id)
      .sort((a, b) => a.numero - b.numero)
      .map(({ enviadoPorId, ...r }) => ({ ...r, enviadoPor: pessoa(enviadoPorId) })),
  });
  const novaRevisao = (documentoId: string, dados: Parameters<Deps["documentos"]["adicionarRevisao"]>[1]) => {
    const numero = Math.max(0, ...revisoes.filter((r) => r.documentoId === documentoId).map((r) => r.numero)) + 1;
    const revisao = { id: novoId("rev"), documentoId, numero, enviadoEm: new Date().toISOString(), ...dados };
    revisoes.push(revisao);
    return revisao;
  };

  /** As portas vistas por um usuário: usuarioAtual diz quem está logado em cada chamada. */
  const depsPara = (usuarioAtual: () => string | null): Deps => ({
    sessao: { usuarioAtualId: async () => usuarioAtual() },

    central: {
      async souDaCentral() {
        return idsDaCentral.includes(usuarioAtual() ?? "");
      },
      async listarOrganizacoes() {
        return organizacoes
          .map((o) => {
            const membros = membrosOrg.filter((m) => m.organizacaoId === o.id);
            return {
              ...o,
              totalMembros: membros.length,
              administradores: membros.filter((m) => m.papel === "admin").map((m) => pessoa(m.usuarioId).email).sort(),
              administradoresConvidados: convites
                .filter((c) => c.organizacaoId === o.id && c.papel === "admin")
                .map((c) => c.email)
                .sort(),
            };
          })
          .sort((a, b) => a.nome.localeCompare(b.nome));
      },
      async criarOrganizacao(nome, emailAdmin) {
        const id = novoId("org");
        organizacoes.push({ id, nome, suspensa: false, criadaEm: new Date().toISOString() });
        // o que o trigger setup_new_organization faz no banco:
        papeis.push(
          { organizacaoId: id, id: novoId("papel"), nome: "Administrador", descricao: "Acesso total ao projeto. Sempre tem todas as permissões.", chaveSistema: "administrador", permissoes: [] },
          { organizacaoId: id, id: novoId("papel"), nome: "Editor", descricao: "Produz e envia documentos e trata apontamentos.", chaveSistema: "editor", permissoes: ["documento.enviar", "documento.compartilhar", "apontamento.criar", "apontamento.atribuir", "apontamento.encerrar"] },
          { organizacaoId: id, id: novoId("papel"), nome: "Leitor", descricao: "Consulta documentos e registra apontamentos.", chaveSistema: "leitor", permissoes: ["apontamento.criar"] },
        );
        adicionarOuConvidar(id, emailAdmin, "admin");
        return { id };
      },
      async definirPrimeiroAdmin(organizacaoId, email) {
        remover(convites, (c) => c.organizacaoId === organizacaoId && c.papel === "admin");
        adicionarOuConvidar(organizacaoId, email, "admin");
      },
      async definirSuspensao(organizacaoId, suspensa) {
        organizacoes.find((o) => o.id === organizacaoId)!.suspensa = suspensa;
      },
    },

    organizacoes: {
      async listarDoUsuario(usuarioId) {
        return membrosOrg
          .filter((m) => m.usuarioId === usuarioId)
          .map((m) => ({ ...organizacao(m.organizacaoId)!, meuPapel: m.papel }));
      },
      async buscarPorId(id) {
        return organizacao(id);
      },
      async listarMembros(organizacaoId) {
        return membrosOrg
          .filter((m) => m.organizacaoId === organizacaoId)
          .map((m) => ({ ...pessoa(m.usuarioId), papel: m.papel }));
      },
      async definirMembroPorEmail(organizacaoId, email, papelOrg) {
        adicionarOuConvidar(organizacaoId, email, papelOrg);
      },
      async listarConvites(organizacaoId) {
        return convites
          .filter((c) => c.organizacaoId === organizacaoId)
          .map(({ id, email, papel }) => ({ id, email, papel }));
      },
      async cancelarConvite(organizacaoId, conviteId) {
        remover(convites, (c) => c.organizacaoId === organizacaoId && c.id === conviteId);
      },
      async removerMembro(organizacaoId, usuarioId) {
        membrosOrg.splice(membrosOrg.findIndex((m) => m.organizacaoId === organizacaoId && m.usuarioId === usuarioId), 1);
        // trigger remove_from_org_projects:
        for (const p of projetos.filter((p) => p.organizacaoId === organizacaoId)) saiuDoProjeto(p.id, usuarioId);
      },
      async obterMarca(organizacaoId) {
        return marcas.get(organizacaoId) ?? MARCA_VAZIA;
      },
      async salvarMarca(organizacaoId, marca) {
        marcas.set(organizacaoId, marca);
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
        membrosProjeto.push({ projetoId: projeto.id, usuarioId: usuarioAtual()!, papelId: papelSistema(organizacaoId, "administrador").id });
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
        saiuDoProjeto(projetoId, usuarioId);
      },
    },

    equipes: {
      async listar(projetoId) {
        return equipes
          .filter((e) => e.projetoId === projetoId)
          .sort((a, b) => a.codigo.localeCompare(b.codigo))
          .map((e) => ({
            ...e,
            membros: membrosEquipe.filter((m) => m.equipeId === e.id).map((m) => pessoa(m.usuarioId)),
          }));
      },
      async criar(projetoId, dados) {
        if (equipes.some((e) => e.projetoId === projetoId && e.codigo === dados.codigo)) {
          throw new ErroConflito(`Já existe uma equipe com o código ${dados.codigo} neste projeto.`);
        }
        const equipe = { id: novoId("equipe"), projetoId, ...dados };
        equipes.push(equipe);
        return { ...equipe, membros: [] };
      },
      async renomear(equipeId, nome) {
        equipes.find((e) => e.id === equipeId)!.nome = nome;
      },
      async excluir(equipeId) {
        // FK sem cascata no banco: a equipe é a originadora dos documentos
        if (documentos.some((d) => d.equipeId === equipeId)) {
          throw new ErroConflito("Esta equipe já tem documentos e não pode ser excluída.");
        }
        remover(equipes, (e) => e.id === equipeId);
        remover(membrosEquipe, (m) => m.equipeId === equipeId);
      },
      async adicionarMembro(projetoId, equipeId, usuarioId) {
        membrosEquipe.push({ equipeId, projetoId, usuarioId });
      },
      async removerMembro(equipeId, usuarioId) {
        remover(membrosEquipe, (m) => m.equipeId === equipeId && m.usuarioId === usuarioId);
      },
    },

    pastas: {
      async listar(projetoId) {
        return pastas.filter((p) => p.projetoId === projetoId).map((p) => ({ ...p }));
      },
      async criar(projetoId, paiId, nome) {
        if (pastas.some((p) => p.projetoId === projetoId && p.paiId === paiId && p.nome.toLowerCase() === nome.toLowerCase())) {
          throw new ErroConflito(`Já existe uma pasta chamada "${nome}" aqui.`);
        }
        const pasta = { id: novoId("pasta"), projetoId, paiId, nome };
        pastas.push(pasta);
        return { ...pasta };
      },
      async renomear(pastaId, nome) {
        pastas.find((p) => p.id === pastaId)!.nome = nome;
      },
      async excluir(pastaId) {
        if (pastas.some((p) => p.paiId === pastaId) || documentos.some((d) => d.pastaId === pastaId)) {
          throw new ErroConflito(PASTA_COM_CONTEUDO);
        }
        remover(pastas, (p) => p.id === pastaId);
      },
    },

    documentos: {
      async listar(projetoId) {
        return documentos.filter((d) => d.projetoId === projetoId).map(documentoCompleto);
      },
      async buscarPorId(documentoId) {
        const documento = documentos.find((d) => d.id === documentoId);
        return documento ? documentoCompleto(documento) : null;
      },
      async criar(dados, revisao) {
        const documento = { id: novoId("doc"), estado: "wip" as const, ...dados };
        documentos.push(documento);
        novaRevisao(documento.id, revisao);
        return documentoCompleto(documento);
      },
      async adicionarRevisao(documentoId, dados) {
        const { enviadoPorId, ...revisao } = novaRevisao(documentoId, dados);
        documentos.find((d) => d.id === documentoId)!.estado = "wip";
        return { ...revisao, enviadoPor: pessoa(enviadoPorId) };
      },
      async mudarEstado(documentoId, estado) {
        documentos.find((d) => d.id === documentoId)!.estado = estado;
      },
    },

    arquivos,
    logos,
  });

  return { depsPara, usuarios, projetos, papelSistema, arquivos, logos };
}
