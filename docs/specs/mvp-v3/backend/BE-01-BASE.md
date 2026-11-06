---
id: BE-01
status: specified
date: 2026-10-29
marco: M1
executor: codex-gpt-terra-6.1-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# BE-01 — Base: dependências, proxy, fuso, papéis, configurações e canal ao vivo

Resultado: a base que todas as telas v3 usam fica pronta — dependências atualizadas, `proxy` no lugar do `middleware`, fuso e configurações por salão, papel de recepcionista com projeção por papel e o canal de eventos ao vivo. Regras comuns em [_COMUM](_COMUM.md).

## Pacote de contexto
[identidade](../../../modules/identidade.md) e [shared](../../../modules/shared.md) § Extensão v3; [DEC-027](../../../adr/DEC-027-Papel-Recepcionista-e-Projecao-por-Papel.md); [DEC-030](../../../adr/DEC-030-Canal-de-Eventos-ao-Vivo-por-Salao.md); [CORE-02](../core/CORE-02-TEMPO-E-CAIXA.md) (TMP-B); cartões [next-16](../../../reference/ui-stack-v3/next-16.md) e [dados-ao-vivo](../../../reference/ui-stack-v3/dados-ao-vivo.md); `src/middleware.ts`, `src/lib/authz.ts`, `prisma/schema.prisma`, `src/shared/civil-time/`.

## Tarefas e aceite

1. **M1.DEPS — pacote de dependências:** React 19.3.x, Recharts 3.x (ajustar `src/components/ui/chart.tsx`), TanStack Query 5 mais recente, `@date-fns/tz` novo. AC: `next build`, Vitest e `tsc` verdes; nenhuma outra dependência alterada; notas de quebra registradas no handoff.
2. **M1.PROXY — `middleware` → `proxy`:** renomear para `src/proxy.ts` com `export function proxy`, mesmo comportamento (`DEC-014`), atualizar o teste de arquitetura que cita o arquivo (`ARCH-006`). AC: `npm run test:arch` e `middleware.rbac.test.ts` (renomeado) verdes; headers internos continuam limpos e reinjetados.
3. **TMP-B — fuso por salão (encerra D-01):** `Salon.timeZone` IANA padrão `America/Sao_Paulo`, levantamento do legado sem atribuição silenciosa, `civil-time` com fuso do salão. AC: CORE-02 TMP-B; dias, lembretes e cortes no fuso do salão; teste com dois fusos.
4. **M1.ROLE — recepcionista e projeção:** `Usuario.papel`, allowlist `recepcionista`, convite com `role`, função `projetarPara` e testes de chave ausente. AC: `DEC-027` § Verificação.
5. **M1.CONFIG — configurações v3:** campos de `Salon` (janela 60 d, antecedência 2 h, cancelamento 24 h, troco, aniversário, lista de espera), `HorarioFuncionamento`, `Feriado`, `ConfiguracaoHistorico`; `GET/PUT /api/configuracoes` por seção e `/api/configuracoes/historico`; pendências v3 em `/api/onboarding/status` (absorve o restante de **CID-D**). AC: faixas inválidas `400`; toda alteração grava histórico com antes/depois; leitura legada `horaAbertura/horaFechamento` preservada.
6. **M1.LIVE — canal ao vivo:** `GET /api/eventos` (SSE) lendo a outbox por cursor, filtro por papel, `Last-Event-ID`, batimento. AC: `DEC-030` § Verificação.

Ordem: DEPS e PROXY em paralelo; TMP-B → ROLE → CONFIG (mesmo dono de schema); LIVE depois de ROLE.

## Testes focais
`tests/unit/identidade/*recepcionista*`, `*projecao*`, `*configuracoes*`, `src/app/api/eventos/__tests__/*`, teste de arquitetura. PostgreSQL só no fechamento do marco.

## Não escopo
Telas (UI-00.D, Sonnet); Supabase Auth/recuperação (D-03); envio real de mensagem.
