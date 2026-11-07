---
title: ARC-01 - Orquestração financeira na aplicação
status: specified
base: ee09ad4
date: 2026-10-27
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# ARC-01 — Extração financeira em fatias

## Objetivo e baseline

Mover a sequência de fechamento/repasse/estorno/despesa/caixa de `PrismaFinanceiroRepository` para casos de uso, com persistência por port transacional explícito. Prioridade técnica alta por dinheiro e risco de duplicação; isso não adia as correções independentes de UI/recibo em IMP-02/06/07/08 nem exige terminar ARC-02..05 para iniciar o piloto.

Em `ee09ad4`, `FinanceiroUseCases` faz validação inicial e delega comandos inteiros ao repositório. O repositório monta comanda, chama ComissionEngine, calcula gorjeta/assistente, grava pagamento/comissões/saldo/ledger e usa executeOperation; codecs já validam o resultado. Consultas de saldos/resumo/histórico e DTOs são tipados. A refatoração não altera taxa, régua, sublocação, arredondamento, data de corte ou contrato HTTP.

## Dependências e ownership

- **ARC-00.C** integrado para migrar comandos duráveis. Antes disso, escrever casos de caracterização de cada comando sem mudar contratos compartilhados.
- Correções de tempo/caixa (IMP-01/07) e de períodos (IMP-08) são entregas de comportamento próprias. Se tocarem o mesmo arquivo, o dono financeiro integra sequencialmente; não abrir duas branches editando o repositório ao mesmo tempo.
- Sem dependência de ARC-02/03/04. UI financeira usa a fachada existente.

Leitura mínima: ARC-00, `docs/modules/financeiro.md`, `docs/adr/DEC-025-CRM-Ativo-Hooks-Comunicacao-e-Regras-Financeiras.md`, `src/modules/financeiro/application/{ports,use-cases}/*`, `domain/FinancialPolicy.ts`, `domain/comissao/{ComissionEngine.ts,types/index.ts}`, `infrastructure/PrismaFinanceiroRepository.ts`, `tests/integration/financial.test.ts`, `tests/fechar-atendimento.test.ts`, `tests/saldos-pagar.test.ts`, `tests/edge-cases.test.ts`.

Dono exclusivo de escrita: `src/modules/financeiro/**`, `tests/integration/financial.test.ts`, testes de caracterização financeiros e a documentação técnica financeira necessária. Não editar shared, schema, rotas ou páginas nesta tarefa; contratos da fachada permanecem idênticos. Rotas/UI só são alteradas no pacote de jornada responsável, depois de reconciliar o owner.

## Contrato do port a implementar

Todos os números monetários destes snapshots e writes são **reais**, como o client extension atual e o motor; os codecs de recibo/evento convertem explicitamente para centavos. Não introduzir novo tipo monetário com migração silenciosa. Tipos de domínio e DTOs abaixo são importados de seus arquivos atuais, sem Prisma.

