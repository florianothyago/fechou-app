---
title: COR-05 - Eventos e reconexão
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# COR-05 — Eventos e reconexão

> **Objetivo deste documento:** demonstrar atualização consistente após perda de conexão, sem usar eventos como recibo financeiro ou autorização de acesso.

Execução: Lote 1, frente C, com fechamento de revogação no lote 2 após COR-04. Avançar nos cenários independentes; não marcar a COR concluída enquanto EVT-05 estiver pendente. Modelo das frentes: GPT-6.1 Terra, raciocínio alto. [Responsabilidades e integração](EXECUTION-BATCHES.md).

## Contratos e caminhos

[Regras comuns](README.md), [DEC-030](../../../adr/DEC-030-Canal-de-Eventos-ao-Vivo-por-Salao.md) e [API-CONTRACTS](../API-CONTRACTS.md). SSE é o canal de eventos do servidor para o navegador; outbox é o registro transacional que alimenta esse canal. Evento sinaliza atualização: a consulta autenticada continua sendo a fonte do dado.

Áreas: `src/shared/events/transactional-outbox.ts`, `src/shared/live/index.ts`, `src/app/api/eventos/route.ts`, `src/features/shared/live/live-events-provider.tsx` e `event-keys.ts`. O runtime usa paginação de 100, sobreposição de 5 s, memória de 500 IDs e batimento de 25 s; esses valores são observações, não garantia de retenção ilimitada.

## Casos e aceite

| ID | Caso | Resultado exigido |
| --- | --- | --- |
| EVT-01 | Queda antes/depois de commit e evento publicado durante reconexão | Estado final reflete o banco; transação revertida não gera atualização de sucesso |
| EVT-02 | Reconectar com `Last-Event-ID`, timestamps iguais e mais de 100 eventos | Não perder eventos elegíveis na paginação; ordem/cursor consistentes |
| EVT-03 | Sobreposição, duplicatas, mais de 500 IDs e commit atrasado | Consultas convergem; entrega repetida não duplica efeitos de negócio |
| EVT-04 | Cursor inexistente ou de outro salão, G/C/R e troca de conta | Não expor evento/recurso alheio; excluir financeiro da recepção e atendimento alheio de R |
| EVT-05 | Conexão prolongada, perda de rede e sessão revogada | Encerramento/retomada conforme autorização; sem requisições infinitas ou falso sucesso |
| EVT-06 | Página perde eventos além da janela/retorno à aba | Nova consulta recupera estado atual; não prometer replay indefinido sem contrato de retenção |

Reutilizar `src/shared/events/__tests__/outbox.test.ts`, `src/app/api/eventos/__tests__/route.test.ts`, `src/features/shared/live/__tests__/live-events-provider.test.ts` e `tests/integration/outbox.test.ts`. Acrescentar integração HTTP/PostgreSQL e jornada de reconexão real onde mocks não provam cursor/commit. Usar relógio controlado nos casos longos; tempos reais apenas para comprovar a integração necessária.

Saída: EVT-01..06 vinculados a testes/resultados e limites de entrega documentados. Defeito reproduzido permite correção dentro da DEC-030; mudar retenção, garantia de entrega ou desenho da outbox exige definição própria. COR-04 decide revogação; esta spec verifica sua integração.

## Precisão recomendada pela revisão QA

Origem: [diagnóstico independente](../../../quality/QA-COVERAGE-2026-11-06.md), QA-08. Recomendações ainda não implementadas.

O mock de findMany do teste HTTP só filtra salão/data e ignora take/orderBy/OR. Manter esse teste para projeção e acrescentar prova HTTP/PostgreSQL de EVT-02/03/05/06: 101 ou mais eventos, timestamps iguais, mais de 500 IDs, reconexão e convergência da página. Testar outbox real isoladamente não demonstra o canal SSE completo.

## Snapshot de execução de 2026-11-06

Cenários independentes e limites no [relatório](../../../quality/COR-LOTE-1-2026-11-06.md), com paginação real, marcador após eventos vetados, commit atrasado, rajada/convergência e troca de conta. EVT-05/revogação permanece pendente de COR-04; tarefa blocked na fila. Sem ampliação de retenção ou mudança de outbox compartilhada.
