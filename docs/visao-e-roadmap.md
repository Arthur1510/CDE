# CDE: visão e roadmap

> **Status:** decisões principais tomadas em 22/12/2026. MVP em 10 dias.
> Mantenha este documento atualizado: ele é a referência para decidir o que fazer, e em que ordem.

## 1. Objetivo

Um Ambiente Comum de Dados (CDE) web para gerir a informação de projetos de construção segundo a ISO 19650 (ABNT NBR ISO 19650):

- **Uso próprio no começo, mas "editável".** Cada organização configura o próprio CDE: estrutura de pastas, nomenclatura, papéis e permissões, e marca.
- A informação circula por equipes (originadores) e pelos **4 estados da ISO 19650**: Em progresso → Compartilhado → Publicado → Arquivado. Há controle de revisões e de quem vê o quê.
- O código também é material de estudo: as migrations e os comentários seguem uma sequência de "aulas".

**Visão de longo prazo:** apontamentos rastreados no modelo 3D, gerados também pelas auditorias (validações) dos modelos BIM, num produto que junta CDE, apontamentos, cronograma e custos.

**Fora do escopo por enquanto:** edição de modelos e aplicativo móvel.

## 2. Decisões tomadas

| Decisão | Por quê |
|---|---|
| Next.js 16 (App Router, Server Actions, Cache Components) | Front e back no mesmo projeto. |
| Supabase (Postgres, Auth, Storage), **arquivos e modelos 3D no Supabase Storage para começar** | Banco com RLS, login e arquivos prontos. A expansão (S3, R2, Azure) fica preparada pelas portas de armazenamento (seção 4). |
| Clean Architecture: `dominio` → `aplicacao` → `infra` / `app` | As regras não dependem de framework. O ESLint garante as fronteiras entre camadas. |
| RLS no banco **e** checagem nos casos de uso | Duas linhas de defesa. A tela nunca é a única barreira. |
| **Acesso em três níveis: Central → Organização → Projeto** (como no Sienge). A Central (dona da instalação) cria as organizações, escolhe o primeiro administrador e pode suspender o acesso. **Só cria conta quem foi convidado.** | Ninguém entra por conta própria, e cada empresa cuida da sua equipe. |
| **A Central não abre projetos nem documentos** das organizações, e **suspender não apaga nada** | Confiança do cliente e LGPD. Tudo volta ao reativar. |
| Papéis configuráveis por organização, montados de um catálogo fixo de permissões | Cada empresa tem sua hierarquia, e o código só conhece as permissões. |
| Modo mock (`npm run dev:mock`) com banco em memória e usuários de exemplo | Permite testar regras sem Supabase. |
| **Interface: Trimble Modus 2 em todo o app**, a partir dos templates oficiais, **sem a logo da Trimble** (logo e nome próprios, login incluído) | O usuário gostou dos templates. Os componentes têm licença MIT. A marca Trimble é registrada e não deve aparecer. Um app só, sem telas paralelas em outra biblioteca. |
| Kit Modus para Claude Code instalado em `.claude/` (skills, regras, subagente, hooks) e MCP `modus-docs` | O Claude consulta a API exata de cada componente e segue os padrões do Modus. |
| `plataforma_apontamentos` **continua rodando** em paralelo por um tempo | Orçamento, contratos e medições já funcionam lá. Migram para o CDE depois do MVP. |
| **Identidade visual padrão: WCC Participações**, num único arquivo (`config/marca.ts` + `public/marca/`) | Trocar de marca é editar um arquivo e substituir as logos. Cada organização ainda pode sobrepor nome, cor e logo pela tela "Marca". |
| Código, telas e commits em português | Projeto de estudo e público brasileiro. |

## 3. Módulos e como se integram

```
                         NÚCLEO (já existe)
   central de acesso e convites ·
   organizações · projetos · pessoas · papéis/permissões · equipes/disciplinas
   armazenamento de arquivos · trilha de auditoria (a fazer)
        │            │              │              │               │
   DOCUMENTOS   APONTAMENTOS     CRONOGRAMA      CUSTOS        VALIDAÇÃO BIM
   (CDE/ISO)    (gestão + RSC)   (Gantt)         (orçamento,   (IDS, conflitos
   pastas,      status, prazo,   tarefas,        contratos,    → gera
   revisões,    responsáveis,    datas,          aditivos,     apontamentos)
   visualiz.    imagens, BCF     responsáveis    medições)
```

**Regras de integração:**
1. Cada módulo tem seu `dominio/`, `aplicacao/` e migrations, e **só depende do núcleo**.
2. Um módulo se liga a outro **por referência (id)**, nunca lendo as tabelas do outro. Exemplos:
   - Apontamento → documento e revisão, e opcionalmente elementos do modelo (`GlobalId` do IFC) e câmera.
   - Medição → contrato → item do orçamento → disciplina.
   - Tarefa do cronograma → contrato ou documento.
