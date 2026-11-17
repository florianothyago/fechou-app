---
id: UI-FUND-02
status: specified
date: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND-02 — Limpeza de legado e Serviços da profissional v3

> **Objetivo deste documento:** remover o código de front-end que nenhuma rota usa e substituir a última tela v2 ativa (`/profissional/servicos`) por uma tela no padrão v3.

Depende de [UI-FUND-01](UI-FUND-01-METODOLOGIA.md). Decisões de Thyago em 2026-11-17: apagar `/dashboard`; refazer Serviços no v3.

## A. Remoções

Levantamento feito em 2026-11-17 na `main` `50d21eb`. Antes de apagar, a fatia confirma com `grep` que nenhum arquivo fora da lista importa o item.

| Item | Por que sai |
| --- | --- |
| `src/app/dashboard/page.tsx` + entrada `/dashboard` em `src/features/shell/access.ts` | Página v2 sem nenhum link (decisão de Thyago) |
| `src/components/financial-overview.tsx`, `src/components/bottom-nav.tsx`, `src/hooks/useTema.ts` | Só `/dashboard` usa |
| `src/components/config-drawer.tsx`, `src/components/servico-form.tsx` | Nenhum import |
| `src/hooks/useSession.ts` | Só `config-drawer` usa |
| `src/lib/prisma-retry.ts` + exceção correspondente em `src/__tests__/architecture/dec-024-architecture.test.ts` (linha ~508) | Nenhum import |
| `src/features/finance/components/{finance-workspace,financial-overview,repasse-control}.tsx` | Cadeia v2: só se usam entre si |
| `src/features/finance/clients/{financial-client,finance-read-controller}.ts` | Idem |
| `src/features/agenda/components/agenda-calendar-view.tsx`, `src/features/agenda/clients/{agenda-client,agenda-read-controller}.ts` | Idem |
| `src/features/shared/feedback/read-controller.ts` | Leitor antigo; sobra quando os dois acima saem. `read-state.ts` fica (usado por `shared/query` e pelo kit) |
| `src/components/profissional-nav.tsx`, `src/components/profissional/portal-ui.tsx` | Só a Serviços v2 usa; sai junto com a parte B |
| Testes dos itens acima: `tests/prisma-retry.test.ts`, `tests/config-drawer-session.test.tsx`, `tests/use-session.test.tsx`, `tests/financeiro-page.test.tsx`, `src/features/finance/components/finance-workspace.test.ts`, `src/features/finance/clients/finance-read-controller.test.ts`, `src/features/agenda/agenda-read.test.ts`, `src/features/shared/feedback/__tests__/read-controller.test.ts` | Testam código removido. Antes de apagar, conferir se algum cenário de regra (dinheiro, permissão) não existe em outro teste; se faltar, migrar o cenário para o teste da tela v3 equivalente |
| `src/components/ui/*` sem import, **exceto** os que `UI-STACK-V3` prevê: `calendar`, `carousel`, `chart`, `input-otp`, `table`, `tabs`, `toggle-group` | Primitivos não usados: `accordion`, `alert`, `alert-dialog`, `aspect-ratio`, `avatar`, `breadcrumb`, `checkbox`, `collapsible`, `context-menu`, `dropdown-menu`, `form`, `hover-card`, `menubar`, `navigation-menu`, `pagination`, `progress`, `radio-group`, `resizable`, `scroll-area`, `select`, `sidebar`, `slider`, `switch`, `textarea`. Lista revalidada na fatia, incluindo imports internos entre primitivos (ex.: `sidebar` → `use-mobile`). `src/hooks/use-mobile.ts` sai se só `sidebar` usar |

Fica fora: remover dependências do `package.json` (decisão 5 de `UI-STACK-V3`). Pacotes sem uso são listados no handoff para uma limpeza própria.

## B. Serviços da profissional (`/profissional/servicos`) — ficha completa

**Referência:** não existe captura própria no lab. A tela segue o padrão de `pro-11-perfil` (lista em cartões, cabeçalho de página, barra inferior da profissional) e é declarada como **tela nova** para aprovação por captura.

**Acesso:** o Perfil (`perfil-profissional.tsx:300`, "Serviços que você faz") abre esta tela. Só o papel profissional acessa.

**Dados:** `GET /api/profissional/servicos` hoje devolve só os serviços que ela **já executou** (`servicosProfissional.ts:21-43`), com `totalExecucoes`. O nome "Serviços que você faz" sugere os serviços **habilitados** (`ProfissionalServico`).

> **Decisão pendente (Thyago):** a tela lista
> **(a) serviços habilitados** (`ProfissionalServico`), com as execuções de cada um. Exige ampliar o contrato do backend: incluir habilitados sem execução e `habilitado: boolean`. Recomendado, porque mostra também o que ela pode fazer e ainda não fez.
> **(b) só os executados**, como hoje. Sem mudança no backend.

| Item | Contrato |
| --- | --- |
| Estrutura | `features/profissional/api/servicos.ts` (schema zod `servicosProfissionalSchema`), `hooks/use-servicos-profissional.ts` (TanStack, chave `qk` por salão + profissional), `screens/servicos-profissional.tsx`, `components/cartao-servico.tsx`; exportado pela fachada e usado por `src/app/profissional/servicos/page.tsx` |
| Moldura | mesma moldura das outras telas da profissional (`AppShell`/barra inferior v3), não `profissional-nav` |
| Cabeçalho | "Serviços que você faz" + "N de M serviços do salão" (M = `totalServicosSalao`) |
| Cartão | nome, duração, preço base (`Money`/`formatBRL`), "feito N vezes"; com a opção (a), o selo "ainda não feito" quando `totalExecucoes = 0` |
| Rodapé | "Para mudar seus serviços, fale com a gestora." (ela não edita aqui) |
| Estados | carregando (`ReadStateView`), erro + tentar de novo ("Não foi possível carregar seus serviços"), vazio ("Você ainda não tem serviços", com a), "Seus serviços aparecem aqui depois do primeiro atendimento", com b), desatualizado |
| Visual | só tokens; zero ocorrência de UI-001..003 nos arquivos novos |

**Pronta quando:** teste de componente dos quatro estados e do cartão; Playwright em 320/390 com papel profissional real (fixture de `auditoria-mvp`); axe sem crítico/sério; captura enviada para aprovação de Thyago; Perfil → Serviços → voltar funciona por teclado.

## Aceite

- AC-02.1: nenhum item da tabela A existe; `tsc`, `vitest`, `build`, `test:arch` PASS; E2E completo PASS.
- AC-02.2: `/dashboard` responde 404; o shell não lista mais `/dashboard`.
- AC-02.3: `/profissional/servicos` no v3 aprovado por Thyago a partir da captura; nenhum import de `components/profissional*`.
- AC-02.4: baseline de `test:ui` regravada com queda registrada no handoff.