```ts
import type { Profissional, ServicoPrincipal, Adicional,
  ResultadoComissaoItem } from '../../domain/comissao/types';
import type { FinancialContext, CashClosingResult } from './IFinanceiroRepository';
import type { IDurableOperation } from '@/shared/application/ports/IDurableOperation';
type Scoped<T> = T & { salonId: string };
export interface ClosingSnapshot {
  id: string; salonId: string; status: string;
  profissional: Scoped<Profissional & { ativo: boolean }>;
  cliente: { id: string; salonId: string; nome: string };
  servico: Scoped<ServicoPrincipal>;
  adicionais: { adicional: Scoped<Adicional>; profissionalId: string; fornecedorId: string | null }[];
}
export interface BalanceSnapshot {
  profissionalId: string; nome: string; saldoAPagar: number;
}
export interface LedgerSnapshot {
  id: string; salonId: string; agendamentoId: string | null;
  profissionalId: string | null; tipoMovimento: string;
  descricao: string; valor: number; estornoDeId: string | null;
}
export interface PaymentWrite {
  agendamentoId: string; formaPagamento: string;
  valorTotal: number; valorServicos: number; valorGorjeta: number; dataPagamento: Date;
}
export interface LedgerWrite {
  agendamentoId: string | null; profissionalId: string | null;
  tipoMovimento: string; descricao: string; valor: number; estornoDeId?: string;
}
export interface FinanceiroTx {
  loadClosing(agendamentoId: string): Promise<ClosingSnapshot | null>;
  activeProfessionalIds(ids: readonly string[]): Promise<readonly string[]>;
  loadBalance(profissionalId: string): Promise<BalanceSnapshot | null>;
  loadLedger(id: string): Promise<LedgerSnapshot | null>;
  findReversal(originalId: string): Promise<{ id: string } | null>;
  markFinalized(id: string, expectedStatus: string): Promise<boolean>;
  writePayment(value: PaymentWrite): Promise<void>;
  writeCommissions(agendamentoId: string, values: readonly ResultadoComissaoItem[]): Promise<void>;
  creditBalance(profissionalId: string, amount: number): Promise<void>;
  changeBalance(profissionalId: string, delta: number, minimumBefore: number | null): Promise<boolean>;
  appendLedger(value: LedgerWrite): Promise<{ id: string; valor: number }>;
  listLedgerForClosing(start: Date, endExclusive: Date): Promise<readonly { valor: number }[]>;
  createCashClosing(date: Date, totalCentavos: number): Promise<{ id: string }>;
}
export interface IFinanceiroCommandsFactory {
  forActor(ctx: FinancialContext): IDurableOperation<FinanceiroTx>;
}
```

A factory vincula salonId/ator à instância e cria o Tx da mesma tentativa Prisma. Nenhum método recebe `where`, delegate ou input JSON genérico. `loadClosing` carrega todas as réguas ordenadas como hoje; **aplicação** seleciona `reguaNome`/fallback e decide regra/erro. `creditBalance` decide somente create/update atômico da linha, usando o crédito recebido; não escolhe beneficiário ou valor. `changeBalance` persiste o delta e a pré-condição recebidos; aplicação decide os dois.

`IFinanceiroRepository` passa a conter apenas suas quatro leituras atuais; o nome pode ser mantido por compatibilidade. Casos de uso públicos `fechar/pagar/estornar/despesa/fecharCaixa` continuam expostos pela mesma fachada. Factory e construtor Prisma ficam na infraestrutura/composição. O repositório antigo pode delegar temporariamente por uma fatia, mas não manter uma segunda regra após migração.

## Sequência por tarefa pequena

### ARC-01.A — Snapshots, codecs e adaptador sem trocar comportamento

Criar `application/ports/FinanceiroTx.ts`, `infrastructure/PrismaFinanceiroTx.ts` e codecs por comando em `infrastructure/receipts/`. Congelar fixtures JSON atuais de fechamento, repasse, estorno/despesa e caixa. Mapear apenas campos; não mover política nesta fatia. O codec de fechamento mantém todos os campos de `CloseResult`; o de repasse mantém nome/valorRepasse/saldoRestante; o de ledger mantém id/valor assinado; caixa preserva `totalCentavos` sem segunda multiplicação.

Saída: compile e teste round-trip/compatibilidade; nenhuma rota mudou; autor/revisor confirma port exato antes da tarefa seguinte.

### ARC-01.B — Fechar atendimento

Novo `FecharAtendimentoUseCase` recebe runner, leituras e clock; valida input; usa authorize para carregar/validar ownership **também em replay**; mutate carrega snapshot da mesma tentativa, monta itens, chama motor e política de gorjeta/assistente, calcula créditos, compara status, ordena writes e retorna resultado/evento. Persistir tudo pela mesma instância Tx.

Preservar: só comanda própria para profissional; FKs do mesmo salão; regras aplicadas sobre bruto; adicional próprio exige régua; gorjeta integral da executora; taxa de assistente; sublocada com `geraFinanceiro=false/true`; status e erros existentes. Evento em centavos, data técnica pelo clock real. Nenhum gateway.

### ARC-01.C — Repasse, estorno e despesa

