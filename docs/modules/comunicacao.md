---
tags: [fechou, module-spec, comunicacao, hooks, webhooks, whatsapp, campanhas, crm, dec-025]
created: 2026-10-19
updated: 2026-10-29
status: vigente
---

# Module Spec: `src/modules/comunicacao` (Hooks da Agenda, Reativação, Campanhas e Outbox)

> **Objetivo deste documento:** Especificar de forma autocontida o 6º subdomínio **`comunicacao`** (`RF-MSG-001` a `RF-MSG-004`, aprovado na `DEC-025`), responsável por reagir aos 4 hooks de agendamento/fechamento, disparar mensagens de reativação e promoções do CRM respeitando a trava anti-spam (`BR-CRM-004`), manter a Outbox auditável e integrar com provedores de Webhook plugáveis + fallback `wa.me`.

---

## 1. Fronteira do Módulo e Modelos Prisma

- **Modelos de Escrita (Donos):**
  - `MensagemDisparo` (Outbox / Log auditável de cada mensagem gerada ou enviada pelo salão).
  - `CampanhaComunicacao` (Lotes de disparo de promoção ou reativação criados pela gestora).
- **Modelos Consultados via Ports de Leitura:** `Salon` (configuração de webhook/templates), `Cliente` (`telefone`, `optOutComunicacao`, `ativo`), `Agendamento` (dados do agendamento e checagem de agendamento futuro com `status IN ('agendado', 'em_atendimento')`).
- **Requisitos e Regras Atendidos:** `RF-MSG-001..004`, `BR-MSG-001..004`, `BR-CRM-003..004`, `RNF-REL-001`, `DEC-025`.

```text
src/modules/comunicacao/
├── domain/
│   ├── services/MessageEligibilityPolicy.ts  # Aplica trava anti-spam BR-CRM-004 (agendamento futuro, cooldown 15d, opt-out)
│   ├── services/MessageTemplateRenderer.ts   # Renderiza variáveis ({clienteNome}, {dataHora}, {servico}, {linkAgendar})
│   └── services/WhatsAppLinkBuilder.ts       # Gera https://wa.me/55...?text=...
├── application/
│   ├── ports/
│   │   ├── IComunicacaoRepository.ts
│   │   └── IMessagingWebhookGateway.ts
│   └── use-cases/
│       ├── ProcessarHookAgendamentoUseCase.ts # Trata criado, lembrete, alterado, concluido
│       ├── DispararReativacaoClientesUseCase.ts
│       ├── CriarEDispararCampanhaPromocaoUseCase.ts
│       ├── EnviarMensagemDiretaCrmUseCase.ts
│       └── ListarHistoricoMensagensUseCase.ts
├── infrastructure/
│   ├── PrismaComunicacaoRepository.ts
│   └── HttpWebhookMessagingGateway.ts        # Disparo HTTP com timeout (5s) e captura de erro
└── index.ts
```

---

## 2. Evolução de Schema Prisma do Subdomínio (`WP-006` / `WP-007`)

Para suportar a fila auditável e as travas da `DEC-025`, o schema Prisma adiciona:
- Em `Cliente`: `optOutComunicacao Boolean @default(false) @map("opt_out_comunicacao")`.
- Em `Salon`: `webhookUrl String? @map("webhook_url")`, `cicloReativacaoDias Int @default(60) @map("ciclo_reativacao_dias")`, `cooldownPromoDias Int @default(15) @map("cooldown_promo_dias")`, `reativacaoAutomatica Boolean @default(false) @map("reativacao_automatica")`.
- Nova tabela `MensagemDisparo`:
  - `id String @id @default(cuid())`
  - `salonId String @map("salon_id")`
  - `clienteId String @map("cliente_id")`
  - `agendamentoId String? @map("agendamento_id")`
  - `campanhaId String? @map("campanha_id")`
  - `tipo String` (`'CONFIRMACAO' | 'LEMBRETE' | 'ALTERACAO' | 'POS_ATENDIMENTO' | 'REATIVACAO' | 'PROMOCAO' | 'DIRETA'`)
  - `canal String` (`'WEBHOOK' | 'WHATSAPP_LINK'`)
  - `telefoneDestino String @map("telefone_destino")`
  - `conteudo String`
  - `whatsappUrl String @map("whatsapp_url")`
  - `status String` (`'PENDENTE' | 'ENVIADO' | 'FALHOU' | 'BLOQUEADO_REGRA'`)
  - `motivoStatus String? @map("motivo_status")`
  - `chaveIdempotencia String @unique @map("chave_idempotencia")`
  - `enviadoEm DateTime? @map("enviado_em")`
  - `createdAt DateTime @default(now()) @map("created_at")`

---

## 3. Regras Puras de Domínio (`domain/`)

