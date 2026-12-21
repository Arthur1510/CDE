// PORTA: como o domínio descobre quem é o usuário atual.
// Quem implementa é a infraestrutura (hoje, o Supabase Auth).
export interface Sessao {
  usuarioAtualId(): Promise<string | null>;
}
