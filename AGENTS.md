# AGENTS.md — Contrato Operacional, Handoff e Arquitetura Agêntica (Vittra)

> **Objetivo deste documento:** Orientar qualquer agente de IA ou modelo de LLM (Claude, Gemini, GPT/Codex) sobre o **Protocolo Obrigatório de Boot e Handoff**, o roteamento mínimo de contexto, as fronteiras dos **6 subdomínios (`DEC-024` / `DEC-025`)** e os **Testes Automatizados de Arquitetura (`npm run test:arch`)** antes de ler ou alterar qualquer linha de código do **Vittra**.

---

## 1. Protocolo Obrigatório de Boot e Shutdown (Handoff Multi-Agente / Multi-Modelo)

Para garantir continuidade perfeita entre diferentes sessões, agentes e modelos de IA:

### 1.1. No Boot (Antes de Ler ou Editar Código)
1. **Leia o Estado Operacional:** Abra [`docs/execution/STATE.md`](docs/execution/STATE.md) para ver a base atual, evidências, limites e próxima atividade.
2. **Leia o Último Handoff:** Abra [`docs/execution/HANDOFF.md`](docs/execution/HANDOFF.md) e leia somente a passagem mais recente para saber o que o agente anterior fez, as armadilhas descobertas e o `Next Action Prompt`.
3. **Carregue a tarefa vigente:** Consulte somente o item pelo ID com `node -e "const q=require('./docs/execution/WORK-QUEUE.json');console.log(JSON.stringify(q.tasks.find(t=>t.id===process.argv[1]),null,2))" <ID>`, confira estado/bloqueios e leia apenas a especificação indicada e as decisões aplicáveis. Waves e filas em `docs/archive/` são históricas; não despacham trabalho.
4. **Valide a Integridade Inicial:** Rode `npm run test:arch` no terminal.

### 1.2. No Shutdown (Antes de Entregar a Resposta Final ao Usuário)
1. **Execute os 4 Gates Obrigatórios:**
   - `npm run test:arch` (6 regras `ARCH-001` a `ARCH-006` e seus casos negativos)
   - `npx vitest run --reporter=dot` (Suíte de testes unitários, casos de uso e rotas)
   - `npx tsc --noEmit` (Verificação estrita de tipos)
   - `npm run test:ui` (catraca do front-end `UI-001..008`, `DEC-031`; se o número caiu, rode `node scripts/ui-ratchet.mjs --write`)
   - Quando aplicável, execute Playwright com `--reporter=line`; as falhas continuam completas.
2. **Trave a Catraca Arquitetural (*Ratchet*):** Se você migrou rotas para `src/modules/<subdominio>/`, remova-as da lista `LEGACY_ROUTES_PENDING_MIGRATION` em [`src/__tests__/architecture/dec-024-architecture.test.ts`](src/__tests__/architecture/dec-024-architecture.test.ts).
3. **Atualize especificação, fila, estado e handoff:** Registre mudanças de contrato/aceite na especificação aplicável, atualize a tarefa na fila (sem chamar implementado de aceito), confira `npm run check:plan` e arquive instruções substituídas. Atualize [`STATE.md`](docs/execution/STATE.md) e registre a passagem de bastão em [`HANDOFF.md`](docs/execution/HANDOFF.md).

---

## 2. Fontes da Verdade e Roteamento Mínimo de Contexto

| Camada | Caminho Canônico | Papel e Autoridade |
| :--- | :--- | :--- |
| **Código Executável (Repo)** | Raiz Git `Vittra/` (ou worktree ativa) | Verdade factual sobre o runtime, schema Prisma e testes (`test:arch` + `vitest`). |
| **Documentação Técnica Agêntica (`docs/`)** | [`docs/INDEX.md`](docs/INDEX.md) | PRD técnico, ADRs (`DEC-001..025`), Specs dos 6 Subdomínios (`docs/modules/*`) e Camada de Execução (`docs/execution/*`). |
| **Produto e domínio versionados** | [PRD](docs/product/PRD.md), [Business-Rules](docs/product/Business-Rules.md), [ADRs](docs/adr/README.md) | Contexto necessário ao desenvolvimento, preservando as decisões humanas existentes. |
| **Brain (complementar)** | Hub pessoal do Vittra no vault ativo (nota histórica Fechou) | Proveniência e contexto privado; não é dependência de um checkout. |

