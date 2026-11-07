---
title: ARC-00 - Contrato de transação e operação durável
status: specified
base: ee09ad4
date: 2026-10-27
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# ARC-00 — Contrato fechado para transações e recibos

## Resultado, estado e prioridade

Permitir que aplicação orquestre os comandos com ports de dados específicos, mantendo no adaptador abertura/retry/commit da transação e persistência de recibo/eventos. Esta é a dependência técnica das extrações ARC-01/02/04, não uma nova arquitetura de produto nem um bloqueio a correções IMP independentes. Não refazer as seis waves, não trocar banco/ORM e não adicionar framework de DI.

Base verificada `ee09ad4`: seis módulos, ports tipados, `executeOperation` ainda recebe `Prisma.TransactionClient`; autorização acontece dentro da transação antes de consultar/devolver recibo; resultado JSON e eventos são persistidos atomicamente. Evidência: `src/shared/events/transactional-outbox.ts`. Os 17 casos estáticos existentes não provam toda separação. Os novos AC abaixo estão especificados, não executados.

## Leitura mínima e ownership

Leia `AGENTS.md`, `docs/execution/STATE.md`, `docs/specs/transactions/REM-001E.md` (E-03..E-14), `docs/adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md` (DA-01.A), `src/shared/events/transactional-outbox.ts`, `src/shared/serializable-retry/with-serializable-tx.ts`, `tests/integration/outbox.test.ts`, `src/shared/events/__tests__/outbox.test.ts`.

Dono único de escrita durante esta tarefa:

- novos `src/shared/application/ports/IDurableOperation.ts` e `IUnitOfWork.ts`;
- novo `src/shared/infrastructure/operations/PrismaOperationRunner.ts` e seus testes;
- `src/shared/events/transactional-outbox.ts` somente para delegar sem mudar exports antigos;
- testes shared de contrato e `tests/integration/outbox.test.ts`.

Os executores de módulos não editam esses caminhos. Nunca compartilhar o mesmo banco de teste em duas suítes simultâneas; o coordenador agenda a validação PostgreSQL.

## Interface proposta obrigatória

```ts
// shared/application/ports/IDurableOperation.ts: nenhum import Prisma/Next/React.
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | JsonObject;
export interface JsonObject { readonly [key: string]: JsonValue }
export interface OperationIdentity {
  readonly salonId: string;
  readonly actorId: string;
  readonly operationScope: string;
  readonly operationId: string;
}
export interface DurableCommand extends OperationIdentity { readonly input: JsonObject }
export type EventType = 'agendamento.criado' | 'agendamento.alterado'
  | 'agendamento.lembrete' | 'atendimento.concluido';
export interface DomainEventDraft {
  readonly eventType: EventType;
  readonly schemaVersion: 1;
  readonly salonId: string;
  readonly aggregateType: 'Agendamento';
  readonly aggregateId: string;
  readonly occurredAt: Date; // instante técnico; nunca horário civil reetiquetado
  readonly payload: JsonObject;
}
export interface ReceiptCodec<R> {
  encode(result: R): JsonValue;
  decode(stored: JsonValue): R;
}
export interface OperationOutcome<R> {
  readonly result: R;
  readonly events: readonly DomainEventDraft[];
}
export interface OperationCallbacks<Tx, R> {
  authorize(tx: Tx): Promise<void>;
  mutate(tx: Tx): Promise<OperationOutcome<R>>;
}
export interface IDurableOperation<Tx> {
  execute<R>(command: DurableCommand, codec: ReceiptCodec<R>, callbacks: OperationCallbacks<Tx, R>): Promise<R>;
}
export interface Clock { now(): Date }

// shared/application/ports/IUnitOfWork.ts: para comandos hoje sem recibo.
export interface IUnitOfWork<Tx> {
  run<R>(work: (tx: Tx) => Promise<R>): Promise<R>;
}
```

`Tx` é o port específico do módulo, por exemplo `FinanceiroTx`, e nunca `TransactionClient`, `unknown`, dicionário de delegates ou wrapper que exponha `where/include/select/$queryRaw`. O genérico do runner liga callbacks ao port; não torna a persistência um executor de strings. A factory `(client: Prisma.TransactionClient) => FinanceiroTx` existe somente em infraestrutura/composição. Toda instância do Tx é vinculada ao tenant/contexto, à mesma conexão e à mesma tentativa; não pode escapar do callback nem chamar o cliente global.

O `Clock` fornece somente instante real. Cálculo civil continua nos helpers/políticas atuais até a correção IMP-01; esta refatoração não escolhe fuso, não converte legado e não transforma `dataHora` civil em instante por cast. `occurredAt`, lease, retry e audit timestamps preservam a semântica de instante.

## Algoritmo invariável do adaptador

