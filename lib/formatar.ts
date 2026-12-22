// Formatação para a tela (sem regras de negócio).

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

export function formatarData(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

/** Endereço do arquivo de uma revisão (abre no navegador, ou baixa com baixar=true). */
export const urlDaRevisao = (documentoId: string, numero: number, baixar = false) =>
  `/api/documentos/${documentoId}/revisoes/${numero}${baixar ? "?baixar=1" : ""}`;
