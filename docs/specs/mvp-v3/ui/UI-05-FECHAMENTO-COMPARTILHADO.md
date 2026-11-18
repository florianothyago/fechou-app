---
id: UI-05
status: specified
date: 2026-10-27
baseline: ee09ad4
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-05 — FECHAMENTO-COMPARTILHADO

Resultado: gestora e profissional usam a mesma jornada de fechamento, com gorjeta e recibo persistido, antes de o salão depender do sistema para cobrar clientes. Detalha IMP-02 AC-02.1..4 e IMP-06 AC-06.1..4, com IMP-11; E2E-07/11.

## Baseline e leitura mínima

Ler IMP-02/06/11, DEC-025, `CloseInput`/`CloseResult` e comportamento de `/api/atendimentos/fechar`, `src/app/page.tsx:confirmarFechar`, `src/app/profissional/page.tsx:handleConfirmarFechar`, testes financeiros existentes. Gestora não envia gorjeta; profissional envia. Ambos concentram estado/transporte nos roots e não enviam key estável. O backend já calcula distribuição e retorna recibo, mas não há contrato dedicado de prévia completa de comissão para a tela.

## Ownership e contratos

Dono de `src/features/fechamento/**` e testes próprios/`tests/e2e/closing*.spec.ts`. **Nunca edita os dois roots**: UI-I compõe o mesmo `ClosingFlow` neles. Também não altera ports, regras financeiras ou rotas HTTP.

- `ClosingFlow({appointment,actor,scope,open,onOpenChange,onConfirmed})` compõe view/controller. Actor vem da sessão validada; scope privado de UI-00. `onConfirmed(receipt)` é disparado uma vez por resultado terminal válido; refresh externo não reabre a comanda.
- `ClosingDraft` espelha CloseInput (agendamento, forma, régua, valor cobrado opcional, gorjeta, fornecedor/assistente/taxa quando aplicáveis). Valores HTTP continuam reais BRL; JSON de recibo/evento no servidor permanece centavos. Nada de converter novamente o CloseResult recebido em reais.
- View recebe `draft`, opções permitidas, resumo do atendimento, `previewState`, comando/receipt e callbacks. Não importa ComissionEngine servidor nem calcula rateio financeiro. Validação de máscara é apenas sintática; qualquer valor permitido/zero e status de fechamento vêm das regras backend.
- **Dependência backend FIN-PREVIEW:** antes de prometer distribuição exata pré-confirmação, owner financeiro deve oferecer prévia autorizada por tenant/ator, com valores/unidades explícitos e contrato de detecção de versão/valor superado. O executor UI não inventa endpoint nem apresenta cálculo cliente como garantia. Pode separar formulário/receipt antes; aceite de prévia final permanece pendente.

## Microtarefas, dependências e aceite

1. **UI-05.A — formulário/receipt:** componentizar inputs e resumo persistido, sem composição nas páginas; depende UI-00.B. AC-U05.1: duas instâncias por papel usam mesma implementação; erros por campo e recibo persistente com total/gorjeta/distribuição, sem sucesso de três segundos como única prova.
2. **UI-05.B — comando recuperável:** usar UI-00.C por lane de agendamento; pedir confirmação com alvo e valor e manter snapshot/key se rede cair. AC-U05.2: commit+resposta perdida+retry/recarga não duplica pagamento/comissão/evento; erro de refresh depois do commit preserva recibo confirmado.
3. **UI-05.C — prévia server-authoritative:** após FIN-PREVIEW, mostrar valores e avisar mudança de preço/régua antes de confirmar novo total. AC-U05.3: discrepância não cobra silenciosamente outro valor; dado sensível de beneficiário de outro salão é rejeitado pelo backend, mesmo com request forjado.
4. **UI-I.5 — integração única:** compor nos roots, retirar handlers/modais duplicados e manter efeitos locais da jornada. Preservar professional-only scope e ações administrativas da gestora.
5. **UI-05.D — prova financeira:** E2E-07 com R$200 e régua 30/20/50, assistente R$15 e gorjeta R$30: persistir recebimento R$230, salão R$60, fornecedora R$40, executora R$115 e assistente R$15; testar desconto, modos herda/próprio/fixo, sublocada com/sem financeiro, zero permitido, concorrência e isolamento. Consultar centavos via SQL, não apenas cards formatados.

