import { beforeEach, describe, expect, it } from "vitest";
import { pastasEmOrdem } from "@/dominio/documento/pasta";
import { ErroConflito, ErroNaoEncontrado, ErroPermissao, ErroValidacao } from "@/dominio/compartilhado/erros";
import { criarMundoFalso, enviarDocumento, enviarRevisao } from "@/testes/fakes";
import { adicionarMembroEquipe, criarEquipe, excluirEquipe } from "../equipe/casos-de-uso";
import { criarPapel } from "../permissao/casos-de-uso";
import { criarProjeto, definirMembro } from "../projeto/casos-de-uso";
import {
  avancarEstado,
  concluirEnvio,
  criarPasta,
  descartarEnvio,
  excluirPasta,
  linkDaRevisao,
  navegarDocumentos,
  obterDocumento,
  prepararEnvio,
  renomearPasta,
  resumoDocumentos,
} from "./casos-de-uso";

// Ana: administradora (não está em equipe nenhuma)
// Beto: editor, equipe ARQ · Carla: editora, equipe EST
// Davi: coordenador (publica e vê o WIP de todos) · Elisa: leitora
const ana = { id: "ana", email: "ana@x.com", nome: "Ana" };
const beto = { id: "beto", email: "beto@x.com", nome: "Beto" };
const carla = { id: "carla", email: "carla@x.com", nome: "Carla" };
const davi = { id: "davi", email: "davi@x.com", nome: "Davi" };
const elisa = { id: "elisa", email: "elisa@x.com", nome: "Elisa" };
const fora = { id: "fora", email: "fora@x.com", nome: null };

let mundo: ReturnType<typeof criarMundoFalso>;
let projetoId: string;
let arqId: string;
let estId: string;

const arquivo = (nome: string, texto = "conteúdo") => ({ nome, conteudo: new TextEncoder().encode(texto) });

beforeEach(async () => {
  mundo = criarMundoFalso([ana, beto, carla, davi, elisa, fora], "ana");
  const orgId = await mundo.novaOrganizacao("Construtora X");
  projetoId = (await criarProjeto(mundo.deps, orgId, { codigo: "AUR", nome: "Aurora" })).id;
  const editor = mundo.papelSistema(orgId, "editor").id;
  const leitor = mundo.papelSistema(orgId, "leitor").id;
  const coordenador = await criarPapel(mundo.deps, orgId, {
    nome: "Coordenador",
    permissoes: ["documento.publicar", "documento.ver_wip_outras_equipes"],
  });
  await definirMembro(mundo.deps, projetoId, { email: "beto@x.com", papelId: editor });
  await definirMembro(mundo.deps, projetoId, { email: "carla@x.com", papelId: editor });
  await definirMembro(mundo.deps, projetoId, { email: "davi@x.com", papelId: coordenador });
  await definirMembro(mundo.deps, projetoId, { email: "elisa@x.com", papelId: leitor });
  arqId = (await criarEquipe(mundo.deps, projetoId, { codigo: "ARQ", nome: "Arquitetura" })).id;
  estId = (await criarEquipe(mundo.deps, projetoId, { codigo: "EST", nome: "Estrutura" })).id;
  await adicionarMembroEquipe(mundo.deps, projetoId, arqId, "beto");
  await adicionarMembroEquipe(mundo.deps, projetoId, estId, "carla");
});

const como = (id: string) => mundo.entrarComo(id);
/** O conteúdo que o link temporário de uma revisão entrega. */
const lido = async (documentoId: string, numero: number) => {
  const { url } = await linkDaRevisao(mundo.deps, documentoId, numero, false);
  const caminho = new URL(url, "http://cde").searchParams.get("caminho")!;
  return new TextDecoder().decode((await mundo.arquivos.ler(caminho))!);
};
const nomesNaRaiz = async () => (await navegarDocumentos(mundo.deps, projetoId, null)).documentos.map((d) => d.nome);