### 3.1. Distinção Entre Mensagens Operacionais vs. Promocionais/Reativação (`MessageEligibilityPolicy`)
1. **Mensagens Operacionais (`CONFIRMACAO`, `LEMBRETE`, `ALTERACAO`, `POS_ATENDIMENTO` — `BR-MSG-001`):**
   - Exigem apenas `cliente.telefone` válido.
   - **Ignoram** o *cooldown* de 15 dias e a trava de agendamento futuro (pois são gatilhos diretos do próprio agendamento).
   - Geram `chaveIdempotencia` determinística (ex.: `agendamento:${agendamentoId}:CONFIRMACAO` ou `agendamento:${agendamentoId}:ALTERACAO:${novaDataHoraISO}`).
2. **Mensagens de Retenção e Marketing (`REATIVACAO`, `PROMOCAO` — `BR-CRM-004`):**
   - **Bloqueiam com `status: 'BLOQUEADO_REGRA'`** se:
     - `cliente.ativo === false` ou `cliente.optOutComunicacao === true`;
     - `temAgendamentoFuturoAtivo === true` (existe `Agendamento` com `status IN ('agendado', 'em_atendimento')` e `dataHora >= hojeUTC`, `EC-CRM-01`);
     - `diasDesdeUltimoDisparoReativacaoOuPromocao < cooldownPromoDias` (padrão `15` dias, `EC-CRM-02`).

### 3.2. Resiliência Não-Bloqueante (`RNF-REL-001`)
- O método `HttpWebhookMessagingGateway.send(payload)` possui timeout máximo de `5000ms` e captura qualquer exceção HTTP/rede, retornando `{ ok: false, error: '...' }`.
- O `ProcessarHookAgendamentoUseCase` grava o registro em `MensagemDisparo` (com `whatsappUrl` preenchida) e, se o salão tiver `webhookUrl` configurada, tenta o envio atualizando para `ENVIADO` ou `FALHOU`. **Nenhuma falha no Webhook lança exceção não tratada para `agenda` ou `financeiro`.**

---

## 4. Contratos HTTP das Rotas do Subdomínio (`WP-007`)

*Legenda RBAC (`src/lib/authz.ts`): `G` = `gestor`.*

| Rota Planejada (`src/app/api/**`) | Métodos | RBAC | Use Case | Status Codes |
| :--- | :---: | :---: | :--- | :--- |
| `/api/crm/mensagens` | `GET`, `POST` | `G` | `ListarHistoricoMensagensUseCase` / `EnviarMensagemDiretaCrmUseCase` | `200`, `201`, `400`, `404` |
| `/api/crm/reativacao/disparar` | `POST` | `G` | `DispararReativacaoClientesUseCase` (individual ou lote para clientes elegíveis) | `200` (`{ enviados, bloqueados, links }`), `400`, `422` |
| `/api/crm/campanhas` | `GET`, `POST` | `G` | `CriarEDispararCampanhaPromocaoUseCase` (filtra base por `BR-CRM-004` e dispara) | `200`, `201`, `400` |
| `/api/crm/lembretes/processar` | `POST` | `G` | Dispara hooks `agendamento.lembrete` para agendamentos `'agendado'` das próximas 24h | `200` |

---

## 5. Matriz de Testes Obrigatórios do Módulo

1. **`MessageEligibilityPolicy.test.ts` (`domain`):**
   - Verifica que `CONFIRMACAO` passa mesmo quando a cliente recebeu `PROMOCAO` ontem (`EC-MSG-01`);
   - Verifica que `REATIVACAO` e `PROMOCAO` são bloqueadas por agendamento futuro `'agendado'`, cooldown $< 15$ dias ou `optOutComunicacao: true`.
2. **`ProcessarHookAgendamentoUseCase.test.ts` (`application`):**
   - **Caso de Borda `EC-MSG-02`:** Quando `IMessagingWebhookGateway` retorna falha (`500` / timeout), o UseCase grava `status: 'FALHOU'` com `whatsappUrl` válida e resolve sem lançar exceção.
   - Verifica idempotência: chamar o hook duas vezes para o mesmo evento não duplica envio.


## Emenda de execução DA-01.A — 2026-10-19

A aprovação posterior do Thyago antecipa `DomainEventOutbox` e `IdempotentOperation` para REM-001E. Negócio, recibo e evento persistem atomicamente; falha local impede commit. Worker e integração externa ficam WP-006, sempre após commit; falha externa não reverte negócio. `MensagemDisparo` é registro do consumidor, separado da Outbox genérica. Exemplos anteriores de emissão só em memória e chave de alteração baseada apenas no horário são históricos e substituídos por identidade estável de operação/ocorrência. Eventos e recibos não recebem TTL universal; política de validade da comunicação pertence ao consumidor. Valores monetários nos JSON são centavos BRL, preservados pelo adaptador. Contrato e provas: `docs/execution/REM-001E.md` e `tests/integration/outbox.test.ts`.

## Implementação WP-006 — 2026-10-20

Esta seção registra o runtime atual; as tabelas e nomes de casos de uso acima descrevem o contrato anterior. A implementação está em `src/modules/comunicacao/` e a prova transacional do produtor permanece em `src/shared/events/transactional-outbox.ts`.

