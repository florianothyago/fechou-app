---
id: UI-02
status: specified
date: 2026-10-27
baseline: ee09ad4
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-02 — RESERVA-E-GESTAO-PUBLICA

Resultado: o cliente reserva pelo link real, recebe confirmação persistida e consegue gerenciar a própria reserva com grant válido. Detalha IMP-05 AC-05.1..4 e IMP-02/11; E2E-04/05/06/11/12.

## Baseline e leitura mínima

Ler IMP-01/02/05/11, `src/app/[slug]/agendar/page.tsx`, `src/app/[slug]/reagendar/[id]/page.tsx`, `src/shared/http/public-booking.ts`, rotas públicas da agenda, `IAgendaRepository`, `IAgendaReadRepository` e campos reais de `AgendaCreated`.

Verificado: POST da reserva já retorna id/accessToken, mas a página armazena apenas `sucesso=true` e reconstrói a confirmação do formulário. A gestão pública tem inputs livres de data/hora, não carrega resumo e usa uma key no ref; trocar data/hora a apaga mesmo se resultado anterior for incerto. Falha na disponibilidade hoje pode virar lista vazia. Esses pontos precisam de regressão, não de um segundo mecanismo de autenticação.

## Ownership e contratos

Dono de `src/features/booking/**`, dos dois `page.tsx` públicos e `tests/e2e/booking*.spec.ts`/testes locais. Não altera `src/shared/http/public-booking.ts`, middleware ou rotas HTTP. Thin page pode ser wrapper servidor/Suspense e controller cliente; consultar a documentação Next instalada antes de alterar convenções.

- `BookingDraft` mantém IDs, data/hora civil, adicionais e nome/telefone do formulário; preço exibido é estimativa. `BookingConfirmation` deriva do receipt decodificado do servidor, guarda o resultado efetivo e ação de gerenciamento. Não usar operationId como grant.
- `BookingManagementView` recebe resumo mínimo autorizado, slots reais, estados/ações; não monta ficha CRM. Controller separa leitura/mudanças e mantém key/payload por ação, inclusive cancelar versus reagendar.
- **Dependência backend BKG-SUMMARY:** endpoint de resumo público autorizado pelo grant existente. Contrato requerido: id/status/dataHoraCivil/duração, profissional e serviço mínimos; sem telefone/CRM. Contrato a implementar no pacote CORE-AGENDA/API.md: `POST /api/agenda/[id]/resumo-publico` com `Authorization: Bearer <bookingGrant>`; o mapper público valida bookActor/finalidade/booking/tenant. Cookie de ator público isolado não autoriza a leitura. O executor UI não cria essa rota: depende da entrega backend BKG-SUMMARY e não registra o bearer em logs/relatório.
- Grant não entra em sessionStorage, analytics, logs, screenshots/trace público ou referrer. A página de gestão precisa política no-referrer; nenhum terceiro recebe a URL. Troca por contexto seguro/limpeza da URL só após contrato backend, mantendo acesso após recarga de forma autorizada.

## Microtarefas, dependências e aceite

1. **UI-02.A — reserva separada:** API client com decoder, hook do draft/disponibilidade e componentes de profissional/serviço/slots/confirmação. UI-00.B; extração independe de D-01. AC-U02.1: catálogo/slots distinguem vazio, erro e loading; mudança rápida de data/serviço ignora resposta antiga e não mantém slot incompatível.
2. **UI-02.B — receipt e gerenciamento:** consumir `AgendaCreated`, exibir dados reais e link de gerenciamento; não prometer mensagem entregue. Depende UI-00.B. O controller público implementa os estados de intenção em memória com key/snapshot estáveis; não fabrica userId/salonId para usar o store privado de UI-00.A/C nem persiste grant. O cache/ref é limitado à sessão da página e a cada ação/entidade; recarga não promete recuperação automática de payload público. AC-U02.2: cliente obtém link na própria UI, mesmo sem mensagem externa; nova intenção após rejeição recebe key nova, retry incerto mantém key e payload.
3. **UI-02.C — gestão:** depois de BKG-SUMMARY, mostrar reserva atual e disponibilidade autorizada, confirmar alvo antes de mudar/cancelar. AC-U02.3: grant inválido/expirado/revogado/cruzado não revela dados; cancelada exibe estado terminal sem botões inválidos; recarga reconsulta e não desfaz mudança posterior.
4. **UI-02.D — prova ponta a ponta:** E2E-04/05/06 com dois browsers, perda de resposta após commit, conflito real de slot, replay B→B/B→C e SQL. AC-U02.4: uma reserva/evento para o vencedor, conflito claro para o outro e replay não restaura estado antigo.

