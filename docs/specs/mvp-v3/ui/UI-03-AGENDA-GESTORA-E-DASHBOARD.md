---
id: UI-03
status: specified
date: 2026-10-27
baseline: ee09ad4
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-03 — AGENDA-GESTORA-E-DASHBOARD

Resultado: a gestora consulta e opera a agenda sem UI confundir indisponibilidade com vazio, com composição do dashboard separada do fluxo de fechamento. Detalha IMP-05/08/11 e fatia de IMP-04; E2E-03/06/11/12. UI-05 é dona do formulário financeiro compartilhado.

## Baseline e leitura mínima

Ler IMP-01/02/04/05/08/11, `src/app/page.tsx`, `src/app/agenda/page.tsx`, `src/components/bottom-nav.tsx`, consultas de agenda na application e seus DTOs. O root tem carregamentos de agenda/resumo/onboarding/sessão, cancelamento e fechamento na mesma página; `/agenda` também concentra calendário, dia/mês, seleção de catálogo/cliente, reserva e adicionais. Há timers de sucesso e exceções silenciosas em consultas.

## Ownership e contratos

Dono de `src/features/agenda/**`, `src/features/dashboard/**`, `src/app/agenda/page.tsx` e testes locais/`tests/e2e/internal-agenda*.spec.ts`. **Não edita `src/app/page.tsx`**: UI-I é seu único integrador. Entregar `DashboardView`, `useDashboard`, imports e props; não mover a página inteira para outro arquivo.

- `AgendaReadController` expõe período civil selecionado, filtros, `ReadState` de calendário/dia e operação de refresh; DTO de item do servidor, sem inferir status apenas pela cor.
- `AgendaView` recebe valores/callbacks; `BookingForm` administra só rascunho/erros; API client executa reserva/cancelamento/bloqueio/adicional com intenção estável. Slot é informativo, servidor revalida conflito.
- `DashboardView` recebe agenda, resumo, prontidão, callbacks de abrir reserva/fechamento/configuração; não faz fetch nem calcula comissão. Seus cards diferenciam dado não carregado de zero confirmado.
- `useDashboard` compõe leitores por responsabilidade. Falha de resumo não elimina agenda válida; aviso de desatualização por bloco. Recibo de comando confirmado sobrevive a erro de refresh.

## Microtarefas, dependências e aceite

1. **UI-03.A — leitura e calendário:** extrair client/controller de `/agenda`, componentes calendário/dia/estado; depende UI-00.B. AC-U03.1: datas e slots seguem DTO civil sem depender do fuso do navegador; erro de mês/dia não mostra calendário vazio como dado confirmado; resposta antiga não sobrescreve data atual.
2. **UI-03.B — reserva/cancelamento/bloqueio:** integrar UI-00.C e formulários separados; criar/adicionar cliente só após confirmação API. AC-U03.2: API 400/403/409 preserva seleção útil e mostra erro; timeout após commit mantém intenção; duas janelas concorrentes geram um vencedor/um conflito real.
3. **UI-03.C — dashboard modular:** produzir `DashboardView`/`useDashboard`, separar cards/resumo/agenda, receber `ClosingFlow` como composição de UI-05. Pode ser paralelo a UI-05 porque não edita root. AC-U03.3: dashboard não contém transporte ou cálculo de comissão em view; root é wiring e não repete handlers de negócio.
4. **UI-I.3 — integrar root uma vez:** após UI-01/03/05, UI-I troca os handlers antigos por hooks/componentes, preserva configuração/onboarding e navegação. Testar home→agenda→fechar→financeiro. Mudanças de API ou contrato ainda pendentes ficam explícitas, não escondidas em fallbacks.
5. **UI-03.D — prova:** E2E-03/06/11/12, com criação/recarga/alteração/cancelamento e bloqueio concorrente; verificar tenant, duração/adicionais e horário em SQL.

## Dependências e limites

D-01/backend temporal bloqueiam somente o aceite de datas locais definitivas. A mudança de apresentação pode ser feita antes. Não inventar endpoint/estado “iniciar atendimento”; seguir transições aprovadas do backend. Não permitir profissional operar backoffice pela UI. BottomNav/tokens globais pertencem UI-I; alterações no formulário de fechamento pertencem UI-05. Não criar uma segunda query/repositório no cliente.

## Gates, reversão e prompt de execução

Aplicar os contratos de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md). Rodar arquitetura, Vitest e TypeScript; usar backend/Prisma reais no E2E e consultar SQL escopado ao runId quando houver dinheiro, replay ou concorrência. Fakes só validam estado/componente. Em cada superfície alterada, verificar teclado, foco/Escape, 360px e desktop, zoom 200% e reflow 320 CSS px; registrar screenshot sanitizado e resultado por AC, sem concluir conformidade total por axe. Não mudar a identidade visual nem tokens globais nesta tarefa.

Reversão: voltar o consumidor da jornada preservando contratos compatíveis, dados persistidos, recibos e acessos protegidos. Não apagar histórico/catálogo/Outbox nem reduzir assertions para obter verde. Escalar ao integrador se faltar DTO, regra aprovada, endpoint ou autorização; não aumentar o write scope para resolver isso silenciosamente.

> **Prompt para executor menor:** leia AGENTS, esta spec, UI-00 e apenas a read list da fatia atribuída. Confirme branch/status; há trabalho concorrente. Implemente uma única microtarefa, somente nos paths autorizados, com tipos explícitos e teste do comportamento descrito. Não importe infraestrutura/Prisma ou fachada servidor no cliente; não edite arquivos UI-I, src/modules, schema ou rotas HTTP. Preserve o backend como autoridade, resultado incerto e dados sensíveis. Entregue arquivos, interfaces exportadas, ACs demonstrados, comandos/resultados e wiring ainda necessário. Não faça commit/merge/push, deploy, envio real ou alteração de banco remoto.

## v3 — telas do lab (2026-10-29)

Marco **M2**; executor Claude Sonnet 5.5 (esforço alto). Regras comuns em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md) § Regras comuns — inclusive a fidelidade ao lab, que substitui qualquer "não mudar identidade visual/tokens" acima. Os contratos v2 desta spec continuam valendo onde a v3 não os altera.

- **Telas de referência:** `desk-01-inicio` … `desk-10-agenda-semana`, `desk-49-recepcionista-inicio`, `gm-01-inicio`, `gm-02-agenda` ([INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)).
- **Depende de:** BE-01, BE-02 e UI-00.D.

1. **M2.UI-DESK-INICIO:** Início como rotina do dia (abrir, durante, fechar), Na espera com minutos, próximas chegadas, oportunidades (lacunas), amanhã; notificações; busca "/"; detalhe do atendimento com Chegou e faltas; versão da recepcionista sem gestão financeira, com valores operacionais de cobrança conforme BR-AUT-007 (2026-11-06). AC: "Chegou" em outro aparelho aparece sem recarregar (canal ao vivo); bloco com erro não esconde os outros.
2. **M2.UI-DESK-AGENDA:** agenda do balcão em colunas por profissional, encaixe na lacuna, chegou sem horário, remarcar arrastando (também por teclado) com troca de profissional e confirmação, semana com ocupação. AC: soltar nunca grava sem confirmar; conflito `409` volta o bloco e explica.
3. **M2.UI-GM:** Início e Agenda da gestora no celular (uma profissional por vez). AC: igual a `gm-01`/`gm-02`; ações de computador aparecem como aviso, não como botão quebrado.

