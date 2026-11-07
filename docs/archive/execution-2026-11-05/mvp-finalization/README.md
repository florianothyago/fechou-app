---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# Fechou — plano executável para concluir o MVP e chegar ao primeiro salão pagante

> **Retomada vigente:** este plano nasceu em 2026-10-27 e foi ampliado pelo v3. A estrutura da fila ainda passa no validador, mas seus estados não foram reconciliados com todas as entregas posteriores. Não despachar automaticamente os pacotes que ele imprime como prontos. Use [STATE](../../../execution/STATE.md), [HANDOFF](../../../execution/HANDOFF.md) e o [diagnóstico atual](../REPOSITORY-CLEANUP-2026-11-05.md).

Data: 2026-10-27. Base técnica auditada: **ee09ad4**, main publicada e CI aprovado na rodada anterior. Branch desta entrega: `codex/mvp-specs-20261027`. Objetivo dado por Thyago nesta conversa: terminar o MVP, organizar tarefas para executores menores e preparar implantação no salão com foco em receita. Não é mais uma migração genérica das seis waves; elas já estão entregues.

[Resumo do estado atual e das specs implementadas/pendentes](STATUS.md).

## O que entregar e como saber que terminou

1. **Produto operável:** gestora configura o salão, cliente reserva/administra, profissional atende no próprio escopo, gestora/profissional fecham com valores exatos, repasse/caixa são reconciliáveis e CRM/hooks funcionam conforme DEC-025. Erros/retries não viram dinheiro duplicado nem informação falsa.
2. **Arquitetura desta rodada concluída:** decisões/orquestração nos casos de uso e domínio; adaptadores ficam com persistência/transação/retry/codec/gateway. Telas compostas por views/controllers/clients por jornada; não basta mover um page.tsx inteiro de pasta. Ports específicos, sem Prisma/HTTP/any na aplicação.
3. **Piloto apto a operar:** segurança relevante tratada, instalação reproduzível, E2E por jornada, destino autorizado, backup/restore e rollback ensaiados, usuárias reais executando tarefas. CI verde sozinho não cumpre este gate.
4. **Primeira receita:** preço/escopo aceitos e pagamento recebido/conferido pelo responsável. Código pronto, proposta enviada, login feito e lucro são fatos diferentes. Não há preço, salão, orçamento ou receita confirmados nesta conversa.

Os três pilares DEC-025 continuam no plano. Uma operação inicial em modo manual assistido pode ser opção explícita do piloto, mas não apaga o escopo de hooks/CRM nem permite chamar automação não entregue de concluída. Gate técnico e receita avançam em paralelo; não comprar infraestrutura ou montar billing antes da necessidade/decisão.

## Índice de specs e fonte de verdade

- [Fila executável — WORK-QUEUE.json](WORK-QUEUE.json): 61 tarefas/pacotes com dependências, paths exclusivos, decisões e tipo de executor. Cada pacote com A/B/C é despachado **uma microfatia de cada vez**, nunca tudo ao mesmo modelo menor.
- [Contratos API/DTO](../../../specs/mvp-v3/API-CONTRACTS.md): CORE-ID, prontidão, BKG-SUMMARY, FIN-PREVIEW/SERIES/MOVEMENTS. CID-A e FIN-A já entregaram suas adições; os demais endpoints/contratos propostos ainda precisam de implementação.
- [Rastreabilidade IMP-01..12 e E2E-01..12](../../../specs/mvp-v3/TRACEABILITY.md): diferencia implementação/evidência parcial/pedência/decisão. Os AC originais continuam estáveis; os IDs novos detalham tarefas, não substituem aceite.
- [Decisões pendentes](../../../specs/mvp-v3/DECISIONS.md), [contrato de despacho/revisão](DISPATCH.md) e [evidência desta rodada](EVIDENCE.md).

