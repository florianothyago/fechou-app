---
id: BE-06
status: specified
date: 2026-10-29
marco: M6
executor: codex-gpt-terra-6.1-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# BE-06 — Clientes, mensagens, e-mail e campanhas

Resultado: ficha completa com cuidados (LGPD), ritmo e faltas; fila de mensagens de 1 clique com `ABERTA_WHATSAPP`; modelos editáveis; campanhas com público e contagem; aniversário automático; e-mail pelo Resend. Regras comuns em [_COMUM](_COMUM.md).

## Pacote de contexto
[clientes](../../../modules/clientes.md) e [comunicacao](../../../modules/comunicacao.md) § Extensão v3; [DEC-029](../../../adr/DEC-029-Storage-de-Fotos-e-Email-Resend-Antecipados.md); [Business-Rules](../../../product/Business-Rules.md) `BR-CLI-007`, `BR-CRM-001..004`, `BR-MSG-001..006`; [CORE-04](../core/CORE-04-AGENDA-E-COMUNICACAO.md) (CRM-B); [CORE-01 Supabase/Resend](../core/CORE-01-SUPABASE-RESEND-BACKLOG.md).

## Tarefas e aceite

1. **CRM-B — fila, cooldown e estados no fuso do salão** (CORE-04). AC original.
2. **M6.BE-CLIENTES — ficha e cuidados:** campos de `Cliente`, `ClienteCuidado` com consentimento, `/api/clientes` (ritmo, faltas, total só `G`), `/api/clientes/[id]`, `/cuidados`. AC: `BR-CLI-007` (sem aceite não grava; exclusão a pedido; visível só a quem pode); projeção sem total gasto para `C`.
3. **M6.BE-MENSAGENS — fila, modelos, campanhas, histórico e aniversário:** `/api/crm/fila`, `/mensagens/[id]/aberta`, `/modelos`, `/campanhas` com público, `/historico`; `AgendarAniversariosJob` às 9h locais. AC: `ABERTA_WHATSAPP` conta na trava de 15 dias; campanha mostra contagem elegível antes; aniversário só com data, trava e opção ligada.
4. **M6.BE-EMAIL — canal e-mail pelo Resend:** `ResendEmailGateway` atrás de porta, canal `EMAIL`, webhook `/api/integracoes/email/status`, descadastro. AC: `DEC-029` § Verificação; envio real só para o e-mail do Thyago com OK dele.

## Testes focais
Consentimento e projeção da ficha; regras de fila/campanha/aniversário; gateway de e-mail com adaptador em memória.

## Não escopo
WhatsApp pela API e robô (INT-01, M7).
