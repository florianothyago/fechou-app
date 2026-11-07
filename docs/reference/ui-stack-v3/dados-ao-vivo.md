---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Dados ao vivo: TanStack Query + base própria + canal SSE

Versão instalada: **@tanstack/react-query 5.101.2** (sobe para a última 5.x no pacote de dependências do M1). Fontes: guia oficial do Next `node_modules/next/dist/docs/01-app/02-guides/client-side-data-fetching/tanstack-query.md`; documentação https://tanstack.com/query/latest; base própria em `src/features/shared/`. Desenho aprovado em [UI-STACK-V3](../../specs/mvp-v3/ui/UI-STACK-V3.md) § Dados ao vivo.

## Papéis

| Peça | Faz | Não faz |
| --- | --- | --- |
| TanStack Query | cache por chave, deduplicar, manter dado anterior ao recarregar, refazer em segundo plano | não envia comandos que mexem em dinheiro/agenda |
| Base própria `commands/` (`useCommandController`, intenção + chave de idempotência + recuperação) | toda escrita | não guarda leitura |
| `http/requestJson` + `HttpError` | transporte e erro tipado | — |
| Canal SSE por salão | avisar o que mudou | não carrega dados sensíveis |

## Regras

1. **Provider** conforme o guia do Next: `QueryClient` novo por render no servidor e único no navegador, no layout autenticado mais próximo.
2. **Chaves por fábrica**, sempre com o salão: `qk.agenda(salaoId, dia)`, `qk.financeiro.painel(salaoId, periodo)`. Nada de chave escrita à mão na tela.
3. **`queryFn` usa `requestJson`** com o decodificador zod do recurso; erro sai como `HttpError`.
4. **Estados da tela continuam os de [`read-state.ts`](../../../src/features/shared/feedback/read-state.ts):** `loading` (sem dado), `ready`, `refreshing` (tem dado e busca), `stale` (tem dado e a última busca falhou), `error` (sem dado). Um adaptador converte o resultado do Query para `ReadState`; **erro nunca vira lista vazia nem R$ 0,00**.
5. **Padrões de cache:** `staleTime` de 30 s para painéis e 5 min para cadastros; `placeholderData: keepPreviousData` ao trocar dia/período; `refetchOnWindowFocus` ligado.
6. **Depois de um comando confirmado** (recibo da base própria), invalidar só as chaves do mapa evento → chaves. Atualização otimista apenas onde a ação é reversível e barata (ex.: marcar "Chegou"); dinheiro nunca é otimista.
7. **Canal SSE** `GET /api/eventos` (Route Handler, runtime Node, sem cache):
   - autenticado pela sessão (cookie) e escopado ao salão pelos headers do proxy (DEC-014);
   - eventos `{ id, tipo, recurso, recursoId, ocorridoEm }`, sem dados de cliente; `id` = cursor da outbox para retomar com `Last-Event-ID`;
   - cabeçalhos `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`; comentário de batimento a cada 25 s;
   - origem no MVP: leitura da outbox por cursor; trocar por LISTEN/NOTIFY ou Supabase Realtime depois sem mudar o contrato.
8. **No navegador:** um único `EventSource` por aba, aberto no layout autenticado; cada evento chama `invalidateQueries` das chaves do mapa. Sem conexão: `refetchInterval` de 30 s nas telas ao vivo e selo "atualizado há X min". Aba escondida: pausar.
9. **Mapa evento → chaves** mora num arquivo único (`src/features/shared/live/event-keys.ts`, a criar), testado.

## Mapa evento → telas (MVP)

| Evento | Atualiza |
| --- | --- |
| `agendamento.criado`, `agendamento.alterado` | Início, Agenda (dia/semana), Clientes, ficha |
| `atendimento.chegada` | Início (Na espera), Agenda |
| `atendimento.concluido` | Início, Agenda, Financeiro (Dia, Visão geral), ganhos da profissional |
| `caixa.fechado`, `despesa.lancada` | Financeiro (Dia, Despesas, Visão geral) |
| `repasse.registrado` | Financeiro (Repasses), ganhos da profissional |
| `mensagem.status` | Mensagens, ficha |
| `lista-espera.vaga` | Agenda, notificações |
