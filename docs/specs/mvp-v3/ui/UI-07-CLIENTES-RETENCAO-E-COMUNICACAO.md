---
id: UI-07
status: specified
date: 2026-10-27
baseline: ee09ad4
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-07 — CLIENTES-RETENCAO-E-COMUNICACAO

Resultado: gestora mantém cadastro de clientes e usa a fila de retorno com motivos claros e estados de contato que não prometem entrega inexistente. Detalha IMP-09 AC-09.1..4 e IMP-02/08/11; E2E-09/10/11/12. O worker/provedor e revalidação antes de envio continuam com backend/operação.

## Baseline e leitura mínima

Ler IMP-02/08/09/11, `src/app/clientes/page.tsx`, `src/components/crm-workspace.tsx`, ports/resultados de clientes/comunicação e rotas CRM. Cliente tem falhas de cadastro silenciosas e sucesso temporário. CrmWorkspace combina quatro leituras em Promise.all, estado de todos os tabs e comandos no mesmo componente. Comando por fingerprint mantém key em ref, mas refresh falho após sucesso entra no catch geral; fila renderiza apenas `clientes` elegíveis e não `bloqueados`. O aviso de que wa.me não comprova envio já existe e deve ser preservado.

## Ownership e contratos

Dono de `src/features/customers/**`, `src/features/crm/**`, `src/app/clientes/page.tsx`, `src/components/crm-workspace.tsx`, testes próprios e `tests/e2e/crm*.spec.ts`. Não edita ConfigDrawer/configuração backend, worker ou raízes de outras jornadas. Wrapper antigo de CrmWorkspace pode permanecer para consumidores existentes.

- `CustomerListView`/`CustomerForm` recebem dados/erro/ações. `useCustomers` separa leitura e mutação; nome/telefone normalizados pelo backend, sem fundir pessoas por número no cliente.
- `RetentionView` recebe fila elegível e bloqueada com motivo/trilha de correção; não recalcula ciclo/cooldown no navegador. Valor ausente não vira “0 dias”.
- `CampaignComposer` mantém draft e estado de preview; prévia informativa exige contrato backend ou seleção explicitamente declarada. Não chamar contagem de toda base de “elegíveis” sem avaliação autoritativa. Confirmar payload/lote com key estável e UI-00.C, distinguindo comando confirmado de refresh falho.
- `MessageHistoryView` decodifica estados e usa rótulos sem promessa falsa: link disponível, pendente, processando, aceito pelo provedor, bloqueado, falhou e resultado incerto. Abrir link não faz mutation de enviado/cooldown. Se backend hoje tem apenas ENVIADO como aceitação, traduzir com precisão e não inventar callback de entrega.
- `useCrmWorkspace` mantém `ReadState` por lista/tab; falha em campanhas não apaga retenção já válida. Preferência opt-out só muda localmente após confirmação ou estado otimista com reversão explícita.

## Microtarefas, dependências e aceite

1. **UI-07.A — clientes:** separar API client/hook/view e feedback persistente; UI-00.B. AC-U07.1: cadastro com 400/401/500/offline exibe erro sem fechar formulário seguro; refresh/recarga corresponde ao registro persistido.
2. **UI-07.B — fila:** renderizar elegíveis e bloqueadas por motivo, próxima ação e estado individual; UI-00.B. AC-U07.2: opt-out, telefone, visita, agendamento futuro, ciclo e cooldown vêm do backend; duas tenants permanecem separadas.
3. **UI-07.C — campanhas/comandos:** integrar UI-00.C e preview definido pelo owner de comunicação. AC-U07.3: falha da lista após preparação não oferece enviar de novo com outra key; timeout fica incerto; alteração de preferência após preview é revalidada no servidor.
4. **UI-07.D — histórico e operações:** traduzir status, recolher controles técnicos (processar pendentes/lembretes) em área apropriada de gestora; manter capacidade existente sem tornar botões administrativos requisito para contato manual simples. AC-U07.4: link não muda enviado, resultado incerto orienta conferência e nenhum estado afirma entrega/leitura sem prova.
5. **UI-07.E — E2E controlado:** E2E-09/10/11; preparar campanha/contato com servidor HTTP local allowlisted ou links sem abrir WhatsApp externo, mudar opt-out após preview e reagendar/cancelar após planejamento. Testar não envio de snapshot antigo, lease/restart e SQL em backend. Sem essa revalidação entregue, AC-09.2 fica pendente; frontend não o simula para marcar PASS.

## Dependências e limites

D-01/backend temporal para bordas de ciclo/lembrete. D-03 não é escolha de provedor CRM nem aprovação de envio; nenhum provedor real será ativado por esta spec. Não alterar exceções operacionais de opt-out/cooldown aprovadas em DEC-025, prometer consentimento novo por contato direto ou emitir mensagem real para validar UI. WebhookSecret é write-only em UI-01/configuração; não duplicar formulário de segredo aqui.

## Gates, reversão e prompt de execução

Aplicar os contratos de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md). Rodar arquitetura, Vitest e TypeScript; usar backend/Prisma reais no E2E e consultar SQL escopado ao runId quando houver dinheiro, replay ou concorrência. Fakes só validam estado/componente. Em cada superfície alterada, verificar teclado, foco/Escape, 360px e desktop, zoom 200% e reflow 320 CSS px; registrar screenshot sanitizado e resultado por AC, sem concluir conformidade total por axe. Não mudar a identidade visual nem tokens globais nesta tarefa.

Reversão: voltar o consumidor da jornada preservando contratos compatíveis, dados persistidos, recibos e acessos protegidos. Não apagar histórico/catálogo/Outbox nem reduzir assertions para obter verde. Escalar ao integrador se faltar DTO, regra aprovada, endpoint ou autorização; não aumentar o write scope para resolver isso silenciosamente.

> **Prompt para executor menor:** leia AGENTS, esta spec, UI-00 e apenas a read list da fatia atribuída. Confirme branch/status; há trabalho concorrente. Implemente uma única microtarefa, somente nos paths autorizados, com tipos explícitos e teste do comportamento descrito. Não importe infraestrutura/Prisma ou fachada servidor no cliente; não edite arquivos UI-I, src/modules, schema ou rotas HTTP. Preserve o backend como autoridade, resultado incerto e dados sensíveis. Entregue arquivos, interfaces exportadas, ACs demonstrados, comandos/resultados e wiring ainda necessário. Não faça commit/merge/push, deploy, envio real ou alteração de banco remoto.

## v3 — telas do lab (2026-10-29)

Marco **M6**; executor Claude Sonnet 5.5 (esforço alto). Regras comuns em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md) § Regras comuns — inclusive a fidelidade ao lab, que substitui qualquer "não mudar identidade visual/tokens" acima. Os contratos v2 desta spec continuam valendo onde a v3 não os altera.

- **Telas de referência:** `desk-11-clientes` … `desk-20-historico-mensagens`, `gm-03-clientes`, `gm-04-ficha`, `gm-05-mensagens` ([INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)).
- **Depende de:** BE-06 e UI-00.D.

1. **M6.UI-CLIENTES:** tabela com ritmo e faltas, ficha no painel (perfil, cuidados com aceite, anotações, histórico), mensagem direta; no celular, lista e ficha. AC: total gasto só para a gestora; cuidado sem aceite não pode ser salvo.
2. **M6.UI-MENSAGENS:** para enviar (fila de 1 clique, envio em sequência), automáticas e edição com prévia, campanhas com público e contagem, histórico com status. AC: abrir no WhatsApp registra `ABERTA_WHATSAPP`; campanha mostra quantas recebem antes de confirmar; recepcionista sem campanhas e automáticas.

