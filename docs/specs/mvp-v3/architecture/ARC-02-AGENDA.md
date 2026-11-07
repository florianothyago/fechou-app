---
title: ARC-02 - Comandos da agenda na aplicação
status: specified
base: ee09ad4
date: 2026-10-27
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# ARC-02 — Reserva e alteração transacional da agenda

## Objetivo e baseline

Extrair create/change/block/unblock de PrismaAgendaRepository para aplicação, preservando autorização pública, deduplicação, conflito de horário e evento/recibo atômicos. As leituras já usam `IAgendaReadRepository` e `application/queries` em `ee09ad4`; não migrá-las novamente. O repositório de comandos atual contém `owned`, `slot`, montagem de evento, cliente por telefone, grant e escrita. O domínio já contém DisponibilidadeEngine e AgendamentoStatusMachine.

ARC-02 não corrige por suposição o fuso/legado de IMP-01 ou a política pública D-04. A UI pode preservar o grant e melhorar confirmação (IMP-05) antes desta extração; essas mudanças não dependem de refatorar os demais módulos.

## Dependências, leitura e ownership

- Migrar runtime após **ARC-00.C**; preparar caracterização antes. Financeiro pode avançar em paralelo, pois os arquivos dos módulos são distintos. Suítes de integração que compartilham banco são sequenciais.
- Ler ARC-00, `docs/modules/agenda.md`, `docs/adr/DEC-021-Autonomia-Portal-Profissional.md`, `docs/adr/DEC-022-Agendamento-Publico-Link-Master-Pessoal.md`, `src/modules/agenda/{application,domain,infrastructure/PrismaAgendaRepository.ts,index.ts}`, `src/shared/http/public-booking.ts`, `tests/integration/agenda.test.ts`, `tests/agenda-reagendar.test.ts`, `tests/agenda-conflito-api.test.ts`, `tests/agendamento-publico-upsells.test.ts`.
- Dono exclusivo: `src/modules/agenda/application/ports` de comandos, `application/use-cases`, `domain`, adaptador transacional novo/antigo e codecs, `index.ts`, `tests/integration/agenda.test.ts` e testes de comandos afetados. **Fora do ownership:** `application/queries`, read port/adaptador, páginas públicas, shared e schema. Mudança realmente necessária a leitura volta ao coordenador, não amplia escopo silenciosamente.

## Ports fechados

Os DTOs HTTP existentes de IAgendaRepository são preservados. Datas de agendamento continuam civis conforme helpers atuais; Date de occurredAt/lease é instante. Não usar enum legado `StatusAgendamento` do motor financeiro como autoridade sobre estados persistidos da agenda.