## Dependências e limites

UI-00.C e autorização dinâmica backend são indispensáveis para fechar os ACs de mutação; D-01 para o corte temporal final do resumo. A extração não depende D-02. Não alterar a semântica de estorno, desconto máximo, gorjeta ou taxa. Se a prévia exigir um total esperado/versão, a mudança compatível é responsabilidade backend e seu aceite precede a integração. Sem cobrança online, gateway de pagamentos ou assinatura SaaS nesta spec.

## Gates, reversão e prompt de execução

Aplicar os contratos de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md). Rodar arquitetura, Vitest e TypeScript; usar backend/Prisma reais no E2E e consultar SQL escopado ao runId quando houver dinheiro, replay ou concorrência. Fakes só validam estado/componente. Em cada superfície alterada, verificar teclado, foco/Escape, 360px e desktop, zoom 200% e reflow 320 CSS px; registrar screenshot sanitizado e resultado por AC, sem concluir conformidade total por axe. Não mudar a identidade visual nem tokens globais nesta tarefa.

Reversão: voltar o consumidor da jornada preservando contratos compatíveis, dados persistidos, recibos e acessos protegidos. Não apagar histórico/catálogo/Outbox nem reduzir assertions para obter verde. Escalar ao integrador se faltar DTO, regra aprovada, endpoint ou autorização; não aumentar o write scope para resolver isso silenciosamente.

> **Prompt para executor menor:** leia AGENTS, esta spec, UI-00 e apenas a read list da fatia atribuída. Confirme branch/status; há trabalho concorrente. Implemente uma única microtarefa, somente nos paths autorizados, com tipos explícitos e teste do comportamento descrito. Não importe infraestrutura/Prisma ou fachada servidor no cliente; não edite arquivos UI-I, src/modules, schema ou rotas HTTP. Preserve o backend como autoridade, resultado incerto e dados sensíveis. Entregue arquivos, interfaces exportadas, ACs demonstrados, comandos/resultados e wiring ainda necessário. Não faça commit/merge/push, deploy, envio real ou alteração de banco remoto.

## Integração por jornada — prioridade atual

Autorizado em 2026-10-27: A/B e sua integração são prioritárias, com FIN-C garantindo ator ativo na mesma transação antes do comando/replay. Não precisam aguardar API-I inteiro, outros módulos ou a prévia ainda não entregue. C continua dependendo de FIN-B e da tradução HTTP daquele contrato. D prova cada cenário aplicável; não declarar UI-05.FINAL completa somente por A/B. O mesmo owner integra roots sequencialmente depois da entrega da feature, sem expor um fechamento desprotegido provisório.

## v3 — telas do lab (2026-10-29)

Marco **M4**; executor Claude Sonnet 5.5 (esforço alto). Regras comuns em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md) § Regras comuns — inclusive a fidelidade ao lab, que substitui qualquer "não mudar identidade visual/tokens" acima. Os contratos v2 desta spec continuam valendo onde a v3 não os altera.

- **Telas de referência:** `pro-04-fechar-comanda`, `pro-05-resultado-fechamento`, `desk-05-fechar-comanda` ([INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)).
- **Depende de:** BE-04 (e UI-05.FINAL em andamento) e UI-00.D.

1. **M4.UI-FECHAMENTO:** aplicar o visual v3 ao fluxo de UI-05.FINAL sem mudar a lógica de intenção/recibo: profissional vê só a parte dela e "Para a próxima vez" (anotação técnica); resultado em etapas; no computador, painel com divisão completa para a gestora e sem valores para a recepcionista. AC: os AC de UI-05 continuam valendo; projeção por papel conferida no E2E.