1. Validar identidade e JSON finito/canônico antes de fingerprint; excluir undefined, Date, bigint, NaN e Infinity do JSON durável. Preservar algoritmo de fingerprint, escopos, IDs/eventIndex e envelopes atuais; não adicionar campos ao comando existente por default.
2. Abrir `withSerializableTx`, construir o Tx vinculado àquela tentativa e executar `authorize(tx)` **em toda tentativa e antes da consulta de replay do runner e de devolver/decodificar o recibo**. A consulta restrita de vínculo feita pelo próprio autorizador público em ARC-02 integra a autorização; não é decode/retorno de resultado.
3. Consultar recibo por `(salonId, operationScope, operationId)`. Havendo registro, conferir ator, fingerprint e resultado não nulo; somente após autorização fazer `codec.decode` e retornar. Nunca executar `mutate` no replay.
4. Sem recibo, criar reserva de recibo na mesma transação; executar callback `mutate` da aplicação. Codificar o resultado, validar JSON não nulo e envelope/eventos; validar round-trip do codec dentro da transação antes de persistir. O encode não deve perder campos existentes. Não capturar erro para transformar rollback em sucesso.
5. Persistir negócio, recibo e eventos na mesma transação; devolver o resultado pelo mesmo codec. Sucesso sem mudança efetiva também grava recibo; no-op não cria evento artificial.
6. P2034/40001 e corrida P2002 mantêm os limites atuais; nova tentativa usa nova transação/Tx. Não continuar consultas numa transação abortada nem regenerar operationId. Falha fora da allowlist de retry propaga na primeira tentativa.
7. Gateway, email, webhook e efeitos externos ficam fora dos callbacks. Somente depois do commit o consumidor processa Outbox. Não prometer exactly-once externo.

A autorização pública de replay de criação de reserva precisa consultar o vínculo original antes do codec, como hoje. ARC-02 define um método de port **específico** que lê somente `receipt exists / stored actor / booking id / current public actor`; não expor método genérico de recibos nem decodificar a resposta antes de autorizar.

## Fatias pequenas para executor

| ID | Entrega atômica | Entrada fechada | Saída/condição de avanço |
| --- | --- | --- | --- |
| ARC-00.A | Tipos e testes do contrato JSON/codec | Interface desta spec e casos REM-001E | Tipos sem Prisma/HTTP/any; falhas de JSON reproduzidas |
| ARC-00.B | Runner Prisma e compatibilidade | A; algoritmo existente de executeOperation | Mesmo conjunto de recibos/eventos e exports antigos funcionando; nenhum módulo migrado ainda |
| ARC-00.C | Prova PostgreSQL e contrato congelado | B; banco descartável conferido | AC-00.1..8, diff de envelopes sem mudança e SHA de integração fornecido aos módulos |

Não iniciar B/C em paralelo com outra edição de shared/events. ARC-01/02 podem preparar fixtures/regressões antes de C, mas só integrar nova chamada de runner após C. Correções de UI/idempotência/segurança independentes não aguardam a migração de todos os módulos.

## Aceite e prova

- **AC-00.1:** compile de um port/fake sem importar `@prisma/client`; TypeScript rejeita port genérico Prisma-like e ausência de `authorize`.
- **AC-00.2:** em PostgreSQL, falha em gravação de evento/recibo deixa zero novas alterações de negócio, zero evento e zero recibo incompleto; sucesso persiste os três.
- **AC-00.3:** autorização revogada no replay falha antes de invocar codec.decode; spy de domínio sozinho prova ordem, caso PostgreSQL prova reautorização real.
- **AC-00.4:** mesmo comando/chave retorna recibo; payload diferente dá conflito; ator/tenant diferente não recupera resultado; criação concorrente preserva um único recibo.
- **AC-00.5:** E-13: SELECT JSON direto continua em centavos; colunas e HTTP mantêm a conversão atual. Campo com nome monetário em JSON não sofre divisão automática pelo client extension.
- **AC-00.6:** E-14: B→B registra recibo, B→C altera e emite uma vez, replay da primeira operação devolve o recibo original e mantém C; nenhum evento do no-op.
- **AC-00.7:** relógio técnico fixado no fake mantém occurredAt/leases como instantes; nenhuma política temporal/fuso do legado muda nesta refatoração.
- **AC-00.8:** `executeOperation` legado e runner novo produzem envelopes equivalentes sobre fixtures congeladas. Casos negativos não podem ser removidos para obter verde.

Comandos: `npm run test:arch`, `npx vitest run src/shared/events/__tests__/outbox.test.ts`, suíte PostgreSQL na instância conferida pelo runner do projeto, suíte completa e `npx tsc --noEmit`. Seguir o runner; não herdar `.env` remoto. Registrar SHA/comando/contagem/falha inicial/limite. Não declarar estes novos casos PASS sem executá-los.

## Fora, rollback e escalonamento

Fora: migration, TTL de recibo/evento, novo motor de mensagens, autenticação por operationId, novo contrato HTTP e adoção simultânea de todos os módulos. Rollback mantém o runner antigo/export compatível e reverte apenas composição dos módulos migrados; não apagar recibos/eventos/dados. Não manter duas implementações divergentes: a compatibilidade delega ao mesmo núcleo.

Parar e informar o coordenador se o codec não consegue ler um recibo existente, se a refatoração muda fingerprint/escopo/índice de evento, se exige migration ou nova política de produto, ou se autorização depender de dado removido pelo design. Fornecer menor exemplo e alternativa; não improvisar uma política em modelo menor.

## Prompt de execução

> Execute somente ARC-00.A, depois B e C, nesta spec. Você é dono dos caminhos listados; há outros agentes e você não deve reverter suas edições. Preserve DA-01.A/E-13/E-14, autorização antes de decode e contratos existentes. Não edite módulos consumidores, schema ou serviços externos. Leia apenas o contexto listado; implemente a interface exata e a prova correspondente. Não abra abstração Prisma-like. Entregue arquivos, diff, testes por AC e SHA; se surgir uma condição de escalonamento, pare aquela fatia e reporte evidência, avançando apenas em trabalho independente.
