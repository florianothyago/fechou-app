# Vittra

**Sistema de gestão para salões de beleza: agenda, fechamento de comandas, comissões e relacionamento com clientes.**

> No código e na documentação o projeto ainda aparece com o nome de trabalho **Fechou**. Vittra é o nome do produto.

<p align="center">
  <img src="docs/quality/l1-telas/depois/gestora-agenda-m390.png" alt="Agenda do dia da gestora, por profissional" width="260">
  &nbsp;&nbsp;
  <img src="docs/quality/l1-telas/depois/gestora-clientes-m390.png" alt="Lista de clientes com as que sumiram em destaque" width="260">
</p>

## O problema

Um salão pequeno costuma controlar agenda no caderno ou no WhatsApp e fazer a conta das comissões no fim do dia, na mão. Cada atendimento divide o valor entre o salão, quem forneceu o produto e quem executou, às vezes com assistente e gorjeta no meio. Um erro aí vira discussão com a equipe. E as clientes que param de vir só são notadas meses depois.

O Vittra nasceu dentro de um salão real, desenhado junto com a dona, e a primeira implantação está prevista para 2027.

## O que faz

| Quem usa | O que consegue fazer |
| :--- | :--- |
| **Gestora** | Agenda de todas as profissionais, cadastro de serviços e regras de comissão, fechamento de comandas e caixa, saldos e repasses, clientes que sumiram |
| **Profissional** | Portal próprio com a sua agenda, o que ganhou, fechamento das próprias comandas e bloqueio de horários |
| **Recepção** | Agenda, cadastro de clientes e cobrança das comandas do dia, sem ver comissões, saldos ou caixa |
| **Cliente** | Agendamento pelo link do salão ou da profissional, sem criar conta |

## Como está construído

Um **monolito modular**: uma aplicação só, dividida em seis módulos de negócio que não se misturam. Cada módulo tem três camadas, e as regras de negócio ficam isoladas do banco de dados e do framework.

```mermaid
flowchart LR
    subgraph Usuarios[Quem acessa]
        G[Gestora]
        P[Profissional]
        R[Recepção]
        C[Cliente]
    end

    subgraph App[Next.js]
        UI[Telas]
        API[Rotas da API]
    end

    subgraph Modulos[Seis módulos de negócio]
        direction TB
        ID[identidade]
        CAT[catalogo]
        CLI[clientes]
        AG[agenda]
        FIN[financeiro]
        COM[comunicacao]
    end

    Usuarios --> UI --> API --> Modulos
    Modulos --> DB[(PostgreSQL)]
    COM -- depois do commit --> W[Worker] --> WA[WhatsApp via n8n e Evolution API]
```

Dentro de cada módulo:

```text
src/modules/<modulo>/
  domain/           regras puras: cálculo de comissão, disponibilidade, retenção
  application/      casos de uso e contratos (ports)
  infrastructure/   acesso ao banco e integrações externas
  index.ts          única porta de entrada do módulo
```

### Decisões que valem destacar

Cada decisão técnica tem um registro próprio (ADR), com contexto, decisão e consequência. São 32 até agora, catalogadas em [docs/adr](docs/adr/README.md). Algumas das mais importantes:

- **Vários salões no mesmo banco, isolados por `salonId`** ([DEC-001](docs/adr/DEC-001-a-020-Fundacao.md)). Toda consulta exige o salão e há testes que tentam ler dados de outro salão.
- **Dinheiro em centavos e lançamentos financeiros imutáveis** ([DEC-002, DEC-003](docs/adr/DEC-001-a-020-Fundacao.md)). Um erro de caixa se corrige com estorno, nunca apagando o registro.
- **Transações `Serializable` com nova tentativa em conflito** ([DEC-005](docs/adr/DEC-001-a-020-Fundacao.md)) em toda escrita crítica de agenda e financeiro. Duas pessoas marcando o mesmo horário ou fechando a mesma comanda ao mesmo tempo não geram registro em dobro.
- **Monolito modular com camadas por módulo** ([DEC-024](docs/adr/DEC-024-Monolito-Modular-Clean-Hexagonal.md)), em vez de microsserviços, porque o tamanho do problema não pede sistemas separados.
- **Mensagens só saem depois que a operação foi gravada** ([DEC-025](docs/adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md)), por uma fila no próprio banco (padrão *outbox*). Se o WhatsApp falhar, o fechamento do caixa não é desfeito.
- **Atualização ao vivo por salão** ([DEC-030](docs/adr/DEC-030-Canal-de-Eventos-ao-Vivo-por-Salao.md)): quando a recepção marca que a cliente chegou, o celular da profissional atualiza sozinho, e cada papel só recebe os eventos que pode ver.