### Mapa Direto das Specs Executáveis por Subdomínio (`docs/modules/`)
- Fundação Técnica (`src/shared`): [`docs/modules/shared.md`](docs/modules/shared.md)
- 1. Identidade (`src/modules/identidade`): [`docs/modules/identidade.md`](docs/modules/identidade.md)
- 2. Catálogo (`src/modules/catalogo`): [`docs/modules/catalogo.md`](docs/modules/catalogo.md)
- 3. Clientes & Retenção (`src/modules/clientes`): [`docs/modules/clientes.md`](docs/modules/clientes.md)
- 4. Agenda (`src/modules/agenda`): [`docs/modules/agenda.md`](docs/modules/agenda.md)
- 5. Financeiro Dia/Mês & Comissões (`src/modules/financeiro`): [`docs/modules/financeiro.md`](docs/modules/financeiro.md)
- 6. Comunicação, Hooks & Campanhas (`src/modules/comunicacao`): [`docs/modules/comunicacao.md`](docs/modules/comunicacao.md)

---

## 3. Padrão Arquitetural Obrigatório (`DEC-024` & `DEC-025`)

O Vittra adota o padrão de **Monolito Modular com Camadas Clean/Hexagonal por Subdomínio** verificado por `npm run test:arch`:

1. **6 Subdomínios Verticais (`src/modules/<subdominio>`):** `identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`, `comunicacao` + infraestrutura pura em `src/shared/`.
2. **3 Camadas Internas por Módulo:**
   - `domain/`: Regras de negócio puras (`ComissionEngine`, `DisponibilidadeEngine`, `RetentionPolicy`, `MessageEligibilityPolicy`). **Proibido** importar `@prisma/client`, `db`, `next/*` ou `react` (`ARCH-001`).
   - `application/`: `ports/` + `use-cases/`. Orquestra o domínio puro e persiste via Ports. **Proibido** importar `db` ou `infrastructure/` diretamente (`ARCH-002`).
   - `infrastructure/`: `Prisma*Repository` e `HttpWebhookMessagingGateway`. Exigem `salonId`, aplicam `ativo: true` e usam `withSerializableTx` com `TransactionIsolationLevel.Serializable` (`ARCH-005`).
3. **Encapsulamento e Route Handlers Finos:**
   - Módulos só se comunicam pela fachada `src/modules/<modulo>/index.ts` (`ARCH-003`).
   - Route Handlers (`src/app/api/**/route.ts`) extraem headers do middleware (`DEC-014`, `ARCH-006`) e delegam para `src/modules/<modulo>/index.ts` sem importar `db` diretamente (`ARCH-004`).

---

## 4. Regras Operacionais Inegociáveis

- **Paralelismo:** workers em paralelo não podem tocar ambos `prisma/schema.prisma` ou migrations, nem o mesmo módulo. Cada worker paralelo usa um `FECHOU_TEST_SLOT` diferente (1–9) e executa `npm run db:e2e:down` com esse slot ao terminar; o slot 0 é o padrão para uso individual.
- **Não commitar direto na `main`:** Todo trabalho deve ocorrer em branch/worktree própria.
- **Preservar o worktree:** Não reverter, apagar ou sobrescrever mudanças existentes sem autorização explícita.
- **Tolerância zero a quebra de testes de arquitetura:** Nenhum código pode ser entregue se `npm run test:arch` falhar.
- **Higiene estrutural e prevenção de resíduos:** Proibido commitar locks concorrentes (ex.: `bun.lock`), criar pastas de domínio horizontais soltas fora de `src/modules/` ou reter features zumbis/pastas vazias sem uso comprovado no runtime.

## Várias PRs juntas: branch de integração

