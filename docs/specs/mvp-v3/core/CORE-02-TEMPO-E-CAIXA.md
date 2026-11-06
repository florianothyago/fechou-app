---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# CORE-02 — Tempo civil, instantes e caixa coerentes

Base ee09ad4. Fonte: IMP-01, IMP-07/08/09 e T-01..10 da SPEC-CIVIL-TIME-E2E. Status: regressões/helpers READY; schema/default/legado WAIT_DECISION D-01; conferência expandida WAIT_DECISION D-02.

## Contrato e trabalho permitido agora

Agenda continua persistindo hora civil UTC wall-clock. Outbox/ledger/lease/token/createdAt continuam instantes reais. Nunca deslocar `new Date()` global, converter JSON de centavos por nome ou somar offset fixo -03. Helpers explícitos devem receber `IanaTimeZone`, `Instant` e `CivilDate`/data-hora civil com tipos distintos na aplicação. A fonte de fuso pertence ao salão; default/migração não podem ser assumidos.

Ler IMP-01 completo, SPEC-CIVIL-TIME-E2E (T-01..10), `src/shared/civil-time/agenda-time.ts`, schema, consultas de financeiro/agenda e políticas de clientes/comunicação. Dono temporal único: `src/shared/civil-time/**` e testes próprios. Dono DB único escreve `prisma/schema.prisma` e migrations após contrato/destino confirmados. Cada módulo integra helpers em sua própria tarefa; não concorrer com ARC/CORE do mesmo módulo.

## Fatias

- **TMP-A READY:** testes parametrizados e helpers puros de instante→hora/data civil e limites de dia/mês local→instantes, usando fuso IANA explícito nos testes, sem fonte/default ou migration. Fechar API exportada antes dos consumidores. Testar processo UTC/São Paulo, Manaus, salto de dia/ano e offset histórico; ambiguidades/inexistência de horário são erros explícitos conforme contrato original. Sem biblioteca nova até medir necessidade e ler documentação oficial da opção.
- **TMP-B D-01:** schema aditivo e resolução de fuso validado; levantamento de salões/legado, confirmação do valor por salão, nenhum backfill por palpite. Script dry-run com contagens/escopo sem PII, compatibilidade de versões e reversão não destrutiva. Se D-01 não respondida, tarefa permanece bloqueada; TMP-A e demais correções independentes seguem.
- **TMP-C depois A/B:** integrações por módulo, cada executor único: agenda formata/preserva civil; financeiro filtra instantes em limites do dia local e identifica caixa versus competência; clientes compara dias civis; comunicação usa civil para ocorrência e real para lease/retries. Não reexecutar gate de todos módulos a cada função; regressão focal por fatia e gate completo na integração.
- **CAX-A independente D-02:** preservar fechamento atual, ledger append-only e estorno compensatório; expor operações existentes com recibos estáveis na UI. D-01 ainda rege corte temporal correto. Não inventar dinheiro informado por forma de pagamento que schema histórico não tem.
- **CAX-B D-02:** só após escolha simples/expandida, detalhar snapshot imutável por forma com esperado/informado/diferença, saldo inicial e tratamento de movimentos tardios. Não reinterpretar histórico ou permitir editar fechamento/ledger sem política definida.

## Aceites

TMP-A satisfaz apenas helpers/regressões pertinentes, não T-01..10 integral. TMP-C deve mapear individualmente T-01..10→teste real→resultado, incluindo SQL de lembretes/caixa no limite, dia pós-atendimento local, futuro que bloqueia promoção e zero regressão de E13/E14. Dois tenants em fusos distintos precisam resultados corretos no mesmo instante. Leases/expiração mantêm duração física. E2E-12 valida a hora em navegadores UTC e São Paulo, não só snapshots.

CAX-A/B preservam AC-07.1..4 (ver IDs exatos em IMP-07) e reconciliam centavos por SQL. Cada decisão informa resposta literal/data/autor, sem promover recomendação a aprovação. Nenhuma escrita em banco remoto nesta fatia.

## Reversão e prompt

Manter valores civis e timestamps existentes, schema aditivo e rollout compatível; não apagar dados para voltar. Uma regressão de fuso bloqueia ativação da automação/corte financeiro afetado.

> Execute só TMP-A/B/C ou CAX-A/B atribuído e os paths do módulo designado. Leia contrato temporal e os AC originais, preserve DA-01.A e centavos. Se fuso/default/legado ou caixa expandido não estiver decidido, não implemente suposição: entregue regressão/helper independente e informe o bloqueio. Prove banco real onde o aceite exige SQL.
