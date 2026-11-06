---
title: ARC-04 - Planejamento e entrega de comunicação na aplicação
status: specified
base: ee09ad4
date: 2026-10-27
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# ARC-04 — Comunicação com políticas na aplicação e leases na infraestrutura

## Objetivo e baseline

Retirar de PrismaComunicacaoRepository o planejamento de hooks, elegibilidade, composição de campanha, decisão de fallback e emissão de lembretes, mantendo SQL/locks/leases/fencing nos adaptadores. Não desmontar o worker ou mover webhook para dentro de transação.

Em `ee09ad4`, process/send/reminders já estão na aplicação, gateway é port e leitura de mensagens/campanhas é tipada. Infra ainda chama RetentionPolicy, hookValidity/messageEligibility/renderHook/whatsAppLink, cria grants e lê APP_URL; claimMessage combina lock/consulta com elegibilidade. O lease técnico atual é 30s e tentativas/retries têm limites existentes. São contratos a preservar, não parâmetros de produto a reinventar.

Esta extração não torna H-02 (mensagem planejada superada) resolvida. A regressão/correção de validade temporal e revalidação é IMP-01/09; o dono comunicação integra essas mudanças no mesmo módulo, com AC próprio. Os pilares CRM/hooks de DEC-025 continuam no escopo do MVP, mesmo quando envio real dependa de configuração/consentimento e ambiente aprovado.

## Dependências, leitura e ownership

- **ARC-00.C** para prepare/reminders duráveis e UoW para planejar/claim/complete. O contrato público de evento da agenda/financeiro é o já vigente; não esperar migrar ARC-01/02 para consumir o mesmo envelope.
- Ler `docs/modules/comunicacao.md`, `docs/archive/execution-2026-11-05/specs/09-CRM-E-COMUNICACAO.md`, `src/modules/comunicacao/**`, `src/modules/clientes/domain/RetentionPolicy.ts` via fachada pública, `src/shared/http/public-booking.ts`, `tests/integration/comunicacao.test.ts`, `scripts/communication-worker.ts`.
- Ownership exclusivo: `src/modules/comunicacao/**`, `tests/integration/comunicacao.test.ts` e testes de aplicação desse módulo. Script worker só para adaptação de composição necessária, em coordenação com dono de operação. Não alterar produtores/event schema/shared, frontend, segredo/env ou serviço externo.

## Fronteiras e contratos fechados

Preservar os DTOs existentes EventClaim/MessageRecord/ClaimedMessage/CommunicationInput/PreparedCommunication/GatewayResult. Tipos abaixo vivem em `application/ports`; não importam Prisma. Todos os ports de tx são vinculados ao salão. `Clock.now()` é instante técnico; a política civil é a fonte definida por IMP-01 quando integrada, nunca um offset hardcoded nesta extração.