- O consumidor `comunicacao-v1` reivindica eventos com `FOR UPDATE SKIP LOCKED`; `OutboxConsumption` guarda estado, tentativas, lease e owner. A gravação de `MensagemDisparo` e a conclusão do claim ficam na mesma transação. Evento de domínio nunca é apagado pelo consumidor.
- Mensagens têm claim/lease/fencing próprios. Antes do envio, o consumidor relê cliente, agendamento, opt-out, telefone, ciclo e cooldown. O gateway recebe payload depois do commit, usa HTTPS, HMAC opcional, chave idempotente, sem redirect, verifica DNS/IP público e limita a operação a 5s. Resultado incerto não entra em retry automático.
- A URL `wa.me` é sempre registrada como contingência. Sem webhook configurado, fica `PENDENTE` para ação manual e jamais é marcada enviada só por gerar link. A variável `FECHOU_WEBHOOK_DELIVERY_ENABLED` vem desligada por padrão.
- Rotas reais: `/api/crm/mensagens`, `/api/crm/campanhas`, `/api/crm/reativacao/disparar`, `/api/crm/lembretes/processar` e `/api/crm/outbox/processar`; todas operacionais para `gestor`. O worker recorrente pode ser iniciado como processo separado com `npm run worker:communication`; seu período é configurável. Nenhum daemon/cron foi iniciado ou implantado nesta entrega.
- Provas: `src/modules/comunicacao/domain/MessagePolicy.test.ts`, `tests/integration/comunicacao.test.ts` em PostgreSQL descartável, e smoke local de `/clientes`, `/financeiro` e `/dashboard`. Nenhum envio real foi feito.

## Extensão v3 (2026-10-29, proposta; ainda não implementada)

Fonte: [Business-Rules](../product/Business-Rules.md) 1.4–1.6, [PRD](../product/PRD.md) § 3.7, ADRs DEC-026..030 (propostas). Telas em [INVENTORY-V3](../prototypes/ui-exploration-20261028/INVENTORY-V3.md); rotas em [API-CONTRACTS](../execution/mvp-finalization/API-CONTRACTS.md) § v3. Campos de schema abaixo são propostas para a spec de backend; migração só no pacote do marco.

### Regras e requisitos
`BR-MSG-003` (status `ABERTA_WHATSAPP`, canal `EMAIL`), `BR-MSG-005..007`, `RF-MSG-005..007`, `DEC-026`, `DEC-029`.

### Schema proposto
- `MensagemDisparo`: `canal` += `EMAIL`, `WHATSAPP_API`; `status` += `ABERTA_WHATSAPP`, `ENTREGUE`, `LIDO`; `categoriaMeta?` (utility, marketing, service); `modelo?`, `variaveis?`; `provedorMensagemId?`; `emailDestino?`.
- `IntegracaoSalao`: `salonId`, `tipo` (whatsapp, email, n8n), `status` (desconectada, conectando, ativa, erro), `numeroExibicao?`, `chaveRoboHash`, `segredoWebhookRef`, `conectadoEm?` (segredos fora do banco em claro).
- `UsoMensagemMensal`: `salonId`, `mes`, `categoria`, `quantidade` (franquia + excedente, `DEC-026`).
- `ConversaRobo`: `salonId`, `telefone`, `pausadaAte?`, `motivoPausa` (gestora_respondeu, pediu_pessoa).
- `NotificacaoEquipe`: `salonId`, `destinatarioUsuarioId`, `tipo`, `recursoId`, `lidaEm?` (`BR-MSG-007`).
- `ModeloMensagem` por salão e tipo, com texto editável e variáveis permitidas (tela Mensagens › Automáticas).

### Casos de uso novos
`RenderizarMensagemUseCase` (modelo + variáveis no fuso do salão), `EntregarViaN8nGateway` (evolução do `HttpWebhookMessagingGateway` com payload renderizado), `ResendEmailGateway`, `RegistrarStatusEntregaUseCase` (callback n8n/Resend, idempotente), `RegistrarAberturaWhatsAppUseCase` (`ABERTA_WHATSAPP`), `AgendarAniversariosJob` (9h local), `NotificarEquipeUseCase` (reage a eventos da agenda, caixa e falhas), `PausarRoboUseCase`, ferramentas do robô (`BotServicosQuery`, `BotHorariosQuery`, `BotMarcarUseCase`, `BotRemarcarUseCase`, `BotCancelarUseCase`, `BotMinhaReservaQuery`) que delegam para `agenda`/`catalogo`, `ContarUsoMensalUseCase`, `EnvioEmSequenciaUseCase` (fila de 1 clique da gestora).

### Testes obrigatórios
HMAC inválido `401`; status repetido sem efeito; `ABERTA_WHATSAPP` conta na trava de 15 dias; aniversário só com data e trava; e-mail sem endereço não gera envio; robô pausado não responde; profissional só recebe notificação dos próprios horários; ferramentas do robô com chave de outro salão `403`.