| Frente | Specs | Trabalho fechado |
| --- | --- | --- |
| Confiabilidade de negócio | [CORE-01 identidade/prontidão](../../../specs/mvp-v3/core/CORE-01-IDENTIDADE-E-PRONTIDAO.md), [CORE-02 tempo/caixa](../../../specs/mvp-v3/core/CORE-02-TEMPO-E-CAIXA.md), [CORE-03 financeiro/leituras](../../../specs/mvp-v3/core/CORE-03-FINANCEIRO-E-LEITURAS.md), [CORE-04 agenda/CRM](../../../specs/mvp-v3/core/CORE-04-AGENDA-E-COMUNICACAO.md) | Sessão revogada, contexto cliente, prontidão coerente, sete dias, prévia autoritativa, gestão por grant, revalidação antes de enviar |
| Backend Clean/Hexagonal | [ARC-00 contrato](../../../specs/mvp-v3/architecture/ARC-00-TRANSACTION-PORTS.md), [ARC-01 financeiro](../../../specs/mvp-v3/architecture/ARC-01-FINANCEIRO.md), [ARC-02 agenda](../../../specs/mvp-v3/architecture/ARC-02-AGENDA.md), [ARC-03 identidade/catálogo/clientes](../../../specs/mvp-v3/architecture/ARC-03-IDENTIDADE-CATALOGO-CLIENTES.md), [ARC-04 comunicação](../../../specs/mvp-v3/architecture/ARC-04-COMUNICACAO.md), [ARC-05 integração](../../../specs/mvp-v3/architecture/ARC-05-INTEGRACAO-E-SENTINELAS.md) | Ports Tx específicos, autorização/replay e negócio/recibo/evento na mesma transação; tirar regra/orquestração dos adapters sem reescrita global |
| Fundação cliente | [UI-00 comum](../../../specs/mvp-v3/ui/UI-00-FUNDACAO-E-CONTRATOS.md), [UI-00.A microtarefa](../../../specs/mvp-v3/ui/UI-00A-COMMAND-INTENT.md) | Leitura confiável, estados explícitos, intenção/key/snapshot recuperáveis, sessão/cleanup e feedback |
| Conta e operação | [UI-01 conta/onboarding/catálogo](../../../specs/mvp-v3/ui/UI-01-CONTA-ONBOARDING-E-CATALOGO.md), [UI-02 reserva pública](../../../specs/mvp-v3/ui/UI-02-RESERVA-E-GESTAO-PUBLICA.md), [UI-03 agenda gestora](../../../specs/mvp-v3/ui/UI-03-AGENDA-GESTORA-E-DASHBOARD.md), [UI-04 portal profissional](../../../specs/mvp-v3/ui/UI-04-PORTAL-PROFISSIONAL.md) | Separação real de responsabilidades e jornadas recuperáveis sem mudar identidade visual |
| Atendimento e recorrência | [UI-05 fechamento](../../../specs/mvp-v3/ui/UI-05-FECHAMENTO-COMPARTILHADO.md), [UI-06 financeiro](../../../specs/mvp-v3/ui/UI-06-FINANCEIRO-CAIXA-E-REPASSES.md), [UI-07 CRM](../../../specs/mvp-v3/ui/UI-07-CLIENTES-RETENCAO-E-COMUNICACAO.md) | Gorjeta/distribuição, comprovante, repasse/despesa/estorno/caixa e contato rastreável |
| Qualidade e entrada em uso | [OPS-01 dependências/CI](../../../specs/mvp-v3/operations/OPS-01-DEPENDENCIAS-E-CI.md), [OPS-02 evidências/operação](../../../specs/mvp-v3/operations/OPS-02-EVIDENCIAS-E-OPERACAO.md), [OPS-03 implantação](../../../specs/mvp-v3/operations/OPS-03-IMPLANTACAO-NO-SALAO.md), [OPS-04 cliente/receita](../../../specs/mvp-v3/operations/OPS-04-PRIMEIRO-CLIENTE-E-RECEITA.md) | Instalação/segurança, jornadas reais, logs/volume, restore/rollback, importação, treinamento, oferta e recebimento |

### Relação com os 12 pacotes existentes