3. **Eventos de domínio** ("documento publicado", "medição aprovada", "apontamento encerrado") alimentam a trilha de auditoria, as notificações e os painéis, sem acoplar os módulos.
4. **Apontamento nasce com o "onde" no formato BCF** (buildingSMART): documento e revisão, `GlobalId`s, câmera, imagem. Hoje ele é manual. Depois ele aparece no 3D, e por fim é gerado pelas validações e importado ou exportado de outras ferramentas (Navisworks, Solibri, BIMcollab).

## 4. Armazenamento e expansão

- **Duas portas** no domínio: `ArmazenamentoDocumentos` (revisões, com envio direto) e `ArmazenamentoArquivos` (logos). Hoje existem os adaptadores Supabase e memória; amanhã S3, R2 ou Azure, sem mexer nas regras.
- **Envio direto do navegador para o Storage**, em partes de 6 MB que continuam de onde pararam. O servidor confere as permissões e escolhe o caminho; o navegador envia com a sessão da própria pessoa (o RLS vale de novo); o servidor confirma que o arquivo chegou e só então registra a revisão. Assim o arquivo não passa pela Vercel, que aceita no máximo 4,5 MB por requisição.
- **IFC compactado (gzip) no navegador** antes do envio, e descompactado no download. Medido: 153 MB viraram 27 MB. O arquivo escolhido vai até 500 MB, desde que caiba no limite do Storage depois de compactado. O visualizador 3D vai precisar descompactar (`DecompressionStream`).
- **Leitura por link de 5 minutos**, para o download e os visualizadores lerem direto do Storage.
- **Limites do Supabase gratuito:** 50 MB por arquivo, 1 GB no total e 5 GB de download por mês. Para obras de verdade, plano Pro ou R2.
- **Pendente:** limpar arquivos órfãos. Se a pessoa fechar a aba entre o envio e o registro, o arquivo fica no Storage sem revisão. Eles são os objetos do bucket `documentos` para os quais `is_file_in_use` responde "não".

## 5. O que já existe

| Módulo | Situação | Onde |
|---|---|---|
| Contas e login | ✅ Supabase Auth (cadastro só com convite, login, recuperar senha) | `app/auth` |
| Central de acesso | ✅ Criar organização com o primeiro administrador, trocar o convite, suspender e reativar. Quem é da Central entra pelo SQL Editor (instruções na migration) | `app/(app)/central`, migration 0005 |
| Convites | ✅ Por e-mail, com opção de cancelar; a pessoa entra ao confirmar o cadastro. Falta o envio automático: quem convida avisa | migration 0005 |
| Organizações | ✅ Gerenciar membros (admin / membro / convidado) | migration 0002 |
| Papéis e permissões | ✅ Três papéis de sistema e papéis próprios. O catálogo já prevê `apontamento.*` | migration 0002 |
| Projetos e membros | ✅ Código do projeto, membros com papel, convidados | migrations 0001 e 0002 |
| Equipes (originadores) | ✅ Código fixo (ex.: ARQ) e membros | migration 0003 |
| Tela de documentos (Modus) | ✅ Árvore de pastas (onde está), abas de estado (quem vê e usa), envio e pastas em janelas, motivo quando não se pode enviar, linha de estados com quem pode dar o próximo passo | `components/documentos` |
| Testes de uso | ✅ Playwright no modo mock, em computador e celular, com fotos das telas; subagente `testador-de-uso`; rodam no CI | `testes/uso`, `.claude/agents` |
| Pastas | ✅ Árvore, renomear, excluir só se vazia | migration 0004 |
| Documentos e revisões | ✅ Envio direto ao Storage com progresso e cancelar, IFC compactado, revisões R01…, 3 estados (falta Arquivado), visibilidade, download por link temporário | migrations 0004 e 0006, `infra/navegador` |
| Marca da organização | ✅ Dados (nome, cor, logo); a casca ainda usa só a marca padrão | migration 0004 |
| Casca do app (Modus) | ✅ Barra do topo, menu lateral por organização e projeto, tema claro/escuro, menu da conta; do celular ao desktop | `components/casca` |
| Telas de conta (Modus) | ✅ Entrar, criar conta, recuperar e trocar senha, em português e com a marca | `components/conta` |
| Telas internas | ⚠️ Ainda em shadcn, dentro da casca Modus e com as cores dela; trocadas nos dias 4 e 5 | `app/(app)` |
| CI | ✅ Build, tipos, lint, testes e migrations a cada pull request | `.github/workflows/ci.yml` |
| Protótipo Modus e visualizadores PDF/IFC | 📦 Fora do repositório, para reaproveitar | `../CDE-prova-modus` |
| Testes | ✅ Regras e casos de uso (Vitest), migrations com RLS (PGlite) | `npm test`, `npm run test:banco` |

## 6. Templates Modus que vamos usar

Os templates ficam em <https://modus.trimble.com/templates>. Cada um traz o código React (Download / Code) e um prompt para IA (Copy prompt). No Claude Code, use a skill `modus-template`.

