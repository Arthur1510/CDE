import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sessao } from "@/dominio/compartilhado/sessao";
import type { Database } from "./database.types";

export function criarSessaoSupabase(supabase: SupabaseClient<Database>): Sessao {
  return {
    async usuarioAtualId() {
      const { data } = await supabase.auth.getClaims();
      return data?.claims.sub ?? null;
    },
  };
}