```ts
export interface BookingParty { id: string; salonId: string; nome: string; ativo: boolean }
export interface BookingExtra {
 id: string; salonId: string; nome: string; ativo: boolean; preco: number; duracaoMinutos: number;
}
export interface BookingService {
 id: string; salonId: string; nome: string; ativo: boolean;
 precoBase: number; duracaoMinutos: number; upsells: { adicional: BookingExtra }[];
}
export interface OccupiedBooking {
 id: string; profissionalId: string; dataHora: Date; duracaoMinutos: number | null;
 servico: { duracaoMinutos: number };
 adicionais: { adicional: { duracaoMinutos: number } }[];
}
export interface StoredBooking extends OccupiedBooking {
 salonId: string; clienteId: string; servicoId: string; status: string;
 observacoes: string | null; publicActorId: string | null;
 cliente: BookingParty & { telefone: string }; profissional: BookingParty;
 servico: BookingService;
 adicionais: { adicionalId: string; adicional: BookingExtra }[];
}
export interface CreateBookingRow {
 clienteId: string; profissionalId: string; servicoId: string; dataHora: Date;
 status: string; publicActorId: string | null;
 duracaoMinutos?: number; observacoes?: string;
}
export interface ReplayCreateBinding {
 receiptExists: boolean;
 storedActorId: string | null;
 bookingId: string | null;
 currentPublicActorId: string | null;
}
export interface AgendaTx {
 salonExists(): Promise<boolean>;
 loadOpeningHours(): Promise<{ horaAbertura: number; horaFechamento: number }>;
 loadBooking(id: string): Promise<StoredBooking | null>;
 activeProfessional(id: string): Promise<BookingParty | null>;
 activeService(id: string): Promise<BookingService | null>;
 linkedActiveExtra(servicoId: string, adicionalId: string): Promise<BookingExtra | null>;
 activeCustomer(id: string): Promise<(BookingParty & { telefone: string }) | null>;
 activeCustomerByPhone(phone: string): Promise<(BookingParty & { telefone: string }) | null>;
 createCustomer(nome: string, telefone: string): Promise<BookingParty & { telefone: string }>;
 blockCustomer(): Promise<BookingParty | null>;
 firstActiveService(): Promise<BookingService | null>;
 occupied(profissionalId: string, start: Date, endExclusive: Date, ignoreId?: string): Promise<OccupiedBooking[]>;
 createBooking(row: CreateBookingRow): Promise<{ id: string; status: string; observacoes: string | null }>;
 linkExtra(agendamentoId: string, adicionalId: string, profissionalId: string): Promise<void>;
 changeBooking(id: string, change: { dataHora?: Date; status?: string; observacoes?: string }): Promise<void>;
 findCreateReplayBinding(operationId: string): Promise<ReplayCreateBinding>;
}
export interface IBookingAccessTokens {
 create(actorId: string, salonId: string, bookingId: string): Promise<string>;
}
// Composition returns IDurableOperation<AgendaTx> bound to AgendaActor.
```

Cada port é vinculado ao salonId da operação; os filtros tenant não são opcionais. `occupied` aplica os estados ocupados atuais e filtro de período/exclusão; **aplicação** chama duracaoTotalAgendamento/temSobreposicao e decide conflito/expediente. Queries de catálogo ativo do port executam filtro de persistência, enquanto aplicação confere FKs e escolhe o erro. A factory Prisma aceita cliente transacional apenas na infraestrutura.

`findCreateReplayBinding` é deliberadamente restrito a `agenda:create`: lê o recibo cru e somente extrai os IDs necessários à autorização; resolve o vínculo atual no mesmo tenant/transação. Não chama codec.decode, não retorna resultado financeiro/grant e não vira endpoint público ou `findReceipt`. Distingue ausência de recibo de recibo existente com referência inválida. A aplicação rejeita recibo existente se storedActorId/currentPublicActorId/bookingId não autorizam o ator; o runner só decodifica depois.

O port de token faz assinatura local existente, não serviço de rede. Payload/cookie/token não podem ir a logs ou fixtures versionadas. Na criação, encode do recibo conserva `precoCentavos`; decode reconstrói `preco` em reais como hoje e preserva accessToken público original. Nunca reemitir grant diferente em replay nem perder o token recuperado.

## Fatias executáveis

| ID | Trabalho delimitado | Condição de término |
| --- | --- | --- |
| ARC-02.A | Snapshots/Tx/codec e caracterização da autorização pública | Tipos compilam; adapters mapeiam o mesmo shape; testes de autorização antes de decode |
| ARC-02.B | `CriarReservaUseCase` interna/pública | Cliente, extras, duração, slot, reserva, grant, recibo e evento preservados; concorrência PostgreSQL verde |
| ARC-02.C | `AlterarReservaUseCase` para reagendar/cancelar/no-show/adicional | Máquina de estados/ownership/no-op/replay e expansão de duração preservados |
| ARC-02.D | `BloquearHorarioUseCase`/remover bloqueio e retirada de legado | Profissional só opera próprio escopo; placeholder de bloqueio preservado; nenhum comando orquestrado no adapter |