```ts
export interface CommunicationSalon {
 id: string; nome: string; slug: string;
 cicloRetornoPadraoDias: number; cooldownPromoDias: number;
 webhookUrl: string | null; webhookSecret: string | null;
}
export interface CommunicationCustomer {
 id: string; salonId: string; nome: string; telefone: string;
 ativo: boolean; optOutComunicacao: boolean;
}
export interface EligibilitySnapshot {
 customer: CommunicationCustomer; salon: CommunicationSalon;
 appointments: { dataHora: Date; status: string }[];
 lastPromotionSentAt: Date | null;
}
export interface HookBooking {
 id: string; salonId: string; clienteId: string; profissionalId: string;
 publicActorId: string | null; status: string; dataHora: Date;
 cliente: CommunicationCustomer;
 profissional: { salonId: string };
 servico: { salonId: string; nome: string };
 salon: CommunicationSalon;
}
export interface PlannedMessage {
 clienteId: string; agendamentoId: string | null; campanhaId: string | null;
 tipo: string; canal: 'WEBHOOK' | 'WHATSAPP_LINK';
 telefoneDestino: string; conteudo: string; waMeUrl: string;
 status: 'PENDENTE' | 'BLOQUEADO_REGRA'; motivoStatus: string | null;
 chaveIdempotencia: string; nextAttemptAt: Date;
}
export interface MessageLease {
 id: string; owner: string; now: Date;
}
export interface MessageCompletion {
 status: 'ENVIADO' | 'FALHOU'; erroDetalhe: string | null;
 resultadoIncerto: boolean; enviadoEm: Date | null; nextAttemptAt: Date | null;
}
export interface ReminderCandidate {
 id: string; clienteId: string; profissionalId: string; dataHora: Date;
 createdAt: Date; latestSourceEventId: string | null;
}
export interface ComunicacaoTx {
 heldEvent(claim: EventClaim, now: Date): Promise<boolean>;
 bookingForHook(id: string): Promise<HookBooking | null>;
 eligibility(clienteId: string): Promise<EligibilitySnapshot | null>;
 upsertHook(value: PlannedMessage): Promise<void>;
 completeEvent(claim: EventClaim, reason: string | null, now: Date): Promise<boolean>;
 nextDueMessageForUpdate(now: Date): Promise<MessageRecord | null>;
 lockCustomer(clienteId: string): Promise<void>;
 promotionInFlight(clienteId: string, exceptMessageId: string, now: Date): Promise<boolean>;
 blockMessage(id: string, reason: string): Promise<void>;
 useWhatsAppLink(id: string): Promise<void>;
 acquireMessage(id: string, owner: string, until: Date): Promise<MessageRecord>;
 finishMessage(lease: MessageLease, value: MessageCompletion): Promise<boolean>;
 salon(): Promise<CommunicationSalon | null>;
 customers(ids: readonly string[] | null): Promise<CommunicationCustomer[]>;
 createCampaign(nome: string, conteudo: string): Promise<{id: string}>;
 createMessage(value: PlannedMessage): Promise<MessageRecord>;
 reminderCandidates(startExclusive: Date, endInclusive: Date): Promise<ReminderCandidate[]>;
 hasReminderOccurrence(agendamentoId: string, sourceOccurrenceId: string): Promise<boolean>;
}
export interface IEventClaims {
 claimEvent(salonId: string, owner: string, now: Date): Promise<EventClaim | null>;
 failEvent(salonId: string, claim: EventClaim, reason: string, now: Date): Promise<void>;
}
export interface IBookingLinkBuilder {
 build(input: { actorId: string; salonId: string; bookingId: string; slug: string }): Promise<string>;
}
```

`IEventClaims` mantém seleção/claim SQL e CAS do lease como infraestrutura técnica. `nextDueMessageForUpdate` mantém SQL atual, `FOR UPDATE SKIP LOCKED` e limites técnicos; não aplica elegibilidade de negócio. `acquireMessage` incrementa tentativa atomicamente na mesma tx e devolve os dados, sem fazer rede. `finishMessage` persiste somente se id/salon/leaseOwner/status PROCESSANDO/leaseUntil válido coincidirem; retorna false a dono superado. A aplicação decide status, data e backoff; o adapter não recalcula a política.

`completeEvent` também verifica owner/status/lease válido; se o desenho atual precisar ajuste para preservar fencing durante a extração, escrever regressão PG antes e manter a correção separada, sem aceitar sucesso de dono expirado. Nenhum método expõe SQL ou delegate. `IBookingLinkBuilder` encapsula assinatura local e origem configurada, sem logar grant; não é chamada de serviço externo.

## Fatias pequenas

### ARC-04.A — Planejar um hook

Aplicação executa UoW: conferir claim held → snapshot da reserva/relacionamentos → hookValidity/política temporal vigente → elegibilidade via RetentionPolicy + MessagePolicy → token/link local quando aplicável → renderizar conteúdo/fallback → upsert por chave `hook:consumerId:eventId` → concluir consumo. Mensagem e conclusão de consumo pertencem à mesma transação. Callback não envia webhook.

Extraia `evaluateEligibility(snapshot,tipo,now)` como composição pura na aplicação/domínio do módulo, reutilizando a política de clientes pela fachada. Não duplicar fórmula de ciclo/cooldown. Remova reads de APP_URL/assinatura e chamadas de política do adapter.

### ARC-04.B — Claim, revalidar e concluir uma mensagem

Aplicação executa UoW: selecionar row devido com lock → lock do cliente → snapshot atual → validar elegibilidade/destino/concorrência promocional → bloquear/fallback ou adquirir lease e devolver ClaimedMessage. Commit. Só então `MessagingGateway.send`. Em outro UoW, aplicação prepara MessageCompletion e adapter faz CAS/fencing.

Uma resposta de resultado incerto mantém a marca e não volta a retries automáticos. Gateway desligado por default continua desligado. Não segurar transação durante HTTP, nem interpretar link gerado/provedor aceitou como mensagem efetivamente entregue ao cliente.

