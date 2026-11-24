---
tags: [fechou, adr, dec-032, comunicacao, whatsapp, evolution-api, n8n, integracao]
created: 2026-11-22
updated: 2026-11-23
status: vigente
---

# DEC-032 — WhatsApp pela Evolution API (substitui 360dialog e API oficial)

> **Objetivo deste documento:** fixar o provedor de WhatsApp do Fechou para que nenhum agente volte a propor 360dialog, Meta Cloud API ou outro BSP sem nova decisão de Thyago.

**Status:** Vigente — decidida por Thyago. Pedida pela primeira vez em 2026-11-17 ("iniciar testes com Evolution API") e confirmada em 2026-11-22 ("vamos usar a evolution api daqui pra frente").

---

## 1. Decisão

1. **O provedor de WhatsApp do Fechou é a Evolution API.** 360dialog, Meta Cloud API (Embedded Signup), Twilio, Blip, Zenvia e Tech Provider da Meta deixam de ser caminho do MVP. Não pesquisar, não propor e não reabrir sem pedido explícito de Thyago.
2. **Continua valendo da [DEC-026](DEC-026-WhatsApp-Oficial-Coexistencia-e-n8n-na-Borda.md):** texto renderizado no Fechou; outbox idempotente; autenticação e idempotência no retorno de status; ferramentas do robô em `/api/integracoes/bot/*` com chave por salão; regras de negócio no Fechou; medição de uso por salão; fallback `wa.me`; nenhum token no repositório; nenhuma mensagem real sem OK de Thyago.
3. **Deixa de valer da DEC-026:** §2.1 (só API oficial com coexistência via Embedded Signup), §2.4 (escolha entre BSP e Tech Provider), o `DON'T` "Usar API não oficial" e a delegação de transporte e status ao n8n em §2.2–2.3.
4. **Piloto:** começa com `wa.me` (1 clique, decisão de Thyago em 2026-11-21). A Evolution API entra quando a conexão e os fluxos n8n estiverem provados em teste.

**Envio direto, decidido por Thyago em 2026-11-23.** O Fechou é o único remetente automatizado e chama a Evolution diretamente. A Evolution envia os retornos de status por `messages.update` ao Fechou, que faz a correlação pelo `key.id` do recibo no escopo do salão e da instância. O n8n cuida apenas dos fluxos do chatbot, aciona as ferramentas do Fechou e devolve as respostas de conversa ao Fechou para envio.

## 2. O que muda nas specs

- [INT-01](../specs/mvp-v3/integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md) define o envio direto, a conexão da instância via QR, os eventos de status, a pausa do robô por eco da gestora e a classificação interna de mensagens para medição.
- A tarefa `WA-PILOT` da [fila](../execution/WORK-QUEUE.json) passa a ser a conexão real pela Evolution API.

## 3. Risco conhecido

A DEC-026 registrou que APIs não oficiais podem levar ao banimento do número. A mitigação (número de teste antes do número do salão, volume e ritmo de envio) fica para a revisão da INT-01; não reabre a escolha do provedor.