describe("pastas", () => {
  it("cria subpastas, monta o caminho e lista em ordem alfabética", async () => {
    como("beto");
    const projeto = await criarPasta(mundo.deps, projetoId, { paiId: null, nome: " Projeto " });
    await criarPasta(mundo.deps, projetoId, { paiId: projeto.id, nome: "Estrutura" });
    const arq = await criarPasta(mundo.deps, projetoId, { paiId: projeto.id, nome: "Arquitetura" });

    const tela = await navegarDocumentos(mundo.deps, projetoId, arq.id);
    expect(tela.caminho.map((p) => p.nome)).toEqual(["Projeto", "Arquitetura"]);
    expect(pastasEmOrdem(tela.pastas).map((p) => p.nome)).toEqual(["Projeto", "Arquitetura", "Estrutura"]);
  });

  it("uma pasta aberta mostra também os documentos das pastas de dentro", async () => {
    como("beto");
    const mae = await criarPasta(mundo.deps, projetoId, { paiId: null, nome: "Projeto" });
    const filha = await criarPasta(mundo.deps, projetoId, { paiId: mae.id, nome: "Plantas" });
    const enviar = (pastaId: string | null, nome: string) =>
      enviarDocumento(mundo, projetoId, { pastaId, equipeId: arqId, arquivo: arquivo(nome) });
    await enviar(null, "solto.pdf");
    await enviar(mae.id, "na-mae.pdf");
    await enviar(filha.id, "na-filha.pdf");
    const nomes = async (id: string | null) =>
      (await navegarDocumentos(mundo.deps, projetoId, id)).documentos.map((d) => d.nome);
    expect(await nomes(null)).toEqual(["na-filha", "na-mae", "solto"]);
    expect(await nomes(mae.id)).toEqual(["na-filha", "na-mae"]);
    expect(await nomes(filha.id)).toEqual(["na-filha"]);
  });

  it("recusa nome repetido no mesmo lugar (sem diferenciar maiúsculas) e nomes com barra", async () => {
    await criarPasta(mundo.deps, projetoId, { paiId: null, nome: "Projeto" });
    await expect(criarPasta(mundo.deps, projetoId, { paiId: null, nome: "PROJETO" })).rejects.toThrow(ErroConflito);
    await expect(criarPasta(mundo.deps, projetoId, { paiId: null, nome: "a/b" })).rejects.toThrow(ErroValidacao);
  });

  it("quem não envia documentos não organiza pastas", async () => {
    como("elisa");
    await expect(criarPasta(mundo.deps, projetoId, { paiId: null, nome: "X" })).rejects.toThrow(ErroPermissao);
  });

  it("renomeia, e só exclui pasta vazia", async () => {
    const pasta = await criarPasta(mundo.deps, projetoId, { paiId: null, nome: "Plantas" });
    await renomearPasta(mundo.deps, projetoId, pasta.id, { nome: "Pranchas" });
    como("beto");
    await enviarDocumento(mundo, projetoId, { pastaId: pasta.id, equipeId: arqId, arquivo: arquivo("a.pdf") });
    como("ana");
    await expect(excluirPasta(mundo.deps, projetoId, pasta.id)).rejects.toThrow(ErroConflito);

    const vazia = await criarPasta(mundo.deps, projetoId, { paiId: null, nome: "Vazia" });
    await excluirPasta(mundo.deps, projetoId, vazia.id);
    expect((await navegarDocumentos(mundo.deps, projetoId, null)).pastas.map((p) => p.nome)).toEqual(["Pranchas"]);
  });

  it("pasta de outro projeto não é encontrada", async () => {
    const outro = (await criarProjeto(mundo.deps, (await mundo.deps.projetos.buscarPorId(projetoId))!.organizacaoId, { codigo: "OUT", nome: "Outro" })).id;
    const deFora = await criarPasta(mundo.deps, outro, { paiId: null, nome: "X" });
    await expect(navegarDocumentos(mundo.deps, projetoId, deFora.id)).rejects.toThrow(ErroNaoEncontrado);
  });
});