### ARC-04.C — Comunicação manual/campanhas

Via IDurableOperation<ComunicacaoTx>: authorize o ator/contexto e existência do salão antes de decode; mutate valida seleção de clientes, compara cardinalidade tenant, cria campanha se PROMOCAO, decide elegibilidade e forma PlannedMessage por destinatário; gera resultado completo PreparedCommunication. Scope, chaves, conteúdo e snapshots de recibo permanecem compatíveis. Uma operação repetida não cria campanha/links duplicados.

Refatoração preserva a política de reautorização atual. Eventual validação de sessão revogada de IMP-03 é integrada pelo mesmo owner de segurança/identidade e deve continuar antes de decode; não inventar poder de gestor global ou tratar operationId como credencial.

### ARC-04.D — Lembretes e retirada de legado

Aplicação define janela pela política temporal vigente, carrega candidatos, decide occurrence ID a partir do evento fonte/legado, testa existência pelo port e monta DomainEventDraft. Runner grava recibo/eventos atomicamente. Não converter `createdAt/occurredAt` técnicos em data civil. Retirar métodos antigos de orquestração quando os quatro caminhos migrarem; leituras list/campaigns mantêm contratos atuais.

A/B/C/D sequenciais para um owner comunicação. Podem rodar em paralelo com financeiro/agenda após ARC-00; PG é coordenado sequencialmente. Não editar worker/supervisão em paralelo com operações sem handoff de arquivo.

## Aceite

- **AC-04.1:** fakes de ports testam que decisões de elegibilidade/conteúdo/campanha/lembrete vivem na aplicação, sem banco, env ou gateway em callback.
- **AC-04.2:** PG: claim expirado recuperado por novo dono; dono anterior não conclui evento/mensagem nem sobrescreve resultado; upsert por evento mantém uma mensagem.
- **AC-04.3:** corrida promocional para mesmo cliente gera no máximo um envio em curso conforme trava existente; clientes/leases/eventos de outro salão não aparecem nem são alterados.
- **AC-04.4:** opt-out, futuro ativo, cooldown, telefone inválido/destino alterado e reativação inelegível mantêm seus motivos de bloqueio; hooks operacionais mantêm a política aprovada.
- **AC-04.5:** erro externo após commit não reverte reserva/fechamento; resultado incerto não sofre reenvio automático; envio ocorre sem transação aberta e com a chave atual de provedor.
- **AC-04.6:** prepare/reminders repetidos mantêm recibo e não duplicam campanha/mensagens/ocorrência; JSON antigo continua decodificável e autorização precede decode.
- **AC-04.7:** falha ao concluir planejamento ou gravar mensagem provoca rollback do conjunto; eventos originais permanecem duráveis, sem apagar histórico para limpar fila.
- **AC-04.8:** serviço/worker e rotas existentes mantêm shapes e contagens; nenhuma chamada de gateway real nas provas. A matriz IMP-09 separa os casos de comportamento temporal novos dos casos de equivalência desta extração.

Gates: testes de MessagePolicy/worker/aplicação, integração PG comunicação com provedor **HTTP local controlado**, arquitetura, suíte, tipos, lint/build e worker-check. Gateway padrão desligado; não ativar daemon/cron nem provedor produtivo. Registrar SHA/comando/resultado e primeira falha; testes com mocks não provam lease/lock/fencing.

## Fora, rollback, parada e prompt

Fora: provedor/canal novo, envio real, campanha ilimitada/paginação, SLA comercial e mudança da política de fuso/cooldown. Rollback pausa o worker de teste controlado, troca composição compatível e retoma pelas mesmas chaves/leases; não apaga recibos/eventos/mensagens. Se tiver de mudar envelope de produtor, consumerId ou idempotency key, pare a fatia e leve reprodução ao coordenador.

> Execute somente a fatia ARC-04 indicada. Você é dono do módulo comunicação/testes listados e não está sozinho; preserve arquivos de outros agentes. Use os ports fechados, mantenha SQL/locks/fencing na infraestrutura e decisões na aplicação. Reutilize as políticas existentes, preserve recibos/keys e DA-01.A; gateway sempre depois do commit. Não edite produtores/shared/schema nem habilite envio real. Entregue os ACs com prova PG local controlada na janela reservada, diff e casos não concluídos; ambiguidade de tempo/consentimento/provedor vai ao coordenador, nunca vira política inventada.
