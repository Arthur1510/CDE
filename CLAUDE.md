@AGENTS.md

# CDE: Ambiente Comum de Dados (ISO 19650)

Plano, decisões e ordem de trabalho: [docs/visao-e-roadmap.md](docs/visao-e-roadmap.md). **Leia antes de propor trabalho novo** e atualize a seção "O que já existe" ao terminar uma funcionalidade.

## Comandos

| Comando | Para quê |
|---|---|
| `npm run dev:mock` | App com banco em memória e usuários de exemplo, sem Supabase. O usuário é escolhido em `/mock`. |
| `npm run dev` | App com o Supabase (`.env.local`, ver `.env.example`). |
| `npm test` | Vitest (domínio, casos de uso, semente). **Não rode `npx vitest`**: `scripts/vitest.mjs` contorna um bug do Vitest com a letra do drive no Windows. |
| `npm run test:banco` | Roda todas as migrations num Postgres local (PGlite) que imita o Supabase e testa RLS e permissões. Deve terminar com "TUDO OK". |
| `npm run test:uso` | Testes de uso com o Playwright, no modo mock (faz o build e usa a porta 3105). Filtre com `-- documentos` ou `-- --project=celular`. As fotos das telas ficam em `testes/uso/telas`. Na primeira vez: `npx playwright install --only-shell chromium`. |
| `npx tsc --noEmit` e `npm run lint` | Tipos e fronteiras de arquitetura. Erros em `.next/` vêm de tipos gerados antigos; somem no próximo build. |
| `CDE_MOCK=1 npx next build` | Build para conferir no navegador com `next start`. **Sem `CDE_MOCK=1`, a página `/mock` sai como 404.** |

Antes de dizer que algo está pronto: `npm test`, `npm run test:banco` (se mexeu em migration), `tsc` e lint. Se mexeu em tela ou fluxo, acrescente ou ajuste o roteiro em `testes/uso` e chame o subagente **testador-de-uso**, que roda os roteiros e olha as fotos.

## Arquitetura (Clean Architecture)

```
app/ (telas, Server Actions, rotas /api) ──► aplicacao/ (casos de uso) ──► dominio/ (regras)
        └──► infra/container ──► infra/supabase | infra/memoria ──────────────┘ (implementam as portas)
```

- **`dominio/`**: tipos e regras puras, sem framework e sem I/O. Portas (interfaces de repositório e armazenamento) ficam em `dominio/<modulo>/repositorio.ts` (em projeto, `repositorios.ts`).
- **`aplicacao/`**: casos de uso que recebem `Deps` por parâmetro (`aplicacao/dependencias.ts`). **Toda checagem de permissão acontece aqui**, além da RLS no banco.
- **`infra/supabase/`** e **`infra/memoria/`**: os dois lados de cada porta. Toda porta nova precisa das duas implementações. A semente do modo mock fica em `infra/memoria/semente.ts`.
- **`app/`**: só traduz entre a web e os casos de uso (FormData → caso de uso → `{ erro }` / revalidar). Sem regra de negócio e sem acessar o Supabase direto.
- O ESLint (`eslint.config.mjs`) **impõe** essas fronteiras. Não as afrouxe para fazer algo passar.

Módulos novos (apontamentos, cronograma, custos…) seguem as regras de integração do roadmap (seção 3): dependem só do núcleo e se referem a outros módulos por id.

## Banco (Supabase)

- Migrations em `supabase/migrations/NNNN_nome.sql`, numeradas e comentadas como "AULA N". **Nunca edite uma migration que já existe**: crie outra.
- Toda tabela nova tem RLS e políticas; funções `security definer` só quando necessário, com `search_path` fixo.
- Cada migration ganha uma seção em `testes/banco/migrations.test.mjs`, testando o que cada papel pode e não pode fazer.
- `infra/supabase/database.types.ts` é mantido à mão: atualize junto com a migration.
- Usuários do modo mock para testar permissões: Ana (admin), Bruno (coordenador BIM, publica), Carla (ARQ, envia e compartilha), Diego (EST), Elisa (leitora), Fábio (organização suspensa), Gustavo (Central de acesso, sem organização).
- **Acesso em três níveis:** Central (`platform_admins`) → organização → projeto. A Central administra o acesso e não vê conteúdo. O RLS de tabela nova deve usar `is_org_member`, `is_project_member` ou `has_permission`, que já respondem "não" para organização suspensa; `belongs_to_org` ignora a suspensão e só serve para mostrar o nome na lista.

## Interface (Modus)

- **Identidade visual:** só em [config/marca.ts](config/marca.ts) (nome, cores, fontes, caminhos das logos), nos arquivos de `public/marca/` e nas importações de [app/fontes.ts](app/fontes.ts). Nunca escreva nome, cor ou logo da empresa em outro lugar. A marca de cada organização (tela "Marca", no banco) se sobrepõe ao padrão via `exibirMarca`. Hoje o padrão é a WCC Participações.
- Interface com **Trimble Modus 2** (`@trimble-oss/moduswebcomponents` e `-react`), a partir dos templates de <https://modus.trimble.com/templates>. **Sem a logo e o nome da Trimble**: a marca é a do CDE ou a da organização.
- Antes de mexer em UI, carregue a skill `modus-core` e a skill do componente. Para conferir props e eventos, use o MCP `modus-docs` com a versão do `package.json`. Para templates, use a skill `modus-template`.
- As telas atuais em `app/(app)` (shadcn/Tailwind) são **provisórias** e serão trocadas pelo Modus (roadmap, dias 1 a 5). Não misture as duas bibliotecas na mesma tela. **Exceção até os dias 4 e 5:** as telas antigas ficam dentro da casca Modus, e as cores do Tailwind apontam para as variáveis do Modus (`tailwind.config.ts`).
- **Casca** (`components/casca`): tela nova entra no menu por `itens.ts`. O Modus só é desenhado no navegador (`useMontado`), senão o React acusa erro de hidratação. O tema tem um dono só: o `data-theme` do `<html>`, pelo `next-themes`.
- **Textos da interface em português**, seguindo a regra `modus-writing` adaptada: só a primeira letra maiúscula, botões com até duas palavras ("Enviar arquivo", "Salvar").

## Convenções

- Código, nomes, comentários, mensagens de erro e commits **em português**. Comentários explicam o porquê, em tom didático (o projeto também é material de estudo).
- Erros de regra são `ErroValidacao`, `ErroPermissao`, `ErroNaoEncontrado` ou `ErroConflito` (`dominio/compartilhado/erros.ts`): a mensagem vai direto para o usuário.
- Commits no estilo `feat:`, `fix:`, `chore:` ou `docs:`, com corpo explicando o que mudou e por quê.
- Trabalho grande: plano primeiro (plan mode), uma funcionalidade por vez, numa branch própria.
