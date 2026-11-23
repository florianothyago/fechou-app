---
tags: [fechou, adr, dec-026, comunicacao, whatsapp, n8n, integracao]
created: 2026-10-29
updated: 2026-11-22
status: vigente-em-parte
---

# DEC-026 — WhatsApp pela API oficial com coexistência e n8n na borda

> **Objetivo deste documento:** Fixar como o Fechou envia e recebe WhatsApp por salão sem perder o número do salão, e o que fica no código do Fechou versus no n8n (ferramenta de automação visual).

**Status:** Vigente em parte — aprovada por Thyago em 2026-10-29. A [DEC-032](DEC-032-WhatsApp-via-Evolution-API.md) substituiu o provedor em 2026-11-22 e atribuiu ao Fechou o envio direto e o recebimento de status em 2026-11-23. Consulte a DEC-032 para os trechos superados.

---

## 1. Contexto e Problema
- O salão piloto usa o **app WhatsApp Business no celular** com o **número geral do salão** e não pode perder esse número **(decidido)**.
- O `HttpWebhookMessagingGateway` (`DEC-025`, `BR-MSG-004`) já entrega a outbox (`MensagemDisparo`) a um webhook com HMAC (assinatura), chave de idempotência e bloqueio de IP privado, mas não há provedor, retorno de status, medição de uso nem chatbot.
- APIs não oficiais (Evolution, Z-API) arriscam banimento do número.
- O chatbot começa **atendendo clientes no WhatsApp** **(decidido)**; custo para o salão em **franquia no plano + excedente** **(decidido)**.
- Pesquisa datada: Brain `wiki/concepts/whatsapp-api-oficial-para-saas-com-varios-negocios-exige-provedor-ou-tech-provider-e-coexistencia.md` (preços e regras de 2026-10; reconfirmar antes de contratar).

## 2. Decisão Técnica
1. **Só API oficial da Meta (WhatsApp Cloud API) com coexistência** **(decidido)**: o número continua no app do celular e a API usa o mesmo número. Conexão por *Embedded Signup* ("Conectar WhatsApp" com login da Meta) dentro de Configurações › Integrações. APIs não oficiais ficam proibidas em produção (restringe `BR-MSG-004`).
2. **"O Fechou decide, o n8n entrega e conversa"** **(decidido)**:
   - **Fechou (núcleo, código):** quando enviar, para quem, com qual texto (renderização do modelo), travas (`BR-CRM-004`, opt-out, fuso `BR-AGE-013`), outbox idempotente (`BR-MSG-003`), status, medição de uso por salão, regras de agenda usadas pelo robô.
   - **n8n (borda):** recebe a outbox já renderizada, chama o provedor/Meta, devolve o status; roda o fluxo do chatbot usando as ferramentas do Fechou (API) e o nó de agente de IA. Nenhuma regra de negócio, preço ou disponibilidade é calculada no n8n.
3. **Contratos novos** (detalhes em [API-CONTRACTS](../specs/mvp-v3/API-CONTRACTS.md) e [INT-01](../specs/mvp-v3/integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md)):
   - Saída: evento da outbox para o webhook do n8n com `conteudo` renderizado, `categoria` Meta (`utility` | `marketing` | `service`), `modelo` e `variaveis` (o n8n não monta texto).
   - Retorno de status: `POST /api/integracoes/whatsapp/status` assinado (HMAC), idempotente por `mensagemId` + `status`; atualiza `ENVIADO` / `ENTREGUE` / `LIDO` / `FALHOU`.
   - Ferramentas do robô: `/api/integracoes/bot/*` (serviços, horários livres, marcar, remarcar, cancelar, minha reserva) autenticadas por **chave por salão** com escopo mínimo; reaproveitam os casos de uso da agenda (mesmas regras de `BR-AGE-002/003/011/014`).
   - Pausa do robô: mensagem enviada pela gestora no app (evento `smb_message_echoes`) ou pedido de "falar com uma pessoa" pausa o robô naquela conversa até a gestora liberar ou por 12 h.
4. **Provedor como adaptador trocável.** A escolha entre provedor credenciado (BSP: 360dialog, Twilio, Blip, Zenvia) e o Fechou como *Tech Provider* da Meta está **em aberto** (`D-05` em [DECISIONS](../specs/mvp-v3/DECISIONS.md)). O contrato Fechou ↔ n8n não muda com a escolha.
5. **Medição de uso por salão:** cada envio pela API grava categoria e salão; a soma mensal alimenta franquia e excedente (valores comerciais em `PRICE-TERMS`).
6. **Fallback `wa.me` continua:** sem integração ativa, ou com falha, a fila de 1 clique abre a conversa com o texto pronto e registra `ABERTA_WHATSAPP` (`BR-MSG-003`).

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** Renderizar o texto no Fechou; mandar ao n8n só o necessário (sem histórico nem dados de saúde, `BR-CLI-007`).
- **DO:** Validar HMAC, horário e idempotência em toda rota chamada pelo n8n; chave por salão guardada com hash.
- **DO:** Tratar o n8n como cliente externo: as rotas `/api/integracoes/*` passam pelo mesmo escopo de tenant (`DEC-001`, `DEC-014`) e pelos casos de uso dos módulos (`ARCH-004`).
- **DON'T:** Calcular disponibilidade, preço, comissão ou elegibilidade dentro do n8n.
- **DON'T:** Usar API não oficial, colocar token da Meta/provedor no repositório ou enviar mensagem real sem OK de Thyago (só para o número dele em teste).
- **DON'T:** Fazer o robô responder com assistente de uso geral (proibido pela Meta desde 2026-01-15); o robô atende só o salão.

## 4. Verificação Automatizada
- Testes de rota: HMAC inválido → `401`; replay do mesmo status → sem efeito; chave de outro salão → `403`.
- Testes de caso de uso: ferramentas do robô aplicam as mesmas regras da reserva pública (janela, antecedência, concorrência `Serializable`).
- Teste de domínio: pausa do robô por eco da gestora e por pedido de pessoa.
- `ARCH-004`: rotas `/api/integracoes/*` sem acesso direto a `db`.