| Template | Uso no CDE |
|---|---|
| Application shell | Estrutura: barra do topo, menu lateral recolhível, perfil |
| Trimble ID login | Tela de login, com Supabase Auth no lugar do Trimble ID |
| File storage | Explorador de pastas e documentos |
| 2D viewer / Document editor | Moldura do visualizador 2D. O desenho do PDF continua com o pdf.js |
| 3D viewer | Moldura do visualizador 3D. O IFC continua com web-ifc e three.js |
| Timeline view | **Cronograma** (Gantt de obra) |
| Data table view | Lista de apontamentos |
| Account settings | Configurações e marca da organização |
| Notification center | Notificações (depois do MVP) |
| Financial dashboard | Custos (depois do MVP) |

**Licença:** os componentes têm licença MIT. O código dos templates não tem licença explícita (o repositório `modus-blueprint` não é público). Para uso próprio o risco é baixo; **confirmar com a Trimble se o CDE virar produto vendido.**

## 7. MVP: 10 dias

| Dia | Entrega |
|---|---|
| 1 ✅ | Base de trabalho: `CLAUDE.md`, roadmap, CI. Reinstalar o Modus. **Application shell** e **login** com a logo própria. |
| Extra ✅ | **Central de acesso**: três níveis, convites e suspensão. Usa parte da folga do dia 10. |
| 2–3 | Núcleo ISO: **envio direto ao Storage** ✅, estado **Arquivado**, modelo de pastas por projeto (editável). |
| 4–5 | Telas Modus: organizações, projetos, membros e equipes. O explorador de documentos já foi antecipado ✅. Saem as telas shadcn. |
| 6–7 | **Visualizadores 2D e 3D** (templates + motores do protótipo), lendo do Storage. |
| 8 | **Apontamentos**: domínio com o "onde" em formato BCF, lista (Data table view), ligação com documento e, se der, pino no 3D. |
| 9 | **Cronograma** (Timeline view): tarefas, datas, responsáveis. Sem dependências entre tarefas no MVP. |
| 10 | Folga, publicação (Vercel + Supabase), teste completo do fluxo. |

**Corte se faltar tempo**, nesta ordem: pino no 3D → cronograma → Arquivado.

## 8. Depois do MVP

1. **Custos:** orçamento, contratos, aditivos, distratos, medições e rateio, portados do `plataforma_apontamentos`. A lógica de `orcamento-utils.ts`, o leitor de RSC e a exportação Excel são funções puras e reaproveitáveis.
2. **Apontamentos completos:** importação de relatórios RSC, painéis, apresentações, relatórios A4, importação e exportação BCF.
3. **ISO 19650 completa:** nomenclatura configurável, metadados, códigos de status e de revisão, fluxo verificar → revisar → aprovar com rejeição, trilha de auditoria, transmittals.
4. **Validação BIM:** regras IDS e conflitos que geram apontamentos ligados aos elementos do modelo.
5. **Cronograma completo:** dependências, caminho crítico, ligação com contratos e com o modelo (4D/5D).
6. **E-mails próprios** (antes de convidar gente de fora): convite enviado pelo CDE, confirmação de cadastro e recuperação de senha com a mesma identidade, saindo de um subdomínio (ex.: `cde.empresa.com.br`) por um serviço como o Resend. O e-mail padrão do Supabase envia só 2 mensagens por hora e só para a equipe do projeto. Falta definir o domínio e ter acesso ao DNS.
7. **Central completa:** planos, cobrança, limite de usuários e de espaço por organização.
8. **Produção:** backups, LGPD, monitoramento.

## 9. Como trabalhamos (Claude Code)

Para cada item:

1. **Planejar** em *plan mode*: o Claude propõe o plano (dados, regras, telas), você aprova.
2. **Branch** própria (`feat/arquivado`, …).
3. **Domínio e testes primeiro**, depois migration (nunca editar uma já aplicada) com o teste em `testes/banco`.
4. **Tela** com Modus, seguindo as skills (`modus-core` e a do componente) e o MCP `modus-docs`.
5. **Revisar**: `/code-review`, e `/security-review` quando mexer em permissões, RLS ou arquivos.
6. **Pull request**, merge e atualização deste documento.

Regra de ouro: **uma funcionalidade por vez**. Ideias que surgirem no meio vão para a seção 10 ou para o roadmap, não para o código da vez.

## 10. Em aberto

| # | Pergunta | Quando decidir |
|---|---|---|
| A2 | Publicação: Vercel + Supabase na nuvem? Qual plano do Supabase (limite de arquivo)? | Dias 2–3 |
| A3 | Seguir à risca os códigos de status e revisão do Anexo do Reino Unido ou uma versão simplificada? | Depois do MVP |
| A4 | Migração dos dados do `plataforma_apontamentos` para o CDE: quando e como? | Depois do MVP |
| A5 | Integrações (Autodesk, Trimble Connect, e-mail)? | Depois do MVP |
