---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Rastreabilidade de finalização do MVP

Data da auditoria: 2026-10-27  
Checkout auditado: branch `codex/mvp-specs-20261027`, HEAD `ee09ad463755a22cecdf60be31fdb558402b31e0`; árvore limpa no início.  
Escopo: comparação documental das specs IMP-01..12 com o runtime e evidências atuais. Este relatório não altera specs antigas nem declara aceite de produto.

## Regra de leitura

- **Parcial**: há implementação/evidência em parte do critério, sem satisfazer o cenário inteiro.
- **Pendente**: não localizada evidência atual suficiente para afirmar implementação e aceite.
- **Depende decisão**: a parte descrita está condicionada a decisão humana ainda aberta; partes não dependentes podem avançar.
- **Não verificado**: não foi executado nesta auditoria. Resultados citados de relatórios são evidência histórica do SHA/execução ali indicada, não execução neste checkout.
- Interfaces tipadas, enumeração de testes, sucesso de build ou teste unitário isolado não concluem critérios de produto que pedem jornada, SQL, concorrência, evidência operacional ou validação humana.

## Matriz IMP e critérios AC

| IMP | Status atual | ACs atuais e status | Prova localizada e limite | Próximo trabalho independente / bloqueio |
|---|---|---|---|---|
| IMP-01 Tempo e fusos | Pendente; mudança de política depende de D-01 | AC-01.1 pendente; AC-01.2 pendente; AC-01.3 pendente; AC-01.4 pendente | `src/shared/civil-time/agenda-time.ts` centraliza helpers civis; `src/modules/comunicacao/domain/MessagePolicy.ts` contém validade temporal; `PrismaFinanceiroRepository` executa cortes. A existência de helpers e testes não comprova T-01..10, dois fusos, portal/fila/worker nem SQL antes/depois. | Inventariar testes de regressão temporal e corrigir cenários que não dependem da política; não alterar semântica/schema condicionados a D-01. |
| IMP-02 Comandos e recibos | Parcial; base estrutural entregue | AC-02.1 pendente; AC-02.2 parcial; AC-02.3 parcial; AC-02.4 pendente | Interfaces de repositório tipadas em `src/modules/{financeiro,agenda,comunicacao}` e decodificação de recibos no adaptador estão descritas em `docs/archive/execution-2026-11-05/ARCHITECTURE-COMPLETION-2026-10-26.md`; `tests/integration/` cobre parte de transações/replay conforme relatório dessa execução. Não há prova da jornada de repasse com resposta perdida, reutilização indevida da chave, logout/troca de conta ou B→B/B→C para todos os comandos. | Independente de D-01..04: priorizar E2E-06 / retry de repasse, recibo, conflito de fingerprint e replay autorizado com PostgreSQL; registrar casos exatos executados. |
| IMP-03 Identidade e acesso | Parcial; recuperação condicionada a D-03 | AC-03.1 parcial; AC-03.2 pendente; AC-03.3 parcial; AC-03.4 pendente; AC-03.5 depende decisão | `tests/e2e/auth-tenant.spec.ts` verifica cadastro/login/logout do gestor, credencial incorreta e bloqueio de endpoint gestor para profissional; relatório `IMP-10-11-EXECUCAO-2026-10-20.md` registra 4/4 Playwright. AC-03.1 exige ainda duplicidade/rede/preservação; AC-03.2 inativação de sessão emitida; AC-03.3 convite/corrida/redirect; AC-03.4 limiter e normalização não provados. | Sessão revogada e convite/limiter podem ser investigados sem D-03. Recuperação real de senha só após D-03. |
| IMP-04 Onboarding e catálogo | Pendente | AC-04.1 pendente; AC-04.2 pendente; AC-04.3 pendente; AC-04.4 parcial | `tests/e2e/auth-tenant.spec.ts` cria serviço/profissional/régua via Prisma para preparar isolamento; isso é fixture, não jornada de onboarding/catálogo. Não demonstra prontidão, retomada sem duplicação, fluxo comercial completo ou validação tenant/inativo via API. | Pode começar após dependências registradas IMP-01/03/11; não depende diretamente de D-01..04 para todos os cenários de catálogo. |
| IMP-05 Agenda e autogestão | Pendente | AC-05.1 pendente; AC-05.2 pendente; AC-05.3 pendente; AC-05.4 pendente | `src/modules/agenda` tem ports/casos de uso e testes de aplicação/integração citados no relatório arquitetural, mas não há E2E da UI pública obtendo grant e gerindo reserva, nem prova completa dos grants inválidos/revogados, disputa de slot e replay sem regressão de estado. | Preparar cenários com grants e concorrência; depende das bases IMP-01..03 em partes, sem depender de D-02/D-04. |
| IMP-06 Fechamento do atendimento | Pendente | AC-06.1 pendente; AC-06.2 pendente; AC-06.3 pendente; AC-06.4 parcial | `src/modules/financeiro/domain/` e testes financeiros sustentam regra isolada; o relatório de 26/10 registra suíte PostgreSQL de integração PASS, mas não os cenários de composição AC-06.2/03 nem jornada UI/concorrência AC-06.4 identificados por ID. | Implementar/validar matriz de combinações de comissão e provar valores por SQL após definição dos cenários; não inferir cobertura pelo total de testes. |
| IMP-07 Caixa, repasses e estornos | Pendente; conferência expandida depende de D-02 | AC-07.1 pendente; AC-07.2 depende decisão; AC-07.3 pendente; AC-07.4 parcial | Há operações e repositório financeiro em `src/modules/financeiro`; não localizada evidência atual que execute os valores especificados, cortes/snapshot, idempotência de repasse/despesa/estorno e prova SQL conjunta. | AC-07.1/03/04 podem ser tratados sem esperar D-02; AC-07.2 exige definição de conferência expandida. |
| IMP-08 Leituras e períodos | Pendente | AC-08.1 pendente; AC-08.2 pendente; AC-08.3 pendente; AC-08.4 pendente | Há rotas e leituras financeiras; falta evidência de estados de falha/retry na UI, sete dias inclusivos e ordenação fora de ordem reconciliada ao SQL. A especificação aponta correção da semana com seis dias como achado inicial, sem prova de remediação do cenário. | Pode avançar com testes de contrato visual/intervalo e reconciliação; dependência de IMP-01 para datas locais. |
| IMP-09 CRM e comunicação | Pendente | AC-09.1 pendente; AC-09.2 pendente; AC-09.3 parcial; AC-09.4 pendente | `src/modules/comunicacao` possui aplicação/domínio/infraestrutura e recibos tipados; `npm run worker:communication:check` (`scripts/communication-worker.ts --check`) verifica worker de forma controlada segundo relatório de 26/10. Não comprova provedor local, revalidação após mudança de preferência, retry/crash sem efeito duplicado nem sanitização de logs. | Testes do provedor local e política de revalidação podem avançar; datas dependem de D-01. Sem envio real. |
| IMP-10 E2E e evidências | Parcial; harness e quatro testes entregues | AC-10.1 pendente; AC-10.2 parcial; AC-10.3 parcial; AC-10.4 parcial | `scripts/e2e-postgres.mjs`, `compose.e2e.yaml`, `playwright.config.ts`, `tests/e2e/auth-tenant.spec.ts`; `docs/archive/execution-2026-11-05/IMP-10-11-EXECUCAO-2026-10-20.md` registra quatro Playwright PASS e destino local guardado. Guardas/runId e limpeza restrita a fixtures próprias dão evidência parcial de AC-10.2. AC-10.1 exige E2E-01..12; AC-10.3 não tem matriz completa de evidências; AC-10.4 carece jornada de replay/concorrência/rollback no browser+PostgreSQL. | Trabalho de harness já entregue não deve ser refeito. Expandir a matriz de jornada após IMP-01..09/11/12 aplicáveis; validar instalação limpa e comando documentado. |
| IMP-11 Interação e acessibilidade | Parcial, só autenticação | AC-11.1 parcial; AC-11.2 parcial; AC-11.3 parcial; AC-11.4 pendente | `tests/e2e/auth-tenant.spec.ts` cobre tabs/teclado, viewport 360px, axe em login/cadastro/erro; `IMP-10-11-EXECUCAO-2026-10-20.md` delimita resultado. Não cobre teclado em reserva/fechamento/repasse, inspeção manual de telas críticas, mobile/zoom dessas jornadas ou teste moderado com usuárias. | Componentes/padrões de feedback podem evoluir em jornadas independentes; teste moderado requer recrutamento/execução real e não se substitui por axe. |
| IMP-12 Operação, desempenho e métricas | Pendente | AC-12.1 pendente; AC-12.2 pendente; AC-12.3 pendente; AC-12.4 pendente | `npm run worker:communication:check` (`scripts/communication-worker.ts --check`) não comprova backlog/retomada operacional. Não localizados benchmark reproduzível, auditoria de artefatos/logs com correlationId ponta a ponta ou restore em destino separado. | Instrumentar e documentar localmente; restore/infra segue condicionado à autorização e destino controlado, conforme AC-12.4. |

