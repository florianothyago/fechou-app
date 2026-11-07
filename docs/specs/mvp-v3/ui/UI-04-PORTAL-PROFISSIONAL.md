---
id: UI-04
status: specified
date: 2026-10-27
baseline: ee09ad4
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-04 — PORTAL-PROFISSIONAL

Resultado: profissional consulta sua agenda/saldo, copia link pessoal e opera apenas os próprios atendimentos com estados consistentes e sem cópia do formulário de fechamento. Detalha IMP-03 AC-03.2/03.3, IMP-05/06/08/11; E2E-02/03/07/11/12.

## Baseline e leitura mínima

Ler IMP-03/05/06/08/11, `src/app/profissional/page.tsx`, `src/app/profissional/{agendamentos,perfil,servicos}/page.tsx`, `src/components/profissional/portal-ui.tsx`, `src/components/profissional-nav.tsx`, contratos `/api/profissional/{me,agenda,servicos}`. Root profissional concentra consulta, formulário financeiro, cancelamento, bloqueio e link; fechamento usa body any e não envia Idempotency-Key. Subpáginas e PortalState já existem: reaproveitar seus estados/accessibilidade, sem reconstruí-los.

## Ownership e contratos

Dono de `src/features/professional/**`, subpáginas `agendamentos/perfil/servicos` e `src/components/profissional/portal-ui.tsx`, com testes próprios/`tests/e2e/professional*.spec.ts`. **Não edita root `src/app/profissional/page.tsx`, navigation comum ou useSession**; UI-I integra após entrega. UI-05 é dona de fechamento compartilhado.

- `useProfessionalPortal` expõe escopo recebido do servidor, agenda/saldo/perfil como `ReadState`, data civil e ações autorizadas; não aceita profissional arbitrária por query como se fosse a sessão.
- `ProfessionalPortalView` recebe dados/callbacks e slot de `ClosingFlow`. `ProfessionalAgendaList` reaproveita status/estado já existentes, sem recalcular obrigações financeiras.
- `ProfessionalActions` usa UI-00 para cancelar/bloquear e encaminha fechamento ao componente de UI-05; botões refletem permissões do servidor, sem pressupor que esconder botão autoriza operação.
- Link pessoal mantém `/{slug}/agendar?profissional={id}` com valores da sessão validada; feedback de copiar usa status acessível. Não usar nome/slug para inventar tenant scope.

## Microtarefas, dependências e aceite

1. **UI-04.A — leitura/perfil:** extrair client/hooks e reutilizar PortalState nas subpáginas; UI-00.B. AC-U04.1: HTTP 401/403/inativa/erro técnico são distintos, sem saldo zero falso; filtros fora de ordem não exibem agenda antiga.
2. **UI-04.B — ações:** cancelar/bloquear com intenção estável e confirmação de alvo; UI-00.C + backend autorização dinâmica. AC-U04.2: profissional desativada com sessão anterior é impedida em leitura/mutação/replay, sem perda do recibo servidor; outra profissional/tenant não é acessível por URL/ID forjado.
3. **UI-04.C — composição de fechamento:** entregar props ao ClosingFlow (UI-05) e ProfessionalPortalView sem duplicar inputs/cálculo; UI-I remove o modal/handler antigo no root. AC-U04.3: gorjeta, descontos permitidos e recibo visíveis em mobile/teclado; frontend não acrescenta ações de gestora.
4. **UI-04.D — E2E:** login real por convite/cadastro já aprovado, link pessoal e agenda própria, bloqueio/cancelamento próprio, fechamento próprio e tentativa cruzada. AC-U04.4: UI/SQL coincidem após recarga e os papéis permanecem separados.

## Dependências e limites

D-01 impede concluir apenas o aceite temporal final. Revogação depende da entrega backend de IMP-03, não de timers no cliente ou alteração do JWT inventada aqui. Não exigir relação profissional-serviço baseada em histórico, não tornar profissional gestora e não criar fluxo de assinatura/recebimento do SaaS neste portal. Caso os estados ativos legados divergirem, informar ao owner financeiro/agenda antes de alterar o botão de fechar.

## Gates, reversão e prompt de execução

Aplicar os contratos de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md). Rodar arquitetura, Vitest e TypeScript; usar backend/Prisma reais no E2E e consultar SQL escopado ao runId quando houver dinheiro, replay ou concorrência. Fakes só validam estado/componente. Em cada superfície alterada, verificar teclado, foco/Escape, 360px e desktop, zoom 200% e reflow 320 CSS px; registrar screenshot sanitizado e resultado por AC, sem concluir conformidade total por axe. Não mudar a identidade visual nem tokens globais nesta tarefa.

Reversão: voltar o consumidor da jornada preservando contratos compatíveis, dados persistidos, recibos e acessos protegidos. Não apagar histórico/catálogo/Outbox nem reduzir assertions para obter verde. Escalar ao integrador se faltar DTO, regra aprovada, endpoint ou autorização; não aumentar o write scope para resolver isso silenciosamente.

> **Prompt para executor menor:** leia AGENTS, esta spec, UI-00 e apenas a read list da fatia atribuída. Confirme branch/status; há trabalho concorrente. Implemente uma única microtarefa, somente nos paths autorizados, com tipos explícitos e teste do comportamento descrito. Não importe infraestrutura/Prisma ou fachada servidor no cliente; não edite arquivos UI-I, src/modules, schema ou rotas HTTP. Preserve o backend como autoridade, resultado incerto e dados sensíveis. Entregue arquivos, interfaces exportadas, ACs demonstrados, comandos/resultados e wiring ainda necessário. Não faça commit/merge/push, deploy, envio real ou alteração de banco remoto.

## v3 — telas do lab (2026-10-29)

Marco **M2 (agenda) e M4 (ganhos)**; executor Claude Sonnet 5.5 (esforço alto). Regras comuns em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md) § Regras comuns — inclusive a fidelidade ao lab, que substitui qualquer "não mudar identidade visual/tokens" acima. Os contratos v2 desta spec continuam valendo onde a v3 não os altera.

- **Telas de referência:** `pro-01-inicio` … `pro-11-perfil` ([INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)).
- **Depende de:** BE-02, BE-04 e UI-00.D.

1. **M2.UI-PRO-AGENDA:** Início da profissional (próxima cliente com Chegou · começar, cuidado e "Da última vez"), em atendimento, marcar horário para cliente dela (busca por nome/WhatsApp), bloquear horário, agenda com encaixe, "não compareceu". AC: só a própria agenda; busca mostra só nome, telefone e visitas.
2. **M4.UI-PRO-GANHOS:** ganhos (só a própria parte), histórico com recibos, perfil com link pessoal, notificações. AC: nenhuma tela mostra divisão ou parte do salão (`BR-FIN-010`).

