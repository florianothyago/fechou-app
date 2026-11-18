---
id: UI-FUND-02
status: done
date: 2026-11-17
updated: 2026-11-17
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# UI-FUND-02 — Limpeza de legado e Serviços da profissional v3

> **Objetivo deste documento:** remover o código de front-end que nenhuma rota usa e substituir a última tela v2 ativa (`/profissional/servicos`) por uma tela v3 que lista os serviços em que a profissional está habilitada.

Depende de [UI-FUND-01](UI-FUND-01-METODOLOGIA.md). Decisões de Thyago em 2026-11-17: apagar `/dashboard`; refazer Serviços no v3; a tela lista os **serviços habilitados**, opção (a).

## A. Remoções

Levantamento de 2026-11-17 na `main` `50d21eb`. Antes de apagar cada item, a fatia confirma com `grep` (alias `@/` e caminho relativo) que nenhum arquivo fora da lista importa o item.

| Item | Por que sai |
| --- | --- |
| `src/app/dashboard/page.tsx` + entrada `/dashboard` em `src/features/shell/access.ts:105` | Página v2 sem link (decisão de Thyago) |
| `src/components/financial-overview.tsx`, `src/components/bottom-nav.tsx`, `src/hooks/useTema.ts` | Só `/dashboard` usa |
| `src/components/config-drawer.tsx`, `src/components/servico-form.tsx` | Nenhum import |
| `src/hooks/useSession.ts` | Só `config-drawer` usa |
| `src/lib/prisma-retry.ts` + exceção em `src/__tests__/architecture/dec-024-architecture.test.ts` (~508) | Nenhum import |
| `src/features/financeiro/components/{finance-workspace,financial-overview,repasse-control}.tsx` | Cadeia v2 que só se usa entre si |
| `src/features/financeiro/clients/{financial-client,finance-read-controller}.ts` | Idem |
| `src/features/agenda/components/agenda-calendar-view.tsx`, `src/features/agenda/clients/{agenda-client,agenda-read-controller}.ts` | Idem |
| `src/features/shared/feedback/read-controller.ts` | Leitor antigo; sobra quando os dois acima saem. `read-state.ts` fica (usado por `shared/query` e pelo kit) |
| `src/components/profissional-nav.tsx`, `src/components/profissional/portal-ui.tsx` | Só a Serviços v2 usa; saem com a parte B |
| `src/components/ui/*` sem import, **exceto** os previstos em `UI-STACK-V3`: `calendar`, `carousel`, `chart`, `input-otp`, `table`, `tabs`, `toggle-group` | `accordion`, `alert`, `alert-dialog`, `aspect-ratio`, `avatar`, `breadcrumb`, `checkbox`, `collapsible`, `context-menu`, `dropdown-menu`, `form`, `hover-card`, `menubar`, `navigation-menu`, `pagination`, `progress`, `radio-group`, `resizable`, `scroll-area`, `select`, `sidebar`, `slider`, `switch`, `textarea`; `src/hooks/use-mobile.ts` se só `sidebar` usar |
| Testes do código removido: `tests/prisma-retry.test.ts`, `tests/config-drawer-session.test.tsx`, `tests/use-session.test.tsx`, `tests/financeiro-page.test.tsx`, `src/features/financeiro/components/finance-workspace.test.ts`, `src/features/financeiro/clients/finance-read-controller.test.ts`, `src/features/agenda/agenda-read.test.ts`, `src/features/shared/feedback/__tests__/read-controller.test.ts` | Ver casos de borda A1–A2 |

Fica fora: remover dependências do `package.json` (decisão 5 de `UI-STACK-V3`). Pacotes que ficarem sem uso vão para uma lista no handoff.

### Casos de borda — remoções

| # | Caso | Comportamento esperado |
| --- | --- | --- |
| A1 | Teste removido cobre regra ainda viva (dinheiro, permissão, recuperação de comando) | Cenário migra para o teste da tela v3 equivalente **antes** de apagar; o handoff lista o cenário e o novo teste |
| A2 | Teste removido só cobre o código removido | Apaga junto, sem migração |
| A3 | Primitivo `ui/` importado só por outro primitivo removido (ex.: `sidebar` → `sheet`, `tooltip`) | O importado fica se outro arquivo vivo usar; senão sai |
| A4 | `/dashboard` acessado por favorito ou link antigo | 404 padrão do app; nenhum redirecionamento (decisão: apagar) |
| A5 | `access.ts` sem `/dashboard` | Shell e proxy não listam nem protegem a rota; nenhum outro prefixo muda |
| A6 | `useTema` some | Nenhuma tela v3 usa tema escuro; confirmar com `grep` que `dark:`/`toggleTema` não dependem dele |

## B. Serviços da profissional (`/profissional/servicos`) — ficha completa

### B.1 Regra de negócio

A decisão (a) **muda a `BR-PRO-004`** de `docs/product/Business-Rules.md`, que hoje diz: "A lista individual deriva de servicos ativos que a profissional ja executou em atendimentos finalizados; nao e um cadastro de habilitacoes".

Novo texto proposto: **"BR-PRO-004 — Serviços da profissional. A lista individual mostra os serviços ativos em que a profissional está habilitada (`ProfissionalServico`) no próprio salão, com a quantidade de atendimentos finalizados de cada um. A profissional não edita a lista; habilitação é feita pela gestora (COR-01)."**

A fatia só começa depois que Thyago confirmar esse texto.

### B.2 Contrato do backend

`GET /api/profissional/servicos`, papel profissional. Único consumidor hoje: a página v2 (`src/app/profissional/servicos/page.tsx`) e o teste `tests/profissional-apis.test.ts`. A mudança de significado é segura.