## Matriz E2E-01..12

O único arquivo de teste de navegador localizado é `tests/e2e/auth-tenant.spec.ts`. O relatório de execução de 20/10 registra 4/4 testes em Chromium, não 12 jornadas completas.

| E2E | Status | Evidência / limite |
|---|---|---|
| E2E-01 | Parcial | Cadastro/login/logout de gestora e credencial inválida no teste de auth. Não cobre todas as variantes, duplicidade/rede ou sessão pós-inativação. |
| E2E-02 | Pendente | Sem jornada UI de criar catálogo/profissional e aceitar convite; seed via Prisma não conta. |
| E2E-03 | Pendente | Sem CRUD interno de cliente/agendamento por UI com persistência após recarga. |
| E2E-04 | Pendente | Sem agendamento público por browser/contexto isolado. |
| E2E-05 | Pendente | Sem ciclo de grant de gestão obtido pela UI nem casos negativos de expiração/revogação. |
| E2E-06 | Pendente | Sem duas sessões disputando slot e replay B→B/B→C demonstrado de ponta a ponta. |
| E2E-07 | Pendente | Sem atendimento/fechamento/gorjeta/comissão e reconciliação UI+SQL. |
| E2E-08 | Pendente | Sem fechamento de caixa, pagamento de saldo e estorno por UI. |
| E2E-09 | Pendente | Sem jornada CRM/opt-out/campanha. |
| E2E-10 | Pendente | Worker-check não equivale a consumidor exercitado contra provedor HTTP local com retry/lease/crash. |
| E2E-11 | Parcial | Teste cria dois gestores/tenants e confere separação de dados/listas, além de negar API de gestor a profissional. Não cobre cruzamentos de agenda, financeiro, CRM e catálogo, recibo/evento. |
| E2E-12 | Pendente | Viewport mobile coberto somente na autenticação; nenhum teste UTC/São Paulo ou validação de exibição temporal nas jornadas. |

