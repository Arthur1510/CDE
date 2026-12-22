// RAIZ DE COMPOSIÇÃO: o único lugar que "liga os fios".
// Escolhe as implementações concretas (Supabase) para as portas do domínio.
// Para trocar de banco, você cria novos adaptadores e muda só este arquivo.

import "server-only";
import type { Deps } from "@/aplicacao/dependencias";
import { criarEquipeRepositorioSupabase } from "./supabase/equipe.repositorio.supabase";
import { criarOrganizacaoRepositorioSupabase } from "./supabase/organizacao.repositorio.supabase";
import { criarPapelRepositorioSupabase } from "./supabase/papel.repositorio.supabase";
import {
  criarMembroRepositorioSupabase,
  criarProjetoRepositorioSupabase,
} from "./supabase/projeto.repositorio.supabase";
import { createClient } from "./supabase/server";
import { criarSessaoSupabase } from "./supabase/sessao.supabase";

/** Cria as dependências por requisição (o cliente carrega os cookies do usuário). */
export async function deps(): Promise<Deps> {
  const supabase = await createClient();
  return {
    sessao: criarSessaoSupabase(supabase),
    organizacoes: criarOrganizacaoRepositorioSupabase(supabase),
    papeis: criarPapelRepositorioSupabase(supabase),
    projetos: criarProjetoRepositorioSupabase(supabase),
    membros: criarMembroRepositorioSupabase(supabase),
    equipes: criarEquipeRepositorioSupabase(supabase),
  };
}