```ts
{
  servicos: Array<{ id: string; nome: string; precoBase: number; duracaoMinutos: number; totalExecucoes: number }>
  totalServicosSalao: number
}
```

- `servicos`: serviços com `ProfissionalServico` da profissional no salão e `servico.ativo = true`, ordenados por nome (`localeCompare` pt-BR).
- `totalExecucoes`: atendimentos `finalizado` da profissional naquele serviço, no salão.
- `totalServicosSalao`: serviços ativos do salão.
- Mesmo formato de hoje; muda só o critério de seleção. Implementação em `src/modules/catalogo/infrastructure/actions/servicosProfissional.ts`, respeitando `test:arch`.
- `GET /api/profissional/me` → `resumo.servicosVinculados` (usado no Perfil, "Serviços que você faz") passa a usar o mesmo critério, para o Perfil e a tela não divergirem. Origem: `PrismaFinanceiroRepository.ts:188`.

### B.3 Tela

| Item | Contrato |
| --- | --- |
| Estrutura | `features/profissional/api/servicos.ts` (zod `servicosProfissionalSchema`), `hooks/use-servicos-profissional.ts` (TanStack, chave `qk` por salão + profissional), `screens/servicos-profissional.tsx`, `components/cartao-servico.tsx`; exportado pela fachada e usado por `src/app/profissional/servicos/page.tsx` |
| Moldura | a mesma das outras telas da profissional (`AppShell` + barra inferior v3), sem `profissional-nav` |
| Referência visual | não há captura própria no lab; segue `pro-11-perfil` (cabeçalho de página, lista em cartões); tela nova aprovada por captura |
| Cabeçalho | "Serviços que você faz" + "N de M serviços do salão" |
| Cartão | nome, duração ("45 min", "1 h 30 min"), preço do salão (`formatBRL`), "feito N vezes" ou o selo "ainda não feito" |
| Rodapé | "Para mudar seus serviços, fale com a gestora." |
| Voltar | botão voltar para o Perfil |
| Visual | só tokens; zero ocorrência de UI-001..008 nos arquivos novos |

### B.4 Casos de borda — Serviços

| # | Caso | Comportamento esperado |
| --- | --- | --- |
| B1 | Nenhuma habilitação | Vazio: "Você ainda não tem serviços" + rodapé; cabeçalho "0 de M" |
| B2 | Habilitada em serviço nunca feito | Cartão com selo "ainda não feito" (`totalExecucoes = 0`) |
| B3 | Já executou serviço em que não está mais habilitada | Não aparece (a lista é de habilitações); histórico continua em Ganhos/Histórico |
| B4 | Habilitação em serviço inativado | Não aparece; `totalServicosSalao` também não conta |
| B5 | Atendimentos cancelados, faltas ou em andamento | Não entram em `totalExecucoes` |
| B6 | Habilitação ou serviço de outro salão | Não aparece (filtro `salonId` em habilitação, serviço e atendimento) |
| B7 | Sublocada | Mesma lista e mesmo critério |
| B8 | Comissionada habilitada em serviço sem régua (não reservável online) | Aparece; a tela não fala de reservabilidade |
| B9 | Profissional inativada durante a sessão | API 401 pela revogação imediata (COR-04); o shell leva ao login |
| B10 | Gestora ou recepção abre a URL | Shell mostra "sem acesso" (`access.ts`); a API responde 403 |
| B11 | Falha de rede ou 5xx | Erro com "Não foi possível carregar seus serviços" + "Tentar de novo"; nunca vira lista vazia |
| B12 | Resposta fora do schema | Tratada como erro de leitura (zod), não quebra a tela |
| B13 | Nome longo a 320 px | Quebra em até 2 linhas sem rolagem horizontal; preço e contagem continuam visíveis |
| B14 | 40+ serviços habilitados | Lista rola na página, sem paginação |
| B15 | Preço com centavos (R$ 89,90) | Mostra os centavos; R$ 90,00 mostra "R$ 90" (mesmo `money` do kit) |
| B16 | Gestora altera habilitação enquanto a tela está aberta | Ao recarregar ou voltar à tela, reflete a mudança; tempo real fica fora do escopo |
| B17 | Perfil e tela | Contagem do Perfil = número de cartões da tela |

### B.5 Pronta quando

- Testes de integração PostgreSQL do contrato: B1–B7 e B17, com fixtures criando habilitações pelo mesmo caminho da gestora (`PrismaFotosV3`/onboarding), não por insert direto.
- Testes de componente: estados (carregando, vazio, erro, desatualizado, lista), B2, B11–B15.
- `tests/profissional-apis.test.ts` atualizado para o novo critério.
- Playwright com profissional real em 320 e 390 px: Perfil → Serviços → voltar por teclado; axe sem crítico/sério; B10 com gestora.
- Captura enviada a Thyago e aprovada.

## Aceite

- AC-02.1: nenhum item da tabela A existe; `tsc`, `vitest`, `build`, `test:arch`, `test:ui` PASS; E2E completo PASS.
- AC-02.2: A1 cumprido; o handoff lista os testes apagados e os cenários migrados.
- AC-02.3: `/dashboard` responde 404 (A4) e não aparece em `access.ts` (A5).
- AC-02.4: BR-PRO-004 atualizada com o texto confirmado por Thyago.
- AC-02.5: B.5 completo; nenhum import de `components/profissional*`; tela aprovada pela captura.
- AC-02.6: baseline de `test:ui` regravada com queda registrada no handoff.
