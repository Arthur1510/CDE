// Configuração do modo mock, sem dependências: pode ser importada no proxy.

/** Ligado por "npm run dev:mock" (CDE_MOCK=1). Nunca ligue em produção. */
export const modoMock = process.env.CDE_MOCK === "1";

/** Cookie com o id do usuário escolhido na página /mock. */
export const COOKIE_USUARIO_MOCK = "cde_mock_usuario";