IMP-01→CORE-02 + TMP + UI-01/02/06/07 + QA tempo. IMP-02→UI-00/05/06/07 + CORE financeiro/agenda + ARC recibos. IMP-03→CORE-01 + UI-01 + guardas e QA. IMP-04→CORE-01/CAT + UI-01. IMP-05→CORE-04 + UI-02/03/04. IMP-06→CORE-03 + UI-05. IMP-07→CORE-02/03 + UI-06. IMP-08→CORE-03 + UI-00/06. IMP-09→CORE-04 + UI-07 + ARC-04. IMP-10/11→OPS-02 e todas jornadas UI. IMP-12→OPS-01/02/03. Nenhum item vira concluído só por ter nova spec.

## Ordem para executar agora

**Primeiro lote implementado:** CID-A (`e81f0cf`), UI-00.B (`28e8a59`) e FIN-A (`befb128`), revisados e integrados após execução em três worktrees. UI-00.A já estava em `e5c7086`. **Segundo lote implementado:** TMP-A (`6d319a1`), ARC-00.A (`99df668`) e UI-00.C (`2179169` + revisão integrada), com sessão/logout e repasse recuperável conectados à interface. **Próximo lote independente:** ARC-00.B, CID-B e UI-06.A. O coordenador integra mudanças sequencialmente e mantém os gates do [CI](CI.md). DEP-A/ENV-A/COM-A podem ser preparados respeitando limite total de trabalho ativo.

**Lote de contratos backend:** CID-B/C, FIN-B/C/E e AG-A/B fecham segurança/contratos para as telas; CORE não espera extração de todos módulos. ARC-00.A→B→C estabiliza o runner; depois extrações por módulo podem paralelizar **entre módulos**, na ordem local da fila. TMP-B aguarda D-01; arquitetura puramente estrutural e correções independentes continuam enquanto isso.

**Lote de interface:** cada UI-01..07.A começa depois da fundação de leitura, em features próprias, sem editar roots. Após APIs reais e controller de comandos, fechar microfatias finais. Uma única integração de HTTP (API-I) e uma única integração UI (UI-I) compõem rotas/pages/hooks/wrappers em lotes revisados. Tempo final/caixa expandido não são implementados por adivinhação.

**Fechamento:** ARC-05 + E2E completo + dependências seguras + logs/lotes/benchmark + restore/staging; depois implantação assistida e recebimento manual conforme termos escolhidos. Medir o tempo real da primeira microtarefa/família, retrabalho e custo de tokens para ajustar tamanho/agenda; não prometer dias/horas sem throughput observado.

```mermaid
flowchart LR
  C[CID-A/B e contratos backend] --> F[CORE financeiro / agenda / CRM]
  U[UI-00.A/B/C] --> J[UI por jornada]
  F --> J
  A[ARC-00 contrato Tx] --> M[Extração por módulo]
  F --> M
  D[D-01: fuso e legado] --> T[Tempo final e caixa]
  T --> J
  J --> I[Integração API/UI e E2E]
  M --> I
  S[Segurança e CI] --> R[Staging / restore / rollback]
  I --> R
  O[Operação e volume] --> R
  R --> P[Piloto assistido]
  B[Cliente / oferta / termos] --> P
  P --> V[Recebimento confirmado]
```

O diagrama resume frentes, não substitui as dependências por microfatia da fila. Dependência técnica local não significa esperar todos os módulos do sistema para começar outra jornada.

## Regras de paralelismo e integração

