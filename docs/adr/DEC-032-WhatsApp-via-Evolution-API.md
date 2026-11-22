---
tags: [fechou, adr, dec-032, comunicacao, whatsapp, evolution-api, n8n, integracao]
created: 2026-11-22
updated: 2026-11-22
status: vigente
---

# DEC-032 — WhatsApp pela Evolution API (substitui 360dialog e API oficial)

> **Objetivo deste documento:** fixar o provedor de WhatsApp do Fechou para que nenhum agente volte a propor 360dialog, Meta Cloud API ou outro BSP sem nova decisão de Thyago.

**Status:** Vigente — decidida por Thyago. Pedida pela primeira vez em 2026-11-17 ("iniciar testes com Evolution API") e confirmada em 2026-11-22 ("vamos usar a evolution api daqui pra frente").

---

## 1. Decisão

1. **O provedor de WhatsApp do Fechou é a Evolution API.** 360dialog, Meta Cloud API (Embedded Signup), Twilio, Blip, Zenvia e Tech Provider da Meta deixam de ser caminho do MVP. Não pesquisar, não propor e não reabrir sem pedido explícito de Thyago.
2. **Continua valendo da [DEC-026](DEC-026-WhatsApp-Oficial-Coexistencia-e-n8n-na-Borda.md):** "o Fechou decide, o n8n entrega e conversa"; texto renderizado no Fechou; outbox idempotente; retorno de status assinado (HMAC) e idempotente; ferramentas do robô em `/api/integracoes/bot/*` com chave por salão; nenhuma regra de negócio no n8n; medição de uso por salão; fallback `wa.me`; nenhum token no repositório; nenhuma mensagem real sem OK de Thyago.
3. **Deixa de valer da DEC-026:** §2.1 (só API oficial com coexistência via Embedded Signup), §2.4 (escolha entre BSP e Tech Provider) e o `DON'T` "Usar API não oficial".
4. **Piloto:** começa com `wa.me` (1 clique, decisão de Thyago em 2026-11-21). A Evolution API entra quando a conexão e os fluxos n8n estiverem provados em teste.

## 2. O que muda nas specs

- [INT-01](../specs/mvp-v3/integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md) precisa ser revista para a Evolution API: conexão do número (instância e QR code no lugar de Embedded Signup), formato de status e eventos, eco das mensagens enviadas pela gestora (pausa do robô) e o que substitui `categoria` Meta na medição de uso.
- A tarefa `WA-PILOT` da [fila](../execution/WORK-QUEUE.json) passa a ser a conexão real pela Evolution API.

## 3. Risco conhecido

A DEC-026 registrou que APIs não oficiais podem levar ao banimento do número. A mitigação (número de teste antes do número do salão, volume e ritmo de envio) fica para a revisão da INT-01; não reabre a escolha do provedor.
