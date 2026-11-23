---
id: INT-01
title: Fechou - WhatsApp via Evolution API, n8n e chatbot
type: reference
status: specified
date: 2026-10-29
updated: 2026-11-23
marco: M7
lifecycle: reference
knowledge_kind: reusable
project: Fechou
---

# INT-01 — WhatsApp via Evolution API, n8n e chatbot

> **Objetivo deste documento:** definir a evolução do atendimento manual por WhatsApp para o envio e o chatbot pela Evolution API, com os critérios de teste antes da ativação no salão.

## Escopo e fases

- **Piloto inicial.** A equipe abre a conversa com `wa.me` e o texto pronto. O clique registra `ABERTA_WHATSAPP` quando aplicável. Confirmação de envio ou entrega depende de evidência própria.
- **WA-PILOT fase 1.** Adaptador de texto atrás da porta `MessagingGateway` de comunicação, gravação do identificador do recibo e verificação HTTP da Evolution API v2.3.7 do [Docker local](../../../reference/DOCKER-LOCAL.md). Nos testes locais, mantenha o envio desativado e use transporte falso, sem pareamento, QR ou mensagens reais.
- **WA-PILOT fase 2.** Ativar o adaptador na fila de saída do Fechou, validar o recebimento de `messages.update` no Fechou e provar os fluxos de conversa no n8n (ferramenta de automação). Exportar os fluxos e instruções de importação sem segredos. Quando Thyago autorizar, parear uma instância via QR e usar apenas o número de teste dele. Validar o atendimento simultâneo no celular, os eventos recebidos e a recuperação da sessão antes do uso no salão.
- **Implantação na VPS (servidor virtual).** Configurar instâncias, segredos, observabilidade e a checagem determinística de sessão. A ativação exige as provas da [fila vigente](../../../execution/WORK-QUEUE.json) e autorização de Thyago.

