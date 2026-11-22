---
id: INT-01
status: specified
date: 2026-10-29
marco: M7
executor: codex-gpt-terra-6.1-alto (backend e fluxos); claude-sonnet-5.5-alto (tela Integrações, UI-08)
lifecycle: reference
---

> **Provedor mudou (2026-11-22):** o WhatsApp sai pela **Evolution API** ([DEC-032](../../../adr/DEC-032-WhatsApp-via-Evolution-API.md)). Trechos abaixo sobre API oficial da Meta, Embedded Signup, coexistência e 360dialog estão desatualizados até a revisão desta spec; o contrato Fechou ↔ n8n continua.


> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# INT-01 — WhatsApp oficial, n8n e chatbot

Resultado: o salão conecta o próprio número (coexistência, sem perder o app do celular), as mensagens da outbox saem pela API oficial com status de volta, e o robô atende clientes marcando, remarcando e cancelando pelas regras do Fechou. Decisão em [DEC-026](../../../adr/DEC-026-WhatsApp-Oficial-Coexistencia-e-n8n-na-Borda.md) (proposta). Regras comuns em [_COMUM](../backend/_COMUM.md).

**O Fechou decide, o n8n entrega e conversa.** O n8n não calcula horário, preço, comissão nem elegibilidade.

## Pacote de contexto
[comunicacao](../../../modules/comunicacao.md) § Extensão v3; [API-CONTRACTS](../API-CONTRACTS.md) § Integração n8n e Resend; `src/modules/comunicacao/infrastructure/HttpWebhookMessagingGateway.ts`; Brain (contexto, não dependência): `wiki/concepts/whatsapp-api-oficial-para-saas-com-varios-negocios-exige-provedor-ou-tech-provider-e-coexistencia.md` e `wiki/concepts/automacao-n8n-na-borda-e-codigo-no-nucleo.md`.

## Fluxo 1 — entrega de mensagens

```mermaid
sequenceDiagram
  participant F as Fechou (núcleo)
  participant N as n8n (borda)
  participant P as Provedor / Meta Cloud API
  participant C as Cliente
  F->>F: evento de domínio -> MensagemDisparo (outbox, idempotente)
  F->>F: travas (BR-CRM-004, opt-out, fuso) + renderiza texto/modelo
  F->>N: POST webhook n8n (MensagemParaEntrega, HMAC, idempotency-key)
  N->>P: envia (texto na janela de 24 h; modelo aprovado fora dela)
  P-->>C: WhatsApp no número do salão
  P-->>N: webhook de status (sent, delivered, read, failed)
  N->>F: POST /api/integracoes/whatsapp/status (HMAC)
  F->>F: atualiza status, soma UsoMensagemMensal, evento mensagem.status
```

Nós do n8n: Webhook (valida HMAC e horário) → Switch por `modelo` (texto livre x modelo) → HTTP do provedor → Responder `202` → (fluxo separado) Webhook de status do provedor → mapear status → HTTP assinado para o Fechou. Falha do provedor: n8n devolve `FALHOU` com código; o Fechou decide nova tentativa (backoff na outbox) e mostra `wa.me` como alternativa.

## Fluxo 2 — chatbot de atendimento

```mermaid
sequenceDiagram
  participant C as Cliente
  participant P as Provedor / Meta
  participant N as n8n (agente de IA)
  participant F as Fechou (ferramentas)
  participant G as Gestora (app no celular)
  C->>P: "Oi, tem horário sábado pra gel?"
  P->>N: webhook mensagem recebida
  N->>F: GET conversa pausada? (bot/conversas/{tel})
  alt pausada (gestora respondeu ou pediu pessoa)
    N-->>N: não responde
  else ativa
    N->>F: GET bot/servicos, GET bot/horarios
    N->>P: responde com 3 horários
    C->>P: "16h"
    N->>F: POST bot/agendamentos (Serializable, mesmas regras da reserva)
    F-->>N: recibo ou 409 (horário ocupado)
    N->>P: confirma (texto do Fechou) ou oferece outros
  end
  G->>P: responde pelo app (coexistência)
  P->>N: smb_message_echoes
  N->>F: POST /api/integracoes/whatsapp/eco -> pausa 12 h
```

Regras do robô: só assuntos do salão (serviços, horários, endereço, minha reserva); pedido de pessoa, reclamação ou dúvida fora do escopo → pausa e notificação para a gestora (`BR-MSG-007`); nunca pede nem guarda dado de saúde; mensagens de confirmação vêm renderizadas pelo Fechou.

## Tarefas e aceite

1. **M7.BE-OUTBOX — saída renderizada e uso:** `MensagemParaEntrega` com `categoria`, `modelo`, `texto`; `UsoMensagemMensal`; `IntegracaoSalao`. AC: o n8n recebe só o necessário; uso somado por salão e categoria; sem integração ativa, segue `wa.me`.
2. **M7.BE-STATUS — status e eco:** `/api/integracoes/whatsapp/status`, `/eco`, `ConversaRobo`. AC: HMAC inválido `401`; replay sem efeito; status não regride; eco pausa 12 h.
3. **M7.BE-BOT — ferramentas do robô:** `/api/integracoes/bot/*` com chave por salão (hash), delegando a `agenda`/`catalogo`. AC: chave de outro salão `403`; mesmas regras de janela, antecedência, cancelamento e concorrência da reserva pública; `origem: 'robo'`.
4. **M7.N8N — fluxos versionados:** exportar os dois fluxos em `integrations/n8n/*.json` (sem credenciais), com provedor simulado para teste local e instrução de importação. AC: fluxo 1 e 2 rodam contra o Fechou local com provedor simulado; nenhum segredo no JSON.
5. **M7.CONECTAR — conexão real** (`requiresDecisions: D-05`, ambiente autorizado): adaptador do provedor escolhido, *Embedded Signup* e teste só com o número do Thyago. AC: número conectado mantém o app; mensagem de teste chega; status volta.

## Testes focais
Rotas `/api/integracoes/*` (HMAC, replay, tenant); casos de uso do robô; renderização e categoria.

## Não escopo
Chatbot em código próprio (pode substituir o n8n depois, mantendo as ferramentas); pagamento pelo WhatsApp; grupos e chamadas (não passam pela API).
