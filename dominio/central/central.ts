/**
 * CENTRAL DE ACESSO: o nível acima das organizações (a dona da instalação).
 * Controla quem entra no CDE, mas não vê projetos nem documentos: por isso
 * este tipo só traz o necessário para administrar o acesso.
 */
export type OrganizacaoNaCentral = {
  id: string;
  nome: string;
  criadaEm: string;
  suspensa: boolean;
  totalMembros: number;
  /** E-mails de quem já administra. */
  administradores: string[];
  /** E-mails convidados para administrar que ainda não criaram a conta. */
  administradoresConvidados: string[];
};

export type SituacaoOrganizacao = "ativa" | "aguardando" | "suspensa";

export function situacaoDaOrganizacao(org: OrganizacaoNaCentral): SituacaoOrganizacao {
  if (org.suspensa) return "suspensa";
  return org.administradores.length ? "ativa" : "aguardando";
}

/**
 * A Central só escolhe o PRIMEIRO administrador. Depois disso, quem convida é
 * ele: assim a Central não consegue se colocar dentro de uma organização em uso.
 */
export function podeDefinirPrimeiroAdmin(org: OrganizacaoNaCentral): boolean {
  return org.administradores.length === 0;
}