A [DEC-032](../../../adr/DEC-032-WhatsApp-via-Evolution-API.md) fixa o início com `wa.me` e o Fechou como único remetente automatizado. O Fechou aplica as regras, renderiza as mensagens operacionais e chama a Evolution. A Evolution transporta mensagens e devolve status ao Fechou. O n8n conduz apenas os fluxos de conversa, chama as ferramentas do Fechou e devolve as respostas do chatbot ao Fechou para envio. Consulte o [módulo de comunicação](../../../modules/comunicacao.md) e os [contratos HTTP vigentes](../API-CONTRACTS.md#integração-n8n-e-resend-be-int-v3--i) para os formatos já disponíveis.

## Entrega, status e medição

1. O Fechou aplica as regras de elegibilidade, consentimento, fuso e lista de espera. A fila de saída persiste o texto renderizado e identifica cada mensagem com uma chave idempotente (chave que evita repetir a mesma operação).
2. O Fechou identifica a instância configurada para o salão e chama `POST /message/sendText/{instance}` na Evolution, com header `apikey` e JSON `{ "number": "<DDI+DDD+número em dígitos>", "text": "<texto renderizado>" }`. O servidor mantém o vínculo entre instância e salão e guarda a chave fora do Git e dos fluxos exportados.
3. Em um aceite HTTP com recibo, o adaptador retorna o `key.id` como `providerMessageId`. A conclusão de uma tentativa bem-sucedida grava o valor na coluna existente `MensagemDisparo.provedorMensagemId`. O aceite confirma a submissão à Evolution. Entrega e leitura dependem dos eventos posteriores.
4. Na fase 2, o Fechou recebe o webhook `messages.update` diretamente da Evolution, autentica a origem, resolve o salão pela configuração da instância e correlaciona o identificador do evento com o `key.id` armazenado. O mapeamento a provar é `SERVER_ACK` → `ENVIADO`, `DELIVERY_ACK` → `ENTREGUE`, `READ` → `LIDO` e `ERROR` → `FALHOU`. `PENDING` aguarda confirmação. Eventos desconhecidos ou com correlação ausente ou ambígua ficam fora da atualização. Repetições mantêm o mesmo efeito e eventos fora de ordem preservam o status mais avançado. O contrato assinado vigente de `/api/integracoes/whatsapp/status` recebe eventos já normalizados e permanece disponível nesta fase.
5. O Fechou mede mensagens confirmadas por salão e mês civil, uma vez por mensagem. A classificação vem do tipo de mensagem no Fechou. Confirmação, lembrete, alteração, pós-atendimento e lista de espera usam `utility`. Promoção, reativação e aniversário usam `marketing`. Mensagem direta usa `service`. Esses grupos são internos e mantêm compatíveis os campos atuais de medição.
6. Tempo esgotado, erro de rede ou resposta ambígua após a tentativa exigem conciliação antes de reenviar. Ao encontrar uma mensagem `PROCESSANDO` com a concessão de processamento vencida, o Fechou registra `FALHOU` com `resultadoIncerto=true` e encerra as retentativas automáticas. Preserve o link `wa.me` para contingência manual, avisando a equipe da incerteza antes de usar. A chave da fila é do Fechou. A repetição de uma chamada `sendText` precisa ser tratada como possível duplicidade.

O adaptador da fase 1 aceita os formatos de saída atuais da porta, usa o destino individual e o texto já renderizado e valida o identificador do salão antes de acessar a rede. Ele recebe a URL, a instância e a chave de configuração confiável. O tempo limite tem padrão e máximo de cinco segundos. O adaptador recusa redirecionamentos e só aceita HTTP em `127.0.0.1`, `localhost`, `[::1]` e `evolution` (rede local do Docker). O envio exige `enabled: true` na configuração própria da Evolution. HTTP 400 é rejeição explícita e HTTP 429 é resultado incerto. A fase 1 prova separadamente o adaptador e a gravação do recibo. Na fase 2, ligar o adaptador à fila, substituir o caminho legado de webhook de saída, resolver a trava de modelo vigente e validar o recebimento e a correlação de eventos antes de autorizar o envio.

Referências da Evolution. [Envio de texto](https://github.com/evolution-foundation/docs-evolution/blob/main/v2/api-reference/message-controller/send-text.mdx) e [eventos e estados](https://github.com/evolution-foundation/evolution-api/blob/main/src/api/types/wa.types.ts).

## Atendimento por chatbot

- Na Evolution, `MESSAGES_UPSERT` é a entrada para mensagens individuais novas. O n8n identifica o salão pela instância configurada, ignora sincronização de histórico e eventos de grupo, deduplica pelo identificador da mensagem na instância e traduz a entrada para `/api/integracoes/whatsapp/entrada`. Entrada e eco usam o contrato assinado do Fechou.
- Para eco, `fromMe` só indica que saiu da conta vinculada. Antes de chamar `/api/integracoes/whatsapp/eco`, distinguir mensagem manual da gestora dos envios do Fechou e do robô pela correlação dos identificadores. Com origem incerta, encaminhar para verificação operacional. Provar ambos os sentidos com o número de teste. Eco manual confirmado pausa a conversa por 12 horas ou até a retomada pela gestora.
- O robô consulta a pausa antes de responder. Pedido de pessoa, reclamação ou assunto fora do escopo deve pausar e notificar a equipe conforme o contrato de conversa. O robô atende apenas assuntos do salão e evita coletar dados de saúde. A assinatura e a chave por salão autenticam as ferramentas.
- Para marcar, remarcar ou cancelar, o robô esclarece a intenção, confirma a ação com a cliente e chama a ferramenta da agenda com os dados confirmados. Disponibilidade, preço, duração e regras de cancelamento vêm do Fechou. Só confirma uma alteração após sucesso da agenda. Conflito pede nova consulta, respeitando fuso, folgas, expediente, antecedência e duração.

## Matriz de testes dos fluxos de WhatsApp

Executar com dados fictícios e com os retornos da Evolution e do Fechou controlados antes da prova com número autorizado. Os casos abaixo são critérios de aceite para os fluxos.

| Caso | Cenário e verificação |
| --- | --- |
| BOT-01 · Áudio | Receber `audioMessage` em uma conversa ativa. Pedir que a cliente escreva o pedido. Verificar uma resposta mesmo com evento duplicado, sem download, transcrição ou alteração de agenda. Em conversa pausada, manter silêncio. |
| BOT-02 · Cancelamento ambíguo | Receber “não vou conseguir ir amanhã” sem horário. Perguntar se quer cancelar ou remarcar e confirmar de qual reserva se trata. Testar com duas reservas amanhã e com ausência de contexto de reserva. Verificar zero chamadas de alteração até haver intenção e reserva inequívocas. Se faltar contexto para identificar a reserva com segurança, encaminhar à equipe. Depois de confirmar ação e reserva, respeitar o retorno da agenda antes de responder. |
| BOT-03 · Encaixe | Cliente pede um encaixe quando a ferramenta retorna zero horários. Oferecer outra data ou consultar outra profissional com anuência. Caso queira atendimento humano, encaminhar. Verificar que somente horários devolvidos pela ferramenta são oferecidos e que o robô nunca cria um encaixe manual. |
| BOT-04 · Mensagem às 23h | Receber mensagem às 23h no fuso do salão, fora do expediente do cenário. Interpretar “amanhã” como o próximo dia civil do salão, consultar horários por essa data e oferecer os retornos da agenda. Se o pedido exigir equipe, informar que ela responde quando retomar o atendimento, sem prometer horário. A hora de chegada da mensagem, por si só, não abre horário de reserva. |
| BOT-05 · Profissional de folga | Cliente pede horário com profissional de folga na data. A agenda retorna zero horários para ela. Consultar próxima data para a mesma profissional ou buscar outra com anuência. Verificar que nenhuma reserva ou promessa é feita para a profissional durante a folga. |
| BOT-06 · Corrida e repetição | Horário oferecido foi ocupado antes da confirmação. Tratar `409`, consultar opções novas e confirmar somente após recibo da agenda. Reentrega do mesmo evento conserva a chave da operação e não repete a ação. |
| BOT-07 · Eco e passagem para equipe | Mensagem manual da gestora aciona uma pausa de 12 horas. O próprio envio do robô não pausa e não vira entrada. Pedido de pessoa aciona a pausa prevista e notifica a equipe. |
| INT-01 · Entrega | Provar autenticação por salão, confirmação, lembrete, alteração e lista de espera pelo envio direto do Fechou. Repetir a saída e os eventos `messages.update`, incluindo eventos antes do recibo, de outra instância e fora de ordem. Verificar correlação pelo ID do provedor, preservação do status e contagem única. |
| INT-02 · Falha | Simular tempo esgotado antes do recibo e depois do aceite pela Evolution, sessão caída e assinatura inválida. Verificar resultado incerto sem reenvio automático, retorno assinado inválido rejeitado e `wa.me` disponível para ação humana. |

## Monitoramento de sessão na VPS

Um script agendado consulta `GET /instance/connectionState/{instance}` com autenticação e tempo limite por instância. Só `instance.state: "open"` é saudável. Estado fechado ou em conexão, instância ausente, HTTP inválido, tempo esgotado ou corpo inesperado geram falha verificável pelo código. O script registra salão, instância, falha e horário sem segredo, QR ou conteúdo de cliente, usa código de saída diferente de zero e aciona alerta operacional fora do WhatsApp. O monitoramento deve suprimir alertas repetidos enquanto persistir a mesma falha e avisar a recuperação. A equipe confirma e trata o pareamento. Toda a checagem é determinística e roda fora do chatbot e de modelos de linguagem. [Consulta de sessão](https://github.com/evolution-foundation/docs-evolution/blob/main/v2/api-reference/instance-controller/connection-state.mdx).

## Prova local da fase 1

No `127.0.0.1:8085` do `compose.local.yaml` com `FECHOU_WEBHOOK_DELIVERY_ENABLED=false`:

| Verificação | Evidência de 2026-11-22 |
| --- | --- |
| `GET /` | HTTP 200 e versão `2.3.7`. |
| `GET /instance/fetchInstances` | HTTP 401 com chave inválida. HTTP 200 e lista vazia com a chave local. |
| `GET /instance/connectionState/{instance}` usando nome inédito | HTTP 404. |
| `POST /message/sendText/{instance}` com o mesmo nome ausente e JSON vazio | HTTP 404. Nenhum número foi fornecido. |

O teste unitário `EvolutionWhatsAppGateway.test.ts` verifica requisição, recibo, bloqueio pelo ambiente, vínculo ao salão, falhas e tempo esgotado com `fetch` falso. A prova HTTP local confirma a versão, autenticação e rejeição de instância ausente. Pareamento, entrega e retorno de status continuam como critérios dos fluxos de teste.

O pareamento pode exigir reconexão, e o uso da integração escolhida traz risco de bloqueio da conta do WhatsApp. Provar primeiro com número autorizado de teste, limitar ritmo e volume, e manter o atendimento manual disponível são condições para validar a adoção no salão.
