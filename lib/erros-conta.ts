// O Supabase Auth responde em inglês. Traduzimos pelos códigos de erro, que
// são estáveis (o texto da mensagem pode mudar de uma versão para outra).

const MENSAGENS: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail antes de entrar. Procure a mensagem que enviamos.",
  email_address_invalid: "Informe um e-mail válido.",
  user_already_exists: "Já existe uma conta com este e-mail.",
  email_exists: "Já existe uma conta com este e-mail.",
  weak_password: "Escolha uma senha mais forte, com letras e números.",
  same_password: "A nova senha precisa ser diferente da atual.",
  signup_disabled: "O cadastro de novas contas está desativado.",
  over_email_send_rate_limit: "Muitos e-mails enviados. Aguarde alguns minutos e tente de novo.",
  over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
  session_not_found: "O link expirou. Peça um novo para redefinir a senha.",
};

export function mensagemDeErroDaConta(erro: unknown): string {
  const { code, name } = (erro ?? {}) as { code?: string; name?: string };
  if (code && MENSAGENS[code]) return MENSAGENS[code];
  if (name === "AuthSessionMissingError") return MENSAGENS.session_not_found;
  console.error(erro);
  return "Não foi possível concluir. Confira sua conexão e tente de novo.";
}