describe("envio de documentos", () => {
  it("o documento nasce Em progresso, na revisão 1, com o nome do arquivo sem extensão", async () => {
    como("beto");
    const doc = await enviarDocumento(mundo, projetoId, {
      pastaId: null,
      equipeId: arqId,
      arquivo: arquivo("C:\\fakepath\\planta-baixa.pdf"),
    });
    expect(doc).toMatchObject({ nome: "planta-baixa", estado: "wip", equipeId: arqId });
    expect(doc.revisoes).toHaveLength(1);
    expect(doc.revisoes[0]).toMatchObject({ numero: 1, nomeArquivo: "planta-baixa.pdf", enviadoPor: { usuarioId: "beto" } });
    // no armazenamento, um nome sem acentos/espaços dentro da pasta do projeto
    expect(mundo.arquivos.caminhos()[0]).toMatch(new RegExp(`^${projetoId}/[0-9a-f-]{36}\\.pdf$`));
  });

  it("só envia quem tem documento.enviar e é da equipe escolhida", async () => {
    como("beto");
    await expect(
      enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: estId, arquivo: arquivo("a.pdf") }),
    ).rejects.toThrow(ErroPermissao);
    como("elisa"); // leitora
    await expect(
      enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("a.pdf") }),
    ).rejects.toThrow(ErroPermissao);
    como("ana"); // administradora, mas fora das equipes
    await expect(
      enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("a.pdf") }),
    ).rejects.toThrow("equipe originadora");
    expect(mundo.arquivos.caminhos()).toHaveLength(0);
  });

  it("diz por que não posso enviar: falta equipe ou falta permissão", async () => {
    const impedimento = async (id: string) => {
      como(id);
      return (await navegarDocumentos(mundo.deps, projetoId, null)).impedimentoDeEnvio;
    };
    expect(await impedimento("beto")).toBeNull();
    expect(await impedimento("ana")).toBe("equipe");
    expect(await impedimento("elisa")).toBe("papel");
  });

  it("recusa arquivo vazio e nome repetido na pasta (aí o certo é revisão)", async () => {
    como("beto");
    await expect(
      enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("a.pdf", "") }),
    ).rejects.toThrow(ErroValidacao);
    await enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("Planta.pdf") });
    await expect(
      enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("planta.PDF") }),
    ).rejects.toThrow("nova revisão");
    expect(mundo.arquivos.caminhos()).toHaveLength(1);
  });

  it("equipe com documentos não pode ser excluída", async () => {
    como("beto");
    await enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("a.pdf") });
    como("ana");
    await expect(excluirEquipe(mundo.deps, projetoId, arqId)).rejects.toThrow(ErroConflito);
  });
});