Os minutos do GitHub Actions são limitados. Com **duas ou mais PRs** para entrar na mesma leva, valide o conjunto em uma branch de integração. PR única segue direto para a `main`.

**Passo a passo**

1. **Criar** `integracao/AAAA-MM-DD` a partir de `origin/main`, em worktree própria.
2. **Juntar** cada branch com `git merge --no-ff`, na ordem de dependência. Resolver conflitos ali.
3. **Testar no ambiente local**, com um `FECHOU_TEST_SLOT` de 1 a 9 (exige Docker e Bun):

   ```bash
   export FECHOU_TEST_SLOT=7
   npm ci && npm run db:generate
   npm run lint && npx tsc --noEmit
   npm run test:arch && npm run test:ui && npx vitest run --reporter=dot && npm run check:plan
   npm run db:e2e:up && node scripts/e2e-postgres.mjs migrate
   npm run test:integration:e2e
   npm run test:e2e
   npm run db:e2e:down
   ```

   O E2E já compila o app. Se mudar `Dockerfile`, Compose ou dependências, construir também os alvos `migrate`, `ops` e `runtime`.
4. **Corrigir** o que falhar e repetir o passo 3 até passar. Só então enviar ao GitHub.
5. **Abrir uma PR** da branch de integração para a `main`. O CI dela é a conferência do conjunto.
6. **Mesclar com autorização do Thyago**, por merge commit (sem squash), para o GitHub reconhecer as PRs de origem como mescladas.
7. **Conferir o CI da `main`**. Só depois remover a worktree e atualizar o Linear.

**Economia**

- Abrir e manter as PRs de origem do lote em rascunho durante a revisão. Em rascunho, roda apenas a checagem do plano.
- Marcar como pronta para revisão apenas a PR de integração ou a PR avulsa que vai direto para a `main`. Essa transição dispara o CI completo quando há alteração fora de Markdown e de `docs/`.
- Evitar atualizar as PRs de origem individualmente com a `main` (`gh pr update-branch`). Atualizar a branch de integração quando a `main` mudar e validar o conjunto antes de mesclar.
- Juntar as correções em um envio. Antes de uma ação que dispare vários CIs, avisar o Thyago.
- Sem Docker (caso do usuário `openbot` na VPS), rodar o que for possível, dizer na PR o que não rodou e deixar integração e E2E para o Mac ou para o CI da PR de integração. Nunca declarar esses testes como aprovados.

## Comunicação com Thyago

Ao introduzir um termo técnico, explique seu significado entre parênteses na primeira ocorrência da resposta. Use linguagem simples nas atualizações e entregas; por exemplo, helper (função reutilizável de apoio), spec (especificação da tarefa) e CI (verificações automáticas executadas a cada alteração).

## Brain e preservação de trabalho

- Código, contratos técnicos, regras de produto e estado de execução necessários ao desenvolvimento ficam versionados neste repositório. Comece por `docs/INDEX.md` e `docs/execution/STATE.md`.
- O Brain guarda contexto pessoal, proveniência e decisões humanas; não é dependência para executar testes ou retomar uma wave. O hub do projeto é `/Users/thyago/Documents/Brain/wiki/projects/Fechou.md`.
- Classifique a tarefa antes de ler: técnica usa este repositório como fonte principal; produto ou negócio (objetivo, público, prioridade, decisão comercial) usa o hub; tarefa mista começa pela fonte que decide e consulta a outra só para limites.
- Em conflito entre fontes, registre a divergência e pergunte ao Thyago; não escolha sozinho.
- Para consultar ou registrar no Brain, leia `_CLAUDE.md`, `AGENTS.md` e `index.md` do vault ativo `/Users/thyago/Documents/Brain`. Não use os protocolos aposentados de `00-AI-System` ou `99-AI-Memory`.
- Preserve alterações concorrentes. Registre resultados técnicos no Git e nos documentos aplicáveis; não transforme propostas em decisões aprovadas.
- Antes de avançar, respeite a fila e os bloqueios vigentes. Consulte `docs/Documentation-Model.md` para o ciclo de vida das especificações; não acumule histórico em STATE/HANDOFF.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