Em B, manter a ordem: autorização → snapshot ativo/tenant → seleção de extras deduplicados → cálculo de duração → consulta de ocupação e política pura → resolver/criar cliente → gravar reserva/extras → montar resultado/evento. A mesma transação envolve leitura e escrita. Não calcular disponibilidade fora da transação e confiar nela na gravação.

Em C: profissional não ganha permissão de reagendamento/no-show/adicional que a base não concede; B→B com observação equivalente é sucesso com recibo e sem evento. Para adicionar extra já existente, devolver recibo sem duplicata/evento. Reagendamento ignora a própria reserva na consulta de conflito. Agendamento finalizado continua imutável.

Em D: duração inteira 1..1440; selecionar profissional autenticada para role profissional; bloqueio existente usa cliente artificial e primeiro serviço como na base. Não alterar o schema para eliminar o placeholder nesta refatoração. Se a operação do salão exigir outra semântica, tratar em spec de produto.

## Aceite

- **AC-02A.1:** aplicação não importa Prisma/banco/infra e usa somente AgendaTx/token/clock e domínio. Testes com fake cobrem sequência e erros de autorização/política.
- **AC-02A.2:** PostgreSQL: dois clientes no mesmo último slot têm um vencedor e conflito para o outro; criação/reagendamento/bloqueio não se sobrepõem indevidamente.
- **AC-02A.3:** replay público após mudança de `publicActorId` ou grant de outra reserva falha antes do codec; ator/tenant diferente não recupera nem desfaz estado.
- **AC-02A.4:** criação com extra cross-tenant/inativo falha sem cliente órfão/reserva/recibo/evento; timeout/retry mantém resultado público e token original.
- **AC-02A.5:** B→B → B→C → replay primeiro conserva C e recibo original; SELECT confirma zero evento do no-op e somente os eventos válidos.
- **AC-02A.6:** duração adicional que invade próximo horário falha atomicamente; próprio overlap ignora apenas o ID da própria reserva, nunca outra reserva do tenant.
- **AC-02A.7:** profissional não bloqueia/cancela agenda alheia, não executa comandos exclusivos da gestora; finalizado permanece imutável.
- **AC-02A.8:** falha de evento/recibo/extras faz rollback de cliente novo/reserva/status; nenhum gateway ocorre no callback. Contratos de resultado/status HTTP e funções da fachada preservados.

Manter IDs **E-08P/E-09/E-13/E-14** e E2E-03..06 como rastreabilidade; os IDs AC-02A.* acima pertencem à arquitetura e não substituem AC-02.* da IMP-02. Executar testes focados por fatia, arquitetura/tipos; módulo completo exige suíte e PostgreSQL real com identidade conferida. Browser de gestão pública pertence ao dono UI e integra após os comandos.

## Fora, rollback e escalonamento

Fora: política D-04 de antecedência/cancelamento, decisão de fuso, novas rotas, troca de contrato dos reads e redesign. Rollback por composição mantém formato/escopo dos recibos, IDs e eventos; não remover registros. Se surgirem dados legados incapazes de formar o snapshot ou relação de tenant corrompida, emitir erro atual e exemplo sanitizado ao coordenador. Não reinterpretar como reserva válida nem fabricar ID/duração.

## Prompt do executor

> Execute só a fatia ARC-02 designada, com ARC-00.C integrado. Você é dono dos comandos da agenda; outros agentes editam UI, reads e módulos. Preserve suas edições e não amplie ownership. Implemente o AgendaTx da spec, sem Prisma-like interfaces, e mova a orquestração correspondente para aplicação preservando autorização pública anterior ao decode, slot na mesma transação e no-op/recibo/evento. Não mude fuso, política pública ou schema. Entregue diff e matriz AC→teste→comando→resultado; reserve PostgreSQL com o coordenador e reporte qualquer lacuna do contrato em vez de inventar regra.