describe("envio direto, passo a passo", () => {
  const MB = 1024 * 1024;
  const alvo = () => ({ tipo: "documento" as const, pastaId: null, equipeId: arqId });
  const guardar = (caminho: string, texto = "gz") => mundo.arquivos.salvar(caminho, new TextEncoder().encode(texto), "");
  beforeEach(() => como("beto"));

  it("IFC compactado: guarda o tamanho original e baixa como .gz", async () => {
    const modelo = { nome: "modelo.ifc", tamanho: 153 * MB };
    const { caminho } = await prepararEnvio(mundo.deps, projetoId, alvo(), modelo);
    await guardar(caminho);
    const doc = await concluirEnvio(mundo.deps, projetoId, alvo(), { ...modelo, caminho, compactado: true });
    expect(doc.revisoes[0]).toMatchObject({ tamanho: 153 * MB, compactado: true });
    const link = await linkDaRevisao(mundo.deps, doc.id, 1, false);
    expect(link).toMatchObject({ compactado: true, nomeArquivo: "modelo.ifc" });
    expect(link.url).toContain("baixarComo=modelo.ifc.gz");
  });

  it("só o IFC pode passar de 50 MB, até 500 MB", async () => {
    const preparar = (nome: string, tamanho: number) => prepararEnvio(mundo.deps, projetoId, alvo(), { nome, tamanho });
    await expect(preparar("planta.pdf", 51 * MB)).rejects.toThrow("50 MB");
    await expect(preparar("modelo.ifc", 501 * MB)).rejects.toThrow("500 MB");
    await expect(preparar("modelo.ifc", 499 * MB)).resolves.toBeDefined();
  });

  it("se o arquivo não chegou, nenhum documento é criado", async () => {
    const a = { nome: "a.pdf", tamanho: 10 };
    const { caminho } = await prepararEnvio(mundo.deps, projetoId, alvo(), a);
    await expect(concluirEnvio(mundo.deps, projetoId, alvo(), { ...a, caminho, compactado: false })).rejects.toThrow("não chegou");
    expect(await nomesNaRaiz()).toEqual([]);
  });

  it("confere as regras de novo ao concluir, e apaga o arquivo recusado", async () => {
    const a = { nome: "a.pdf", tamanho: 2 };
    const { caminho } = await prepararEnvio(mundo.deps, projetoId, alvo(), a);
    await guardar(caminho);
    como("elisa");
    await expect(concluirEnvio(mundo.deps, projetoId, alvo(), { ...a, caminho, compactado: false })).rejects.toThrow(ErroPermissao);
    expect(mundo.arquivos.caminhos()).toHaveLength(0);
  });

  it("recusa caminho de fora do projeto, e não apaga arquivo em uso", async () => {
    const doc = await enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("a.pdf") });
    const [emUso] = mundo.arquivos.caminhos();
    await expect(descartarEnvio(mundo.deps, projetoId, emUso)).rejects.toThrow(ErroConflito);
    await expect(
      concluirEnvio(mundo.deps, projetoId, alvo(), { nome: "b.pdf", tamanho: 1, caminho: emUso, compactado: false }),
    ).rejects.toThrow(ErroConflito);
    for (const caminho of ["outro/" + crypto.randomUUID(), `${projetoId}/../x`, `${projetoId}/planta.pdf`]) {
      await expect(descartarEnvio(mundo.deps, projetoId, caminho)).rejects.toThrow(ErroValidacao);
    }
    expect(await lido(doc.id, 1)).toBe("conteúdo");
  });

  it("descarta um envio cancelado", async () => {
    const { caminho } = await prepararEnvio(mundo.deps, projetoId, alvo(), { nome: "a.pdf", tamanho: 1 });
    await guardar(caminho);
    await descartarEnvio(mundo.deps, projetoId, caminho);
    expect(mundo.arquivos.caminhos()).toHaveLength(0);
  });
});

describe("visibilidade (ISO 19650)", () => {
  beforeEach(async () => {
    como("beto");
    await enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("planta.pdf") });
  });

  it("Em progresso: só a equipe originadora e quem tem documento.ver_wip_outras_equipes veem", async () => {
    como("beto");
    expect(await nomesNaRaiz()).toEqual(["planta"]);
    como("davi");
    expect(await nomesNaRaiz()).toEqual(["planta"]);
    como("carla");
    expect(await nomesNaRaiz()).toEqual([]);
    como("elisa");
    expect(await nomesNaRaiz()).toEqual([]);
  });

  it("quem não vê o documento recebe 'não encontrado' ao abrir ou baixar", async () => {
    como("beto");
    const [doc] = (await navegarDocumentos(mundo.deps, projetoId, null)).documentos;
    como("carla");
    await expect(obterDocumento(mundo.deps, projetoId, doc.id)).rejects.toThrow(ErroNaoEncontrado);
    await expect(linkDaRevisao(mundo.deps, doc.id, 1, false)).rejects.toThrow(ErroNaoEncontrado);
    como("fora"); // nem é do projeto
    await expect(linkDaRevisao(mundo.deps, doc.id, 1, false)).rejects.toThrow(ErroNaoEncontrado);
  });

  it("depois de compartilhado, todos do projeto veem e baixam", async () => {
    como("beto");
    const [doc] = (await navegarDocumentos(mundo.deps, projetoId, null)).documentos;
    await avancarEstado(mundo.deps, projetoId, doc.id);
    como("elisa");
    expect(await nomesNaRaiz()).toEqual(["planta"]);
    expect(await lido(doc.id, 1)).toBe("conteúdo");
  });
});