### A arquitetura é verificada por testes

As regras de fronteira não dependem de alguém lembrar delas. Testes de arquitetura (`npm run test:arch`) leem o código e falham se, por exemplo, uma regra de negócio importar o banco de dados, uma rota acessar o banco direto ou uma transação não usar o isolamento correto.

## Stack

| Camada | Tecnologias |
| :--- | :--- |
| Aplicação | Next.js 16 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS 4, Radix UI, TanStack Query |
| Dados | PostgreSQL 16, Prisma 6, Zod |
| Autenticação | JWT com `jose`, senhas com `bcryptjs` |
| Testes | Vitest, Testing Library, Playwright, axe (acessibilidade) |
| Infraestrutura | Docker, Docker Compose, Coolify, Bun |
| Observabilidade | PostHog (eventos de produto e captura de erros) |
| Integrações | Evolution API (WhatsApp), n8n, Supabase Storage, Resend |

## Qualidade

Cada alteração passa pelo CI (verificações automáticas a cada mudança):

- regras de arquitetura e de interface;
- lint, checagem de tipos e build;
- testes unitários e de casos de uso;
- testes de integração contra um PostgreSQL real;
- testes de ponta a ponta no navegador com Playwright.

## Como é desenvolvido

O Vittra é desenvolvido por mim com um time de agentes de IA (Claude Code, Codex e Gemini). Cada agente trabalha na sua própria branch e *worktree*, para não haver conflito. Quando várias entregas ficam prontas juntas, elas se juntam numa branch de integração, que só vai para a `main` depois de passar pela bateria completa de testes.

O protocolo que os agentes seguem está no [AGENTS.md](AGENTS.md). O estado atual e a fila de trabalho estão em [docs/execution](docs/execution/STATE.md).

## Rodar localmente

Com Docker, o ambiente completo sobe com um comando:

```sh
cp .env.docker.example .env.docker   # valores fictícios, só para uso local
npm run docker:up                    # app, PostgreSQL, Evolution API e n8n
```

O app fica em http://127.0.0.1:3200.

Para rodar os testes (Node 22):

```sh
npm ci && npm run db:generate
npm run test:arch      # regras de arquitetura
npm test               # testes unitários
npm run test:e2e       # ponta a ponta, num banco descartável (exige Docker e Bun)
```

Detalhes em [Docker local](docs/reference/DOCKER-LOCAL.md), [banco local](docs/Local-Database.md) e [testes](docs/Testing.md).

## Documentação

| Documento | Conteúdo |
| :--- | :--- |
| [Arquitetura](docs/Architecture.md) | Visão em níveis C4, fronteiras e riscos técnicos |
| [Decisões (ADRs)](docs/adr/README.md) | Todas as decisões técnicas, com o teste que comprova cada uma |
| [PRD](docs/product/PRD.md) e [regras de negócio](docs/product/Business-Rules.md) | O que o produto faz e por quê |
| [Segurança](DEVSECOPS.md) | Sessão, isolamento entre salões e gates de deploy |
| [Retomada de desenvolvimento](docs/Retomada-de-Desenvolvimento.md) | Guia para quem continua o trabalho |

## Status

MVP com as telas de operação integradas e testadas localmente. Falta a implantação no primeiro salão (2027), com a configuração do servidor, do armazenamento de fotos e do WhatsApp do piloto.

---

Desenvolvido por [Thyago Floriano](https://linkedin.com/in/thyagofloriano), estudante de Sistemas de Informação na FURB.