## Decisões abertas e bloqueios reais

As specs/plano chamam as decisões de D-01..04; o STATE também usa D-01..D-04. O conteúdo a preservar é:

- **D-01 — fuso do salão/tempo civil:** política necessária antes de mudanças de semântica/schema e aceite temporal completo. Regressões determinísticas sem alterar política podem ser desenvolvidas.
- **D-02 — conferência de caixa:** AC-07.2 permanece condicional à aprovação do modelo de saldo informado/diferença. Não bloqueia AC-07.1/03/04.
- **D-03 — recuperação de senha:** somente AC-03.5 e recuperação real; identidade, sessão e limiter têm trabalho independente.
- **D-04 — antecedência/limites de reserva e cancelamento público:** bloqueia somente os comportamentos explicitamente dependentes da decisão; testes de Outbox local, revalidação e segurança podem prosseguir sem envio externo.

Bloqueios de validação (não equivalentes a impedimentos de código): não há suíte E2E integral; sem teste moderado não se conclui benefício de usabilidade; sem destino/escopo autorizado de restore não se conclui AC-12.4; testes locais/mockados não substituem integração real no destino requerido por cada AC. Nenhum dos documentos auditados mostra que as decisões foram aprovadas.

## Despacho sem auditoria repetida

1. Não refazer harness Playwright/PostgreSQL: `scripts/e2e-postgres.mjs`, `compose.e2e.yaml`, configuração e quatro cenários existem. Estender os casos, atualizar evidências por AC e manter a guarda `runId`.
2. Primeiro pacote de alto valor que não depende de D-01..04: IMP-02 / E2E-06, concentrado em retry de repasse, recibo, fingerprint, autorização de replay e prova PostgreSQL; confirmar quais casos de integração já cobrem cada subcenário antes de duplicar.
3. Em paralelo, investigar AC-03.2/03.3/03.4, catálogo/onboarding (IMP-04) e estados de erro de leitura (IMP-08), respeitando dependências entre jornadas.
4. Antes de declarar qualquer AC entregue, registrar SHA, comando/teste identificado, resultado, destino/identidade do banco quando aplicável e limite da evidência.

## Referências primárias consultadas

- `docs/execution/STATE.md`, `docs/execution/HANDOFF.md`, `docs/archive/execution-2026-11-05/PLANO-IMPLEMENTACAO-POS-AUDITORIA.md`.
- `docs/archive/execution-2026-11-05/specs/01-TEMPO-E-FUSOS.md` a `12-OPERACAO-DESEMPENHO-E-METRICAS.md`; `docs/archive/execution-2026-11-05/SPEC-CIVIL-TIME-E2E.md`.
- `docs/archive/execution-2026-11-05/IMP-10-11-EXECUCAO-2026-10-20.md`, `docs/archive/execution-2026-11-05/ARCHITECTURE-COMPLETION-2026-10-26.md`.
- Fontes runtime: `scripts/e2e-postgres.mjs`, `compose.e2e.yaml`, `playwright.config.ts`, `tests/e2e/auth-tenant.spec.ts`, módulos em `src/modules/` e helpers em `src/shared/`.