- Sem limite fixo de implementadores simultâneos (decisão de Thyago, 2026-10-29). O que vale é não haver dois donos do mesmo arquivo, área (`ownerGroup`) ou banco ao mesmo tempo; o validador confere isso no próximo lote.
- Uma branch/worktree por owner e tarefa a partir do **commit de handoff desta branch**, não de main antiga sem specs. Preservar checkout e alterações de outras sessões. Install/build isolados por worktree; package/lockfile/workflow têm owner próprio.
- Um owner por módulo enquanto seus ports/DTOs/infra mudam; correção funcional e extração do mesmo módulo são sequenciais. ARC-03.I/C/L são separados, mas teste compartilhado identity-catalog não pode ser editado por dois workers ao mesmo tempo.
- **Ownership consolidado prevalece sobre permissões amplas nas specs individuais:** UI workers escrevem `src/features/<jornada>/**` e testes de componente da jornada. UI-I é dono de **todas as pages/wrappers legados/hooks globais** durante o wiring. QA é o único escritor de `tests/e2e/**`; workers entregam cenários ao QA. API-I é dono de `src/app/api/**`, authz e API.md. DB-I é dono de schema/migrations. Coordenador é dono de STATE/HANDOFF/master/fila. Primitives/tokens globais só em tarefa própria.
- Não criar múltiplos providers ou copies de engine/frontend. Cliente não importa fachada servidor de `src/modules`, Prisma ou infra. Helpers cliente ficam em `src/features/shared`; primitives existentes continuam `src/components/ui`.
- PostgreSQL/Playwright executam em fila **por ambiente**. O preview já em 3101/DB55435 não pode ser derrubado silenciosamente; reservar janela ou destino próprio. Teste unitário puro pode rodar paralelo. Não iniciar reset/prune/importação real para ganhar velocidade.
- Gate por microfatia: comportamento focal, arquitetura e tipos. Gate na integração: suíte completa/PG sem skips requeridos, lint/build/worker e E2E aplicáveis. Não repetir build de todo app a cada função sem mudança que justifique. O coordenador resolve conflito de contratos antes de juntar branches.

## Roteamento de modelo e limites

Executor menor recebe contrato exato, paths e teste do comportamento. Usa os prompts de cada spec e DISPATCH. Revisão humana/técnica maior fica em contrato Tx, dinheiro, autorização, migração, ambientes e integração. Se o executor precisa decidir produto/preço/fuso, inventar API ou ampliar write scope, ele retorna a divergência e segue apenas partes independentes; não redesenha por conta própria. Registrar tokens/custo reais se a plataforma os fornecer; não pressupor economia por chamar um modelo de menor.

A prioridade é chegar a um salão que usa e paga com segurança, não acumular classes/specs. As tarefas desta fila são necessárias aos aceites mapeados, com fases distintas; funcionalidades novas fora deles entram depois de evidência do piloto. O fato de planejar não compra serviço, dispara mensagem, autoriza banco remoto ou promete lucro.

## v3 — telas do lab, integrações e marcos M1–M7 (2026-10-29)

Thyago decidiu levar **todas as telas do lab v3 ao MVP** ("ja quero tudo no mvp"), com integrações de WhatsApp oficial/n8n e e-mail. Isso amplia o escopo acima; a ordem é por dependência em sete marcos.

- **Comece por:** [DISPATCH § Roteamento v3](DISPATCH.md) (marcos, executores, ciclo, prompt), [UI-STACK-V3](../../../specs/mvp-v3/ui/UI-STACK-V3.md) (stack, dados ao vivo, fidelidade ao lab), [INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md) (tela → captura → regra → spec).
- **Specs novas:** [backend/](../../../specs/mvp-v3/backend/_COMUM.md) BE-01..06, [integration/INT-01](../../../specs/mvp-v3/integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md), [UI-00.D](../../../specs/mvp-v3/ui/UI-00D-DESIGN-SYSTEM-V3.md), [UI-08](../../../specs/mvp-v3/ui/UI-08-CONFIGURACOES-E-INTEGRACOES.md) e seção "v3" em UI-00..07; cartões em [ui/stack/](../../../reference/ui-stack-v3/next-16.md).
- **Contratos e decisões:** [API-CONTRACTS § v3](../../../specs/mvp-v3/API-CONTRACTS.md), [DECISIONS](../../../specs/mvp-v3/DECISIONS.md) (D-01/02/04 encerradas; D-03, D-05..07 abertas), ADRs DEC-026..030 (propostas) em `docs/adr/`.
- **Ownership v3 (prevalece sobre o item de ownership acima para tarefas v3):** cada tarefa declara `writes`; schema só em `M?.BE-SCHEMA`; rotas novas pela tarefa de backend dona do módulo; E2E, capturas e wiring final pelo `M?.INT` (orquestrador), sem integrador global UI-I/API-I.
- **Rastreabilidade:** [TRACEABILITY § v3](../../../specs/mvp-v3/TRACEABILITY.md). Validação estrutural: `node scripts/validate-mvp-plan.mjs` (exige `marco` e `executor` nas tarefas abertas).