Migrar um comando por vez e rodar sua suíte antes do seguinte. Repasse calcula `delta=-amount`, `minimumBefore=amount`; estorno decide delta conforme tipo original e impede estornar estorno/registro já revertido; despesa grava valor negativo como hoje. Ledger é append-only. Não adicionar recibo novo para uma chave já existente, mudar scope ou regenerar UUID no retry.

### ARC-01.D — Caixa e retirada do comando legado

Aplicação calcula intervalo pela função temporal vigente e soma ledger; adaptador somente lê `[start,end)` e grava snapshot. `totalCentavos` continua inteiro. Não preencher forma de pagamento/informado/saldo inicial que hoje não existe: D-02 permanece no pacote de caixa. Retirar caminhos mortos dos comandos antigos somente após igualdade de comportamento. Leituras permanecem fora desta extração.

A/B/C/D são sequenciais dentro do módulo. Após ARC-00, o dono financeiro pode executar em paralelo ao dono da agenda, com testes PostgreSQL serializados pelo coordenador. Tarefas de UI podem ocorrer em paralelo apenas se não mudarem fachada/DTO e tiverem contratos congelados.

## Critérios e prova

- **AC-01.1:** testes de aplicação com fake FinanceiroTx comprovam que o motor/política e a sequência estão na aplicação, sem importar Prisma; adaptador não escolhe régua, comissão, gorjeta ou beneficiário.
- **AC-01.2:** PostgreSQL: duplo fechamento concorrente não duplica pagamento/comissões/saldo/ledger/evento; comparar resultado e contagens de antes/depois.
- **AC-01.3:** R$200, regra 30/20/50, assistente R$15 e gorjeta R$30 → salão R$60, fornecedora R$40, executora R$115 e assistente R$15, preservados os invariantes das fixtures existentes.
- **AC-01.4:** duas retiradas R$100 sobre saldo R$100 geram somente uma saída, nunca saldo negativo; estorno duplicado/estorno de estorno falha sem segunda alteração.
- **AC-01.5:** falha induzida no write de comissões/evento/recibo reverte todos os writes da mesma tentativa. Prova com SELECT real; fake não comprova rollback.
- **AC-01.6:** replays de cada comando devolvem recibo original; mudança de ator/tenant/payload falha; HTTP reais, JSON centavos e colunas atuais preservados por SELECT direto.
- **AC-01.7:** profissional de outro salão ou diferente executora recebe o mesmo erro de autorização, inclusive replay; nenhum write anterior à autorização.
- **AC-01.8:** todas as leituras e os contratos públicos da fachada são preservados; suite financeira e gates não perdem casos nem viram SKIP.

Por fatia: teste focado + `npm run test:arch` + `npx tsc --noEmit`. Entrega do módulo: suíte completa e PostgreSQL real conforme runner/identidade validada; lint/build no gate de integração. Relatório por AC, SHA, comando e limite. Não contar o PASS da base como prova dos novos casos.

## Fora, rollback e escalonamento

Fora: mudança de preços/comissões, novo meio de pagamento, política de conferência D-02, otimização/paginação de leitura, reforma visual e migration. Correções IMP relacionadas podem ser integradas pelo mesmo owner, mas em mudanças rastreáveis e com seus ACs, sem misturar acidentalmente alteração de regra com extração.

Rollback de uma fatia troca composição para o caminho anterior compatível, preserva dados/recibos e exige teste de leitura dos recibos gerados por ambos. Não apagar ledger/pagamento/comissão para reverter software. Parar se precisar alterar schema/escopo/fingerprint ou se o snapshot não consegue representar uma regra existente; reportar reprodução e port mínimo faltante ao coordenador.

## Prompt de execução

> Execute somente a fatia ARC-01 indicada pelo coordenador, na base que contém ARC-00.C. Você é dono exclusivo do módulo financeiro e testes listados; não está sozinho, não reverta edições alheias. Use o port fechado desta spec; não acrescente Prisma-like delegates. Preserve regras, HTTP, recibos e DA-01.A. Não edite UI/shared/schema. Primeiro prove a fixture da fatia, depois extraia e execute os ACs focados; entregue diff/resultado por AC e pendências reais. Integre PostgreSQL somente no turno de banco reservado pelo coordenador.