## Dependências e limites

D-01/backend temporal são necessários para aceite final E2E-12; a UI não soma/subtrai três horas. D-04 não impede preservar e testar permissões vigentes, mas qualquer nova antecedência/corte depende de decisão explícita. Não pedir senha ao cliente, criar registro por ID sem grant, disparar WhatsApp real ou depender de campanha para entregar o link. UI pública não usa o scope privado nem persiste payload com grant em store compartilhado.

## Gates, reversão e prompt de execução

Aplicar os contratos de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md). Rodar arquitetura, Vitest e TypeScript; usar backend/Prisma reais no E2E e consultar SQL escopado ao runId quando houver dinheiro, replay ou concorrência. Fakes só validam estado/componente. Em cada superfície alterada, verificar teclado, foco/Escape, 360px e desktop, zoom 200% e reflow 320 CSS px; registrar screenshot sanitizado e resultado por AC, sem concluir conformidade total por axe. Não mudar a identidade visual nem tokens globais nesta tarefa.

Reversão: voltar o consumidor da jornada preservando contratos compatíveis, dados persistidos, recibos e acessos protegidos. Não apagar histórico/catálogo/Outbox nem reduzir assertions para obter verde. Escalar ao integrador se faltar DTO, regra aprovada, endpoint ou autorização; não aumentar o write scope para resolver isso silenciosamente.

> **Prompt para executor menor:** leia AGENTS, esta spec, UI-00 e apenas a read list da fatia atribuída. Confirme branch/status; há trabalho concorrente. Implemente uma única microtarefa, somente nos paths autorizados, com tipos explícitos e teste do comportamento descrito. Não importe infraestrutura/Prisma ou fachada servidor no cliente; não edite arquivos UI-I, src/modules, schema ou rotas HTTP. Preserve o backend como autoridade, resultado incerto e dados sensíveis. Entregue arquivos, interfaces exportadas, ACs demonstrados, comandos/resultados e wiring ainda necessário. Não faça commit/merge/push, deploy, envio real ou alteração de banco remoto.

## v3 — telas do lab (2026-10-29)

Marco **M3**; executor Claude Sonnet 5.5 (esforço alto). Regras comuns em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md) § Regras comuns — inclusive a fidelidade ao lab, que substitui qualquer "não mudar identidade visual/tokens" acima. Os contratos v2 desta spec continuam valendo onde a v3 não os altera.

- **Telas de referência:** `cli-01-vitrine` … `cli-17-lista-de-espera` ([INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)).
- **Depende de:** BE-03 e UI-00.D.

1. **M3.UI-RESERVA:** vitrine com fotos (fundo da categoria sem foto), folha do serviço, adicionais depois de escolher, barra com total, "Com quem", calendário semana ↔ mês com próximo horário livre, seus dados, confirmada (como chegar), completar perfil com aceite LGPD. AC: dias fora da janela/antecedência não clicáveis; dia lotado clicável só com lista de espera; telefone já cadastrado não revela dados sem verificação (`BR-CLI-008`).
2. **M3.UI-MINHA-RESERVA:** minha reserva pelo link (remarcar, segurar cancelamento com até 3 horários, menos de 24 h), marcar de novo, dia lotado e lista de espera. AC: cancelamento < 24 h mostra o contato do salão; escolher oferta vira remarcação; link alheio mostra erro sem dados.

