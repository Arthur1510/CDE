// RAIZ DE COMPOSIÇÃO: o único lugar que "liga os fios".
// Escolhe as implementações concretas para as portas do domínio:
//   * normalmente, os adaptadores do Supabase;
//   * no modo mock (npm run dev:mock), o banco em memória com dados de exemplo.
// Para trocar de banco, você cria novos adaptadores e muda só este arquivo.

import "server-only";
import { cookies } from "next/headers";
import type { Deps } from "@/aplicacao/dependencias";
import { bancoMock, COOKIE_USUARIO_MOCK, modoMock } from "./memoria/mock";
import { criarCentralRepositorioSupabase } from "./supabase/central.repositorio.supabase";
import { criarArmazenamentoDocumentosSupabase, criarArmazenamentoSupabase } from "./supabase/armazenamento.supabase";
import {
  criarDocumentoRepositorioSupabase,
  criarPastaRepositorioSupabase,
} from "./supabase/documento.repositorio.supabase";
import { criarEquipeRepositorioSupabase } from "./supabase/equipe.repositorio.supabase";
import { criarOrganizacaoRepositorioSupabase } from "./supabase/organizacao.repositorio.supabase";
import { criarPapelRepositorioSupabase } from "./supabase/papel.repositorio.supabase";
import {
  criarMembroRepositorioSupabase,
  criarProjetoRepositorioSupabase,
} from "./supabase/projeto.repositorio.supabase";
import { createClient } from "./supabase/server";
import { criarSessaoSupabase } from "./supabase/sessao.supabase";

/** Cria as dependências por requisição (a sessão vem dos cookies do usuário). */
export async function deps(): Promise<Deps> {
  if (modoMock) {
    const usuarioId = (await cookies()).get(COOKIE_USUARIO_MOCK)?.value ?? null;
    return (await bancoMock()).depsPara(() => usuarioId);
  }

  const supabase = await createClient();
  return {
    sessao: criarSessaoSupabase(supabase),
    central: criarCentralRepositorioSupabase(supabase),
    organizacoes: criarOrganizacaoRepositorioSupabase(supabase),
    papeis: criarPapelRepositorioSupabase(supabase),
    projetos: criarProjetoRepositorioSupabase(supabase),
    membros: criarMembroRepositorioSupabase(supabase),
    equipes: criarEquipeRepositorioSupabase(supabase),
    pastas: criarPastaRepositorioSupabase(supabase),
    documentos: criarDocumentoRepositorioSupabase(supabase),
    arquivos: criarArmazenamentoDocumentosSupabase(supabase),
    logos: criarArmazenamentoSupabase(supabase, "marcas"),
  };
}
