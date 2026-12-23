// Faz o papel do NAVEGADOR no envio de um arquivo, para a semente e os testes:
// prepara, guarda os bytes na memória e conclui, passando pelas mesmas regras.

import type { Deps } from "@/aplicacao/dependencias";
import { concluirEnvio, prepararEnvio, type AlvoDoEnvio } from "@/aplicacao/documento/casos-de-uso";
import { revisaoAtual, tipoMimeSeguro } from "@/dominio/documento/documento";
import type { ArmazenamentoArquivos } from "@/dominio/documento/repositorio";

type Arquivo = { nome: string; conteudo: Uint8Array };
type Memoria = { deps: Deps; arquivos: Pick<ArmazenamentoArquivos, "salvar"> };

async function enviar({ deps, arquivos }: Memoria, projetoId: string, alvo: AlvoDoEnvio, arquivo: Arquivo) {
  const escolhido = { nome: arquivo.nome, tamanho: arquivo.conteudo.byteLength };
  const { caminho } = await prepararEnvio(deps, projetoId, alvo, escolhido);
  await arquivos.salvar(caminho, arquivo.conteudo, tipoMimeSeguro(arquivo.nome));
  return concluirEnvio(deps, projetoId, alvo, { ...escolhido, caminho, compactado: false });
}

export const enviarDocumento = (
  memoria: Memoria,
  projetoId: string,
  { arquivo, ...alvo }: { pastaId: string | null; equipeId: string; arquivo: Arquivo },
) => enviar(memoria, projetoId, { tipo: "documento", ...alvo }, arquivo);

export const enviarRevisao = async (memoria: Memoria, projetoId: string, documentoId: string, arquivo: Arquivo) =>
  revisaoAtual(await enviar(memoria, projetoId, { tipo: "revisao", documentoId }, arquivo));