## Correção de leitura na retomada

Parcial em AC-02.2/3, AC-03.3, AC-04.4, AC-06.4, AC-07.4, AC-09.3 e AC-10.4 reconhece provas backend já presentes em `tests/integration/{outbox,identity-catalog,financial,agenda,comunicacao}.test.ts`: recibos/fingerprint, convite isolado/corrida, ownership/soft-delete, transações/concorrência e provedor HTTP local/leases. O total de casos não prova a composição integral desses AC com UI/recarga/períodos/ambiente. Ao despachar, reutilizar essas provas e acrescentar os cenários faltantes, sem reescrever o que já passou. UI-00.A, implementada depois desta auditoria, tem somente provas do helper cliente, ainda sem wiring nas telas.

## v3 — regras do lab → spec → tarefa → prova (2026-10-29)

Status de todas as linhas: **Pendente** (especificado, não implementado). "Prova" é o teste que fecha a regra; o E2E por marco cobre a jornada e a fidelidade ([DISPATCH](../../archive/execution-2026-11-05/mvp-finalization/DISPATCH.md) § Roteamento v3).

| Regra / decisão | Spec | Tarefa(s) | Prova mínima |
| --- | --- | --- | --- |
| `BR-AGE-013` fuso por salão (D-01) | [BE-01](backend/BE-01-BASE.md) | TMP-B, AG-TIME, FIN-D, CRM-B | Teste com dois fusos em agenda, caixa e lembrete |
| `BR-AUT-007` recepcionista, `DEC-027` | [BE-01](backend/BE-01-BASE.md), [UI-00.D](ui/UI-00D-DESIGN-SYSTEM-V3.md) | M1.BE-ROLE, M1.UI-SHELL | RBAC `403` + chaves ausentes na resposta |
| `BR-AUT-008` gestora no celular | [UI-00.D](ui/UI-00D-DESIGN-SYSTEM-V3.md), [UI-03](ui/UI-03-AGENDA-GESTORA-E-DASHBOARD.md) | M1.UI-SHELL, M2.UI-GM | E2E celular 390 px |
| `BR-AGE-011/014` janela, antecedência, cancelamento (D-04) | [BE-01](backend/BE-01-BASE.md), [BE-03](backend/BE-03-RESERVA-PUBLICA.md) | M1.BE-CONFIG, M3.BE-PUBLICO | `409 FORA_DO_PRAZO_LINK`; dia fora da janela recusado |
| `DEC-030` canal ao vivo | [BE-01](backend/BE-01-BASE.md), [UI-00.D](ui/UI-00D-DESIGN-SYSTEM-V3.md) | M1.BE-LIVE, M1.UI-DATA | Rota SSE (sessão, tenant, papel, `Last-Event-ID`) + mapa evento → chaves |
| `DEC-028` design system e fidelidade | [UI-00.D](ui/UI-00D-DESIGN-SYSTEM-V3.md) | M1.UI-TOKENS, M1.UI-KIT, todos `M?.INT` | Teste de tokens + capturas por marco |
| `BR-AGE-015` chegada | [BE-02](backend/BE-02-AGENDA-E-BALCAO.md), [UI-03](ui/UI-03-AGENDA-GESTORA-E-DASHBOARD.md) | M2.BE-BALCAO, M2.UI-DESK-INICIO | Chegada idempotente; aparece em outro aparelho |
| `BR-AGE-010/012` profissional marca e não compareceu | [BE-02](backend/BE-02-AGENDA-E-BALCAO.md), [UI-04](ui/UI-04-PORTAL-PROFISSIONAL.md) | M2.BE-PRO, M2.UI-PRO-AGENDA | Agenda de outra `403`; `409` concorrente |
| `BR-AGE-007` remarcar com troca | [BE-02](backend/BE-02-AGENDA-E-BALCAO.md) | M2.BE-REMARCAR, M2.UI-DESK-AGENDA | Não habilitada `400` |
| `BR-CAD-006` fotos, `DEC-029` | [BE-03](backend/BE-03-RESERVA-PUBLICA.md), [UI-01](ui/UI-01-CONTA-ONBOARDING-E-CATALOGO.md) | M3.BE-VITRINE, M3.BE-STORAGE (D-06), M6.UI-CADASTROS | 4ª foto recusada; sem foto fora da vitrine |
| `BR-CLI-006/007/008/010` cadastro, LGPD, verificação, marcar de novo | [BE-03](backend/BE-03-RESERVA-PUBLICA.md), [BE-06](backend/BE-06-CLIENTES-E-MENSAGENS.md) | M3.BE-PUBLICO, M6.BE-CLIENTES, M3.UI-RESERVA | Sem consentimento não grava; sem verificação não expõe |
| `BR-AGE-016/017` lista de espera, segurar cancelamento | [BE-03](backend/BE-03-RESERVA-PUBLICA.md), [UI-02](ui/UI-02-RESERVA-E-GESTAO-PUBLICA.md) | M3.BE-ESPERA, M3.BE-PUBLICO, M3.UI-MINHA-RESERVA | Ordem e prazo de 30 min; até 3 ofertas |
| `BR-FIN-010` só a própria parte | [BE-04](backend/BE-04-ATENDIMENTO.md), [UI-05](ui/UI-05-FECHAMENTO-COMPARTILHADO.md) | M4.BE-FECHAMENTO, M4.BE-GANHOS, M4.UI-FECHAMENTO | Resposta da profissional sem chaves de divisão |
| `BR-CLI-009` anotação técnica | [BE-04](backend/BE-04-ATENDIMENTO.md) | M4.BE-FECHAMENTO | Anotação na próxima visita |
| `BR-MSG-007` notificações da equipe | [BE-04](backend/BE-04-ATENDIMENTO.md) | M4.BE-NOTIF, M4.UI-PRO-GANHOS | Profissional só dos próprios horários |
| `BR-FIN-011` caixa por forma (D-02) | [BE-05](backend/BE-05-DINHEIRO.md), [UI-06](ui/UI-06-FINANCEIRO-CAIXA-E-REPASSES.md) | M5.BE-CAIXA, M5.UI-DIA-CAIXA | Motivo obrigatório; imutável; pós-fechamento no dia seguinte |
| `BR-FIN-012` repasse parcial e regra | [BE-05](backend/BE-05-DINHEIRO.md) | M5.BE-REPASSE, M5.UI-REPASSES-DESPESAS | Concorrência sem saldo negativo (PostgreSQL) |
| `BR-FIN-013/014` competência, despesas, recorrentes, planilha | [BE-05](backend/BE-05-DINHEIRO.md) | M5.BE-DESPESAS, FIN-D | Recorrente idempotente; mês = soma dos atendimentos |
| `BR-FIN-009` visão geral | [BE-05](backend/BE-05-DINHEIRO.md), [UI-06](ui/UI-06-FINANCEIRO-CAIXA-E-REPASSES.md) | M5.BE-VISAO-GERAL, M5.UI-VISAO-GERAL | Total do painel = total do mês; erro ≠ zero |
| `BR-MSG-003` `ABERTA_WHATSAPP`, `BR-MSG-005` aniversário | [BE-06](backend/BE-06-CLIENTES-E-MENSAGENS.md), [UI-07](ui/UI-07-CLIENTES-RETENCAO-E-COMUNICACAO.md) | M6.BE-MENSAGENS, M6.UI-MENSAGENS | Conta na trava de 15 dias; aniversário só com data |
| `BR-MSG-006` e-mail | [BE-06](backend/BE-06-CLIENTES-E-MENSAGENS.md) | M6.BE-EMAIL | Sem e-mail não envia; replay do webhook sem efeito |
| Configurações v3 e histórico | [BE-01](backend/BE-01-BASE.md), [UI-08](ui/UI-08-CONFIGURACOES-E-INTEGRACOES.md) | M1.BE-CONFIG, M6.UI-CONFIG | Faixa inválida `400`; histórico com antes/depois |
| `DEC-026` WhatsApp, n8n, robô | [INT-01](integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md), [UI-08](ui/UI-08-CONFIGURACOES-E-INTEGRACOES.md) | M7.BE-OUTBOX, M7.BE-STATUS, M7.BE-BOT, M7.N8N, M7.CONECTAR (D-05), M7.UI-INTEGRACOES | HMAC `401`; replay sem efeito; chave de outro salão `403`; fluxos com provedor simulado |

Tarefas v2 substituídas pelo v3 (estado `superseded` na fila): CID-D, API-I, CAX-B, UI-01/02/03/04/06/07.FINAL e UI-I. Os critérios v2 que continuam valendo estão referenciados nas specs v3 correspondentes.