describe("estados e revisões", () => {
  let docId: string;
  beforeEach(async () => {
    como("beto");
    docId = (await enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("modelo.ifc", "v1") })).id;
  });

  it("Em progresso → Compartilhado (equipe com documento.compartilhar) → Publicado (documento.publicar)", async () => {
    como("davi"); // coordenador não compartilha o trabalho dos outros
    await expect(avancarEstado(mundo.deps, projetoId, docId)).rejects.toThrow(ErroPermissao);
    como("beto");
    expect(await avancarEstado(mundo.deps, projetoId, docId)).toBe("compartilhado");
    await expect(avancarEstado(mundo.deps, projetoId, docId)).rejects.toThrow(ErroPermissao); // editor não publica
    como("davi");
    expect(await avancarEstado(mundo.deps, projetoId, docId)).toBe("publicado");
    await expect(avancarEstado(mundo.deps, projetoId, docId)).rejects.toThrow("já está publicado");
  });

  it("a tela do documento diz o próximo passo e se posso dá-lo", async () => {
    como("beto");
    await avancarEstado(mundo.deps, projetoId, docId);
    expect((await obterDocumento(mundo.deps, projetoId, docId)).transicao).toMatchObject({ destino: "publicado", permitido: false });
    como("davi");
    const tela = await obterDocumento(mundo.deps, projetoId, docId);
    // a administradora também publica
    expect(tela.transicao?.quemPode.map((p) => p.nome).sort()).toEqual(["Ana", "Davi"]);
    expect(tela).toMatchObject({ formato: "ifc", visualizacao: "3d", possoEnviarRevisao: false });
    expect(tela.transicao).toMatchObject({ destino: "publicado", permitido: true });
  });

  it("revisão nova: mesmo tipo de arquivo, número seguinte, e o documento volta para Em progresso", async () => {
    como("beto");
    await avancarEstado(mundo.deps, projetoId, docId);
    await expect(enviarRevisao(mundo, projetoId, docId, arquivo("modelo.pdf"))).rejects.toThrow(".ifc");
    const r2 = await enviarRevisao(mundo, projetoId, docId, arquivo("modelo-v2.ifc", "v2"));
    expect(r2.numero).toBe(2);

    const tela = await obterDocumento(mundo.deps, projetoId, docId);
    expect(tela.documento.estado).toBe("wip");
    expect(tela.revisao.numero).toBe(2);
    expect(tela.ehRevisaoAtual).toBe(true);
    // a revisão antiga continua acessível
    const antiga = await obterDocumento(mundo.deps, projetoId, docId, 1);
    expect(antiga.ehRevisaoAtual).toBe(false);
    expect(await lido(docId, 1)).toBe("v1");
    await expect(obterDocumento(mundo.deps, projetoId, docId, 9)).rejects.toThrow(ErroNaoEncontrado);
  });

  it("só a equipe originadora envia revisões", async () => {
    como("beto");
    await avancarEstado(mundo.deps, projetoId, docId);
    como("carla");
    await expect(enviarRevisao(mundo, projetoId, docId, arquivo("modelo.ifc"))).rejects.toThrow(ErroPermissao);
  });
});

describe("resumo do projeto", () => {
  it("conta por estado só o que vejo, e lista o que espera pela minha ação", async () => {
    como("beto");
    const a = await enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("a.pdf") });
    await enviarDocumento(mundo, projetoId, { pastaId: null, equipeId: arqId, arquivo: arquivo("b.pdf") });
    await avancarEstado(mundo.deps, projetoId, a.id);

    const doBeto = await resumoDocumentos(mundo.deps, projetoId);
    expect(doBeto.porEstado).toEqual({ wip: 1, compartilhado: 1, publicado: 0 });
    expect(doBeto.aguardandoMinhaAcao.map((d) => d.nome)).toEqual(["b"]); // compartilhar o próprio WIP

    como("davi"); // coordenador: vê o WIP e publica o compartilhado
    expect((await resumoDocumentos(mundo.deps, projetoId)).aguardandoMinhaAcao.map((d) => d.nome)).toEqual(["a"]);
    como("elisa");
    const daElisa = await resumoDocumentos(mundo.deps, projetoId);
    expect(daElisa.total).toBe(1);
    expect(daElisa.aguardandoMinhaAcao).toEqual([]);
  });
});
