---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Contratos de integração congelados para as tarefas desta rodada

Base ee09ad4. Estes são contratos técnicos de implementação propostos para a rodada, não afirmações de endpoints já existentes. Mudança incompatível exige revisão do coordenador antes de outro executor consumir. Regras de produto/decisões D-01..04 continuam nas fontes originais. HTTP financeiro continua em reais BRL; JSON durável continua centavos. Adições não removem campos consumidos pelo código atual.

## CORE-ID — sessão privada (CID-A)

`GET /api/auth/me`: acrescentar `salonId:string`; manter `id:string` (usuário), `nome`, `email`, `papel:'gestor'|'profissional'`, `profissionalId:string|null`, `profissional` e `salao` existentes. UI converte id→userId, não deriva identidade por slug. O servidor resolve o tenant do ator validado e não aceita scope vindo do corpo/query. Ator removido/inativo é negado; nenhum hash/segredo é retornado.

## CORE-READY — prontidão (CID-D)

`GET /api/onboarding/status`: preservar contagens e completo; acrescentar `pendencias:Array<{code:'ACTIVE_PROFESSIONAL'|'ACTIVE_SERVICE'|'APPLICABLE_COMMISSION_RULE'|'BUSINESS_HOURS'|'TIME_ZONE';entityId?:string;action:'professionals'|'services'|'rules'|'configuration'}>`. `completo` deriva de invariantes backend, não de preferência de apresentação. TIME_ZONE só pode ser satisfeito pela fonte aprovada D-01, sem default de navegador. Sublocada com regras vigentes não recebe régua artificial.

## BKG-SUMMARY — gestão pública (AG-A)

Novo `POST /api/agenda/[id]/resumo-publico`, `Authorization: Bearer <bookingGrant>`; sem mutation body. DTO `{id:string,status:string,dataHoraCivil:string,duracaoMinutos:number,profissional:{id:string,nome:string},servico:{id:string,nome:string}}`. `dataHoraCivil` representa os campos civis da reserva (contrato legado wall-clock, não instante local inferido). Não retornar telefone/cliente/ledger/grant. Verificar assinatura/finalidade/expiração, bookingId, tenant e publicActorId atual no banco; resposta no-store. Cookie público sozinho não basta. Códigos de erro seguem padrão autorizado, sem dados cruzados. Mutação pública existente continua usando seu protocolo atual; não migrar token/body globalmente nesta tarefa.

## FIN-PREVIEW — fechamento (FIN-B)

Novo `POST /api/atendimentos/previa`, autenticado; body CloseInput atual, sem expectedPreviewVersion. Somente gestora do tenant ou profissional da própria comanda. DTO:

```ts
interface ClosePreview {
 agendamentoId: string
 unit: 'BRL'
 valorServicos: number
 valorGorjeta: number
 valorTotal: number
 descontoAplicado: number
 distribuicao: { salao: number; profissionais: { profissionalId:string; valor:number }[] }
 previewVersion: string
}
```

O backend usa o mesmo domínio/regras e interpreta descontos/gorjeta/assistente como o fechamento real. Prévia não grava pagamento/ledger/recibo, não reserva saldo e não chama gateway. Beneficiários são do tenant autorizados; não expor contatos/saldos de terceiros. `previewVersion` é digest estável do snapshot de negócio e inputs normalizados usados no cálculo (serviço, preços, adicionais, réguas, vínculos/geraFinanceiro, responsáveis e valores), com ordenação determinística. Excluir operationId, expectedPreviewVersion e timestamps de mera leitura do digest. Não é credencial nem prova de reserva de preço.

Adicionar **opcionalmente** `expectedPreviewVersion:string` ao comando de fechamento existente. Ausência preserva cliente legado. Presença inválida é 400; snapshot diferente na primeira mutação é 409 `PREVIEW_SUPERADA`, sem escrita, e exige obter nova prévia/confirmar nova intenção. Comparação é dentro da transação com os dados autoritativos. Replay de recibo já confirmado é autorizado e devolve o recibo original **antes de recalcular/exigir uma prévia nova**; não transformar sucesso passado em conflito por alteração posterior. CloseResult atual preservado. Testar explicitamente essa ordem e os dois caminhos de compatibilidade.

## FIN-SERIES — leitura de período (FIN-A/D)

Adicionar a `GET /api/historico` campos `unit:'BRL'`, `series:Array<{date:'YYYY-MM-DD';total:number}>` e `period:{fromInclusive:string;toExclusive:string;basis:'appointment-civil'|'settlement-instant';timeZone:string|null}`. Datas da série são chaves civis, não labels; preservar itens/resumoDiario/total/quantidade existentes durante migração. Últimos sete dias incluindo hoje usam `[hoje-6,amanhã)` e sete linhas, inclusive zeros confirmados. `timeZone=null` só indica limitação do contrato legado antes de D-01; não apresentar como dia operacional final. Corte final é integrado após TMP-C. Filtro inválido é 400, indisponibilidade é erro; não produzir série vazia de sucesso por falha.

Integração FIN-D: as leituras de histórico resolvem hoje no `Salon.timeZone`, preservando os componentes civis de `Agendamento.dataHora`. `GET /api/resumo` acrescenta `period` para o dia (`basis:'settlement-instant'`, limites ISO UTC do dia local) e `mes.period` para o mês (`basis:'appointment-civil'`, limites `YYYY-MM-DD`), ambos com o fuso persistido. O mês filtra a data do atendimento, mesmo quando pago em outro mês; o dia filtra `Pagamento.dataPagamento`. Fuso ausente/inválido é erro, sem fallback. O fechamento legado mantém `data` como chave civil e corta `Ledger.createdAt` nos limites reais do dia local; `totalCentavos` continua sendo soma assinada do ledger legado, não conferência por forma (M5.BE-CAIXA).

## FIN-MOVEMENTS — seleção de estorno (FIN-E)

Novo `GET /api/financeiro/movimentos?cursor=&limit=&from=&to=` privado de gestora, com paginação estável por createdAt/id, limit inteiro 1..100 (default50), intervalo ISO validado e tenant obrigatório. DTO `{unit:'BRL',items:Array<{id:string;kind:string;amount:number;occurredAt:string;profissionalId:string|null;agendamentoId:string|null;estornoDeId:string|null;reversed:boolean;canReverse:boolean;description:string}>,nextCursor:string|null}`. `amount` tem o sinal do ledger em reais, `occurredAt` é instante UTC ISO. Cursor opaco codifica ordem e é validado; não traz credenciais nem permite mudar tenant.

`canReverse` é indicação da possibilidade conforme a regra existente: negar a linha que já é estorno/já foi estornada e limitações de saldo conhecidas. Não autoriza estorno nem promete que saldo não mudou depois da leitura. `estornar` revalida tudo na mesma transação, compensa uma linha e nunca apresenta isso como desfazer atendimento inteiro. Nenhuma mudança de semântica ou exclusão de movimento. Não expor contato/segredo. Campos de forma de saída/conferência novos só após D-02; registro antigo continua não classificado onde dado não existe.

## Protocolo comum de erros e integração

Preservar `{erro,code}` de erros; HTTP 401/403/409/429/5xx são diferenciados no cliente. Payload inválido em resposta 2xx não comprova comando confirmado e requer recuperação pela mesma key. Não logar body/grant/secret. Um único API-I integra rotas/authz/API.md depois de receber exports/DTOs dos owners dos módulos; workers de feature não inventam rota enquanto esse contrato estiver ausente. Toda integração traz testes de contrato, autorização e SQL/E2E quando exigido.

## CLOSING-CONTEXT — recuperação privada de fechamento

Contrato atual conferido em 2026-11-06: `GET /api/atendimentos/[id]/fechamento`, sessão autenticada de gestora, recepcionista ou profissional; `Cache-Control: private, no-store`. Retorna `{id,client,service,serviceId,price,additions:string[],itens:Array<{id,nome,tipo:'servico'|'adicional',valor}>,status}`. Nomes são consultados no servidor, nunca persistidos no comando do navegador. `price` e `itens[].valor` são referências atuais do serviço/adicionais em reais BRL; não são recibo, valor historicamente cobrado ou FIN-PREVIEW. A recepção recebe esses valores operacionais conforme BR-AUT-007 esclarecida, sem divisão ou gestão financeira. Consulta também atendimentos de outros dias/finalizados; limita tenant de atendimento e relações, e profissional só lê o próprio atendimento. Usuário removido/vínculo inativo:403; ausente/fora do escopo:404. Nenhuma mutação ou acesso público.

Esta tradução HTTP foi entregue junto do fechamento. O contrato de prévia é separado (FIN-PREVIEW e M4 abaixo); recuperar contexto não confirma persistência de pagamento. A validação adicional e os consumidores pendentes estão em [COR-02](corrections/COR-02-DINHEIRO-E-RECUPERACAO.md) e [COR-06](corrections/COR-06-INTEGRACAO-FUNCIONAL.md).

---

## v3 — contratos das telas do lab, integrações e canal ao vivo (2026-10-29, propostos)

Base: branch `docs/ux-v3-specs`. Mesmas regras acima: erros `{erro,code}`, reais BRL no HTTP, centavos no JSON durável, nada de escopo vindo do corpo/query, `Cache-Control: private, no-store` em leituras privadas. Regras em [Business-Rules](../../product/Business-Rules.md) 1.4–1.6 e ADRs DEC-026..030. **Projeção por papel (`DEC-027`):** toda resposta com dinheiro é cortada no servidor; a coluna "Papéis" indica quem chama, e o DTO de cada papel é um subconjunto declarado na spec de backend.

Legenda: `G` gestora, `R` profissional, `C` recepcionista, `P` público, `PL` público com link/verificação, `I` integração (n8n/Resend, HMAC ou chave por salão).

### Agenda e balcão (BE-AGE-V3)

| Rota | Método | Papéis | Contrato |
| --- | --- | --- | --- |
| `/api/agenda` | `POST` | `G` `C` `R`* | *R só na própria agenda (`BR-AGE-012`); body atual + `clienteNovo?:{nome,telefone}`; `origem` definida no servidor |
| `/api/agenda/[id]/chegada` | `POST` | `G` `C` `R`* | Registra `chegadaEm`; idempotente; evento `atendimento.chegada` |
| `/api/agenda/[id]/iniciar` | `POST` | `G` `C` `R`* | `agendado` → `em_atendimento`; evento `atendimento.iniciado` |
| `/api/agenda/no-show` | `PUT` | `G` `C` `R`* | *R: próprio e não fechado; `DELETE` com `{id}` desfaz (só `G`) |
| `/api/agenda/reagendar` | `PUT` | `G` `C` | + `profissionalId?` (troca, exige habilitação) |
| `/api/agenda/semana` | `GET` | `G` `C` | `?inicio=YYYY-MM-DD` → ocupação por dia e profissional (sem valores) |
| `/api/agenda/hoje` | `GET` | `G` `C` `R` | Rotina do dia: na espera (com minutos), próximas chegadas, lacunas livres, amanhã; R só a própria |
| `/api/profissional/clientes` | `GET` | `R` | `?q=` → `{id,nome,telefone,visitas}[]` (máx. 10) |

**Contratos de resposta do balcão (M2) listados a seguir:** esses DTOs de rotina/ocupação não incluem dinheiro. Isso não proíbe os preços e totais de cobrança autorizados em outras rotas pela decisão de 2026-11-06 (M4). `CivilDate` usa `YYYY-MM-DD`; `CivilDateTime` representa hora civil sem offset; `ISO` é instante ISO 8601.

- `GET /api/agenda/hoje?data=YYYY-MM-DD`: data padrão é hoje no fuso do salão; profissional recebe somente seus itens. Resposta `{data: CivilDate, timeZone: string|null, agora: ISO, resumo: {total, concluidos, cancelados, naoCompareceu}, naEspera: Array<{agendamentoId, cliente:{id,nome}, profissional:{id,nome}, servico:{id,nome}, horario: CivilDateTime, chegadaEm: ISO, esperaMin: number}>, emAtendimento: Array<{agendamentoId, cliente:{id,nome}, profissional:{id,nome}, servico:{id,nome}, iniciadoEm: ISO, previstoFim: CivilDateTime}>, proximas: Array<{agendamentoId, cliente:{id,nome,faltasRecentes:number}, profissional:{id,nome}, servico:{id,nome}, horario: CivilDateTime, duracaoMin, status}>, lacunas: Array<{profissional:{id,nome}, inicio: CivilDateTime, fim: CivilDateTime, minutos}>, amanha: {total, primeiro: CivilDateTime|null, porProfissional: Array<{profissional:{id,nome},total}>}}`. Espera ordenada por chegada; próximas sem chegada a partir de agora, até 8; lacunas livres de pelo menos 30 minutos no restante do expediente (`HorarioFuncionamento` ou legado). Faltas recentes são não comparecimentos da cliente nos últimos 180 dias.
- `GET /api/agenda/semana?inicio=YYYY-MM-DD` (G e C): `{inicio, fim, timeZone, dias: Array<{data, fechado:boolean, atendimentos, ocupacaoPct, porProfissional: Array<{profissionalId,nome,atendimentos,ocupacaoPct}>}>}`; fim exclusivo após 7 dias. Ocupação é minutos ocupados divididos pelos minutos de expediente, inteiro entre 0 e 100.
- `POST /api/agenda/[id]/chegada` e `/iniciar`: `{id,status,chegadaEm,iniciadoEm}`.
- `GET /api/profissional/clientes?q=` (R): `Array<{id,nome,telefone,visitas}>`, até 10; mínimo de 2 caracteres.

### Reserva pública e "minha reserva" (BE-PUB-V3)

| Rota | Método | Papéis | Contrato |
| --- | --- | --- | --- |
| `/api/vitrine/[slug]` | `GET` | `P` | Salão (nome, endereço, WhatsApp, horário de hoje, comodidades), serviços ativos, adicionais e próximo horário por serviço e profissional; dados em cache no servidor por 60 s, resposta privada sem cache e com cookie de visitante |
| `/api/agenda/disponibilidade` | `GET` | `P` | + `?mes=YYYY-MM` → `{dias:Array<{data,nivel:'livre'|'pouco'|'lotado'|'fechado'}>}`; janela/antecedência/fuso aplicados no servidor |
| `/api/agendar/[slug]` | `POST` | `P` | + `origem?` (como conheceu), `listaEspera?:{data,periodo}` |
| `/api/agendar/[slug]/verificacao` | `POST` | `P` | `{telefone}` → envia código (rate limit); `PUT {telefone,codigo}` → grant de leitura do próprio cadastro (`BR-CLI-008`) |
| `/api/agendar/[slug]/perfil` | `PUT` | `PL` | Aniversário, e-mail, cuidados com `consentimento:true` obrigatório para cuidados |
| `/api/agenda/[id]/resumo-publico` | `POST` | `PL` | Contrato BKG-SUMMARY + `podeAlterarAte`, `endereco`, `comoChegar` |
| `/api/agenda/[id]/ofertas-cancelamento` | `POST` | `PL` | Até 3 horários `{dataHoraCivil,profissional}` com a mesma profissional (`BR-AGE-017`) |
| `/api/agenda/[id]/cancelar-link` | `POST` | `PL` | `{motivo?}`; < 24 h → `409 FORA_DO_PRAZO_LINK` |
| `/api/marcar-de-novo/[token]` | `GET` | `PL` | Resolve link pessoal → `{servicoId,adicionais,profissionalId,cliente:{nome}}` (`BR-CLI-010`) |

### Clientes e mensagens (BE-CLI-V3, BE-MSG-V3)

| Rota | Método | Papéis | Contrato |
| --- | --- | --- | --- |
| `/api/clientes` | `GET` | `G` `C` | + `ritmo` (em dia, perto, passou), `faltasRecentes`, `ultimaVisita`; `totalGasto` só `G` |
| `/api/clientes/[id]` | `GET` `PUT` | `G` `C` | Ficha: perfil, cuidados (com consentimento), anotações técnicas, histórico; `PUT` sem campos financeiros |
| `/api/clientes/[id]/cuidados` | `POST` `DELETE` | `G` `C` `R`* | Exige `consentimento:{origem:'balcao'|'link'}`; `DELETE` = exclusão a pedido |
| `/api/atendimentos/fechar` | `POST` | `G` `C` `R` | + `anotacaoTecnica?:string` (`BR-CLI-009`); resposta projetada por papel |
| `/api/crm/fila` | `GET` | `G` `C` | Fila do dia por motivo (confirmar, lembrar, reativar, aniversário, avaliar) com `whatsappUrl` |
| `/api/crm/mensagens/[id]/aberta` | `POST` | `G` `C` | Registra `ABERTA_WHATSAPP` (idempotente) |
| `/api/crm/modelos` | `GET` `PUT` | `G` | Modelos por tipo com variáveis permitidas e prévia renderizada |
| `/api/crm/campanhas` | `GET` `POST` | `G` | Contrato atual + `publico` (todas, sumidas, por serviço, aniversariantes do mês) e contagem elegível antes de enviar |
| `/api/crm/historico` | `GET` | `G` | Envios com canal, status e motivo; cursor |
| `/api/notificacoes` | `GET` `POST` | `G` `C` `R` | Lista do usuário; `POST {ids}` marca lidas |

### Financeiro (BE-FIN-V3) — só `G`, exceto onde dito

| Rota | Método | Contrato |
| --- | --- | --- |
| `/api/financeiro/visao-geral` | `GET` | `?periodo=mes|semana|ano&ref=` → indicadores (faturamento, ticket, atendimentos, ocupação, resultado), série acumulada diária + previsão + meta, top serviços, profissionais, clientes novas/retorno, ocupação por hora (heatmap), despesas por tipo; `period` com `basis:'appointment-civil'` e `timeZone` |
| `/api/financeiro/dia` | `GET` | Entradas por forma, despesas da gaveta, repasses do dia, comandas abertas, esperado por forma |
| `/api/financeiro/fechamento-caixa` | `POST` | `{formas:Array<{forma,informado}>,motivo?}`; diferença ≠ 0 sem motivo → `400 MOTIVO_OBRIGATORIO`; dia já fechado → `409` |
| `/api/financeiro/despesas` | `GET` `POST` | Lançar/listar por mês; `origem`, `tipo`, `competencia` |
| `/api/financeiro/despesas/recorrentes` | `GET` `POST` `PUT` | Cadastro de recorrentes; `valor:null` = só lembrar |
| `/api/financeiro/mes` | `GET` | Resultado por competência (`BR-FIN-013`); `?formato=csv` exporta planilha |
| `/api/saldos/pagar` | `POST` | + `valor` parcial (≤ saldo) |
| `/api/profissionais/[id]/regra-repasse` | `PUT` | `{frequencia,diaSemana?,hora?}` |
| `/api/profissional/ganhos` | `GET` | `R`: só a própria parte, por dia/semana/mês, com recibos |

### Cadastros e configurações (BE-CAD-V3, BE-CFG-V3) — só `G`

| Rota | Método | Contrato |
| --- | --- | --- |
| `/api/servicos/[id]/fotos` | `POST` `DELETE` `PUT` | `multipart` com 1 imagem + `autorizacao:true`; máx. 3; `PUT` reordena |
| `/api/profissionais/[id]/servicos` | `PUT` | Habilitações (para "Com quem" e troca na remarcação) |
| `/api/recepcionistas/convite` | `POST` | Convite `role:'recepcionista'` (`DEC-027`) |
| `/api/configuracoes` | `GET` `PUT` | Seções: salão, horários (por dia + feriados), escala, agenda online (janela, antecedência, cancelamento, lista de espera), mensagens, dinheiro (troco, repasse), acessos; `PUT` grava histórico |
| `/api/configuracoes/historico` | `GET` | Alterações com autora, seção, antes/depois |
| `/api/onboarding/status` | `GET` | + pendências v3 (`PHOTOS`, `WHATSAPP`, `TIME_ZONE`, `SCHEDULE`) |
| `/api/integracoes` | `GET` | Estado de WhatsApp, e-mail e n8n por salão (sem segredos) |
| `/api/integracoes/whatsapp/conectar` | `POST` | Inicia/conclui *Embedded Signup* via adaptador do provedor (D-05) |

### Integração n8n e Resend (BE-INT-V3) — `I`

Assinatura das entradas WhatsApp: `x-fechou-signature: sha256=<HMAC-SHA256(timestamp + "." + corpo)>`, `x-fechou-timestamp` em segundos Unix (janela de 5 min); `idempotencyKey` e `salonId` ficam no corpo assinado. O segredo é resolvido no servidor por referência `FECHOU_WEBHOOK_SECRET_*`. Ferramentas do robô: `Authorization: Bearer <chave do salão>` (hash no banco, escopo `bot`).

O robô envia `salonId` e `telefoneConversa` no JSON assinado. Em `GET`, que pode não transportar corpo HTTP, o mesmo JSON vai em `x-fechou-payload` e é assinado como corpo. Para consultar horários, o JSON também contém os filtros e eles devem coincidir com a URL; nas operações de reserva, contém `agendamentoId` igual ao da URL. Pausa/retomada assinam `acao` e usam `idempotencyKey`; pausa por pedido de pessoa, reclamação ou assunto fora do escopo dura 12 horas, pode ser retomada e notifica a gestora. Nenhum conteúdo de saúde é aceito nessas ferramentas.

```ts
// Saída Fechou -> n8n (evolução do HttpWebhookMessagingGateway)
interface MensagemParaEntrega {
  mensagemId: string; salonId: string; canal: 'WHATSAPP_API'
  categoria: 'utility' | 'marketing' | 'service'
  destino: { telefoneE164: string }
  modelo: { nome: string; idioma: 'pt_BR'; variaveis: string[] } | null // fora da janela de 24 h
  texto: string // renderizado no Fechou; usado dentro da janela
  tipo: 'CONFIRMACAO' | 'LEMBRETE' | 'ALTERACAO' | 'POS_ATENDIMENTO' | 'REATIVACAO' | 'PROMOCAO' | 'DIRETA' | 'ANIVERSARIO' | 'LISTA_ESPERA'
}
// Retorno n8n/Resend -> Fechou
// POST /api/integracoes/whatsapp/status  |  POST /api/integracoes/email/status
interface StatusEntrega { mensagemId: string; status: 'ENVIADO' | 'ENTREGUE' | 'LIDO' | 'FALHOU'; provedorMensagemId?: string; ocorridoEm: string; erro?: { codigo: string; detalhe?: string } }
```

| Rota | Método | Contrato |
| --- | --- | --- |
| `/api/integracoes/whatsapp/status` | `POST` | `StatusEntrega`; replay sem efeito; status não regride (`LIDO` não volta a `ENVIADO`) |
| `/api/integracoes/whatsapp/eco` | `POST` | Eco de mensagem da gestora pelo app (`smb_message_echoes`) → pausa o robô na conversa |
| `/api/integracoes/whatsapp/entrada` | `POST` | Entrada autenticada da cliente atualiza o instante da conversa para a janela de 24 h |
| `/api/integracoes/whatsapp/modelos` | `GET`, `PUT` | Cadastro por salão de modelo Meta (nome, idioma, variáveis e aprovação declarada) |
| `/api/integracoes/email/status` | `POST` | Webhook do Resend (assinatura do Resend) → `ENTREGUE` / `FALHOU` |
| `/api/integracoes/bot/servicos` | `GET` | Serviços ativos com preço e duração |
| `/api/integracoes/bot/horarios` | `GET` | `?servicoId&profissionalId?&data` → mesmos slots da reserva pública |
| `/api/integracoes/bot/agendamentos` | `POST` | Marca pela cliente do telefone da conversa (`origem:'robo'`); mesmas regras e `Serializable` |
| `/api/integracoes/bot/agendamentos/[id]` | `GET` `PUT` `DELETE` | Minha reserva / remarcar / cancelar, só da cliente do telefone; limites do link |
| `/api/integracoes/bot/conversas/[telefone]/pausa` | `POST` `DELETE` | Pausar (pediu pessoa) / retomar |

### Canal ao vivo (BE-LIVE) — `G` `C` `R`

`GET /api/eventos` — `text/event-stream`; cabeçalhos `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`; `Last-Event-ID` opcional; batimento `: ping` a cada 25 s.

```ts
interface EventoAoVivo { id: string; tipo: 'agendamento.confirmado' | 'agendamento.criado' | 'agendamento.alterado' | 'agendamento.nao-compareceu' | 'atendimento.chegada' | 'atendimento.iniciado' | 'atendimento.concluido' | 'caixa.fechado' | 'despesa.lancada' | 'repasse.registrado' | 'mensagem.status' | 'lista-espera.vaga' | 'notificacao.nova'; recurso: string; recursoId: string; ocorridoEm: string }
```

Filtro por papel: `C` não recebe `caixa.*`, `despesa.*`, `repasse.*`; `R` só eventos dos próprios atendimentos e notificações dela.

## v3 — DTOs fechados de M3 a M7 (orquestrador, 2026-10-29)

Fechados para que backend e telas andem em paralelo (4 trilhos). Mesmas regras: dinheiro em **reais BRL** (`number`, duas casas) no HTTP e centavos no banco; datas do salão como `CivilDate` (`YYYY-MM-DD`) e `CivilDateTime` (`YYYY-MM-DDTHH:mm`), instantes em ISO UTC; erros `{erro,code}`; leituras privadas `no-store`. Campo omitido por papel **não aparece** na resposta (`DEC-027`). Tipos auxiliares: `Ref = { id: string; nome: string }`.

### M3 — vitrine, reserva pública, minha reserva, lista de espera

```ts
// GET /api/vitrine/[slug] (P; cache dos dados no servidor por 60 s; resposta private, no-store com cookie de visitante)
interface Vitrine {
  salao: { nome: string; slug: string; endereco: string | null; comoChegar: string | null; comodidades: string[]; abertoHoje: { abre: string; fecha: string } | null; timeZone: string | null }
  hojeAindaTem: CivilDateTime[] // até 4 horários livres de hoje
  categorias: Array<{ id: 'unhas' | 'cabelo' | 'cilios' | 'sobrancelha' | 'outro'; nome: string }>
  servicos: Array<{ id: string; nome: string; categoria: string; preco: number; duracaoMin: number; descricao: string | null; fotos: string[] /* URLs públicas, 1..3 */; maisPedido: boolean; proximoHorario: CivilDateTime | null; adicionais: Array<{ id: string; nome: string; preco: number; duracaoMin: number }>; profissionais: Ref[] }>
}
// GET /api/agenda/disponibilidade?slug&servicoId&adicionais=a,b&profissionalId?&mes=YYYY-MM
interface DisponibilidadeMes { mes: string; timeZone: string | null; dias: Array<{ data: CivilDate; nivel: 'livre' | 'pouco' | 'lotado' | 'fechado'; listaEspera: boolean }> }
// GET ...&data=YYYY-MM-DD  -> horários do dia
interface DisponibilidadeDia { data: CivilDate; horarios: Array<{ inicio: CivilDateTime; profissionalId: string }> ; proximoLivre: CivilDateTime | null }
// POST /api/agendar/[slug]  body atual + { origem?: 'instagram'|'indicacao'|'google'|'passou_na_frente'|'outro'; listaEspera?: { data: CivilDate; periodo: 'qualquer'|'manha'|'tarde' } }
// resposta: recibo atual + { reserva?: { id: string; dataHoraCivil: CivilDateTime; comoChegar: string | null; linkMinhaReserva: string }; listaEspera?: { id: string; posicao: number } }
// POST /api/agendar/[slug]/verificacao {telefone} -> 202 {enviado: true, expiraEm: ISO}   |  PUT {telefone, codigo} -> {grant: string, cliente: { nome: string }}  (401 código errado, 429 tentativas)
// PUT  /api/agendar/[slug]/perfil  Authorization: Bearer <grant>
interface PerfilPublicoInput { aniversario?: { dia: number; mes: number } | null; email?: string | null; cuidados?: Array<{ tipo: 'alergia'|'gestacao'|'quimica'|'sensibilidade'|'livre'; texto: string }>; consentimentoCuidados?: true }
// cuidados sem consentimentoCuidados:true -> 400 CONSENTIMENTO_OBRIGATORIO
// POST /api/agenda/[id]/resumo-publico  -> BKG-SUMMARY + { podeAlterarAte: ISO; endereco: string | null; comoChegar: string | null; valorEstimado: number; salao: { whatsapp: string | null }; adicionais: Ref[]; clientePrimeiroNome: string | null } // primeiro nome: decisão de Thyago em 2026-11-03
// Reserva devolve `grantPerfil` somente para cliente criada na operação; `reserva.linkMinhaReserva` pode ser /r/{codigo}.
// GET /r/{codigo} valida código, validade e titular atual; redireciona para a reserva sem cache compartilhado.
// POST /api/agenda/[id]/ofertas-cancelamento -> { ofertas: Array<{ inicio: CivilDateTime; profissional: Ref }> } (0..3)
// POST /api/agenda/[id]/cancelar-link {motivo?: string} -> { status: 'cancelado' }  | 409 FORA_DO_PRAZO_LINK {contatoSalao: string}
// GET  /api/marcar-de-novo/[token] -> { salaoSlug: string; servicoId: string; adicionais: string[]; profissionalId: string | null; cliente: { nome: string }; grant: string }  | 410 LINK_EXPIRADO
// Lista de espera (interno, G e C): GET /api/agenda/lista-espera?data -> Array<{ id; cliente: Ref; servico: Ref; profissional: Ref | null; periodo; posicao; status: 'aguardando'|'avisada'|'garantiu'|'expirou'|'saiu'; avisadaEm: ISO | null; expiraEm: ISO | null }>
// Fotos (G): POST /api/servicos/[id]/fotos multipart {arquivo, autorizacao:'true'} -> { id; url; ordem }  | 409 LIMITE_FOTOS ; DELETE /api/servicos/[id]/fotos/[fotoId] ; PUT /api/servicos/[id]/fotos {ordem: string[]}
// Habilitações (G): PUT /api/profissionais/[id]/servicos {servicoIds: string[]} -> { servicoIds: string[] }
// Escala (G): GET/PUT /api/profissionais/[id]/escala { dias: Array<{ diaSemana: 0..6; abreMin: number | null; fechaMin: number | null }> } (vazio = segue o salão)
```

### M4 — fechamento por papel, ganhos, notificações

**Esclarecimento de Thyago em 2026-11-06 / BR-AUT-007:** C (recepção) vê os valores necessários à cobrança das comandas do dia, sem gestão financeira. O DTO C abaixo permite total, desconto e gorjeta; contexto de comanda permite preço e valor dos itens, e agenda permite o preço do atendimento para a cobrança. Isso não permite distribuição, comissão, lucro, saldo, repasse, caixa, despesas, total gasto da cliente ou relatório financeiro. As permissões da profissional para seus próprios ganhos continuam vigentes. [Decisão](DECISIONS.md#atualização-de-2026-11-06--cobrança-pela-recepção).

```ts
// POST /api/atendimentos/previa e /fechar: contrato FIN-PREVIEW + { anotacaoTecnica?: string } no comando.
// Projeção da resposta:
//  G: ClosePreview/CloseResult completos.
//  R: { agendamentoId; unit:'BRL'; valorTotal; descontoAplicado; valorGorjeta; minhaParte: number; previewVersion }  (sem distribuicao)
//  C: { agendamentoId; unit:'BRL'; valorTotal; descontoAplicado; valorGorjeta; previewVersion }
// GET /api/clientes/[id]/anotacoes (G C R*) -> Array<{ id; texto; autor: Ref; criadoEm: ISO; agendamentoId }>  (R* só se atende a cliente)
// GET /api/profissional/ganhos?periodo=dia|semana|mes&ref=YYYY-MM-DD (R)
interface Ganhos { periodo: { de: CivilDate; ate: CivilDate }; total: number; comissoes: number; gorjetas: number; atendimentos: number; serie: Array<{ data: CivilDate; total: number }>; recibos: Array<{ agendamentoId; data: CivilDateTime; cliente: Ref; servico: Ref; minhaParte: number; gorjeta: number }>; saldoAPagar: number; proximoRepasse: { quando: CivilDateTime; regra: string } | null }
// GET /api/notificacoes?cursor (G C R) -> { itens: Array<{ id; tipo: 'reserva.nova'|'reserva.cancelada'|'reserva.remarcada'|'mensagem.falhou'|'caixa.diferenca'|'lista-espera.vaga'|'repasse.vence'; titulo: string; texto: string; recurso: { tipo: string; id: string } | null; criadaEm: ISO; lidaEm: ISO | null }>; naoLidas: number; nextCursor: string | null }
// POST /api/notificacoes { ids: string[] } -> { naoLidas: number }
```

### M5 — dinheiro (só G)

```ts
type Forma = 'dinheiro' | 'pix' | 'debito' | 'credito_vista' | 'credito_parcelado'
// GET /api/financeiro/dia?data
interface FinanceiroDia { data: CivilDate; fechado: boolean; entradas: Array<{ forma: Forma; valor: number; quantidade: number }>; despesasGaveta: number; repasses: number; comandasAbertas: Array<{ agendamentoId; cliente: Ref; profissional: Ref; valorPrevisto: number }>; trocoInicial: number; esperado: Array<{ forma: Forma; valor: number }>; fechamento: { fechadoEm: ISO; fechadoPor: Ref; formas: Array<{ forma: Forma; esperado: number; informado: number; diferenca: number; motivo: string | null }> } | null; tardios: Array<{ pagamentoId; valor: number; forma: Forma; ocorridoEm: ISO }> }
// POST /api/financeiro/fechamento-caixa { data: CivilDate; formas: Array<{ forma: Forma; informado: number }>; motivo?: string } -> FinanceiroDia
//   400 MOTIVO_OBRIGATORIO | 409 CAIXA_JA_FECHADO
// POST /api/financeiro/despesas { descricao; valor; origem: 'gaveta'|'pix'|'cartao'; tipo: 'fixa'|'variavel'; competencia: 'YYYY-MM'; pagaEm: CivilDate } -> Despesa
interface Despesa { id; descricao; valor: number; origem; tipo; competencia: string; pagaEm: CivilDate; recorrenteId: string | null; criadaEm: ISO }
// GET /api/financeiro/despesas?mes=YYYY-MM -> { itens: Despesa[]; total: number; porTipo: { fixa: number; variavel: number }; lembretes: Array<{ recorrenteId; descricao; dia: number }> }
// GET/POST/PUT /api/financeiro/despesas/recorrentes  { id?; descricao; valor: number | null /* null = só lembrar */; diaDoMes: 1..31; origem; ativa: boolean }
// GET /api/financeiro/mes?mes=YYYY-MM[&formato=csv]
// Repasses: `chavePix`, `ultimoRepasse`, `origemSaldo` (créditos abatidos por ordem de atendimento) e, para sublocadas, `aluguel: { valor; pagoNoMes }`.
// POST /api/financeiro/aluguel/[profissionalId] { mes: 'YYYY-MM'; valor; forma: Forma } registra recebimento com Idempotency-Key.
// POST /api/financeiro/aluguel/[recebimentoId]/estornar registra lançamento inverso com Idempotency-Key. Somente gestora.
// Despesas e recorrências aceitam `categoria`, configurável na seção dinheiro; omitir usa "Outros". Despesas antigas são classificadas na leitura como "Outras (antigas)" e variável.
// GET /api/financeiro/movimentos aceita `profissionalId` além dos filtros FIN-MOVEMENTS.
interface FinanceiroMes { mes: string; basis: 'appointment-civil'; faturamento: number; comissoes: number; gorjetas: number; aluguelSublocadas: number; despesas: { fixa: number; variavel: number }; resultado: number; repassesPagos: number; saldoPendente: number; porProfissional?: Array<{ profissional: Ref; atendimentos: number; faturou: number; ticketMedio: number; parteDela: number; faturouCentavos: number; ticketMedioCentavos: number; parteDelaCentavos: number }>; porDia: Array<{ data: CivilDate; faturamento: number }> }
// GET /api/financeiro/parcerias?periodo=dia|semana|mes&ref=YYYY-MM-DD (G) -> { periodo: { de: CivilDate; ate: CivilDate; basis: 'appointment-civil' }; faturamento: number; salao: number; comissionadas: number; sublocadas: number }. Valores em reais, sem gorjetas; sublocadas correspondem ao faturamento integral das suas comandas; estornos são atribuídos ao atendimento.
// GET /api/financeiro/visao-geral?periodo=semana|mes|ano&ref=YYYY-MM-DD
interface VisaoGeral { periodo: { de: CivilDate; ate: CivilDate; basis: 'appointment-civil'; timeZone: string | null }; indicadores: { faturamento: number; ticketMedio: number; atendimentos: number; ocupacaoPct: number; resultado: number; variacaoPct: { faturamento: number | null; ticketMedio: number | null; atendimentos: number | null; ocupacaoPct: number | null } }; acumulado: Array<{ data: CivilDate; realizado: number | null; previsto: number | null }>; meta: number | null; servicos: Array<{ servico: Ref; faturamento: number; atendimentos: number }>; profissionais: Array<{ profissional: Ref; faturamento: number; atendimentos: number; ocupacaoPct: number }>; clientes: { novas: number; retorno: number; sumidas: number }; ocupacaoPorHora: Array<{ diaSemana: 0..6; hora: number; pct: number }>; despesasPorTipo: { fixa: number; variavel: number } }
// POST /api/saldos/pagar { profissionalId; valor } (valor <= saldo; parcial permitido) -> { profissional; valorRepasse; saldoRestante }
// PUT  /api/profissionais/[id]/regra-repasse { frequencia: 'diaria'|'semanal'|'quinzenal'|'mensal'; diaSemana?: 0..6; hora?: 'HH:mm' } -> mesmo objeto
// GET  /api/saldos -> SaldosResult + por profissional { regraRepasse: {...} | null; proximoVencimento: CivilDateTime | null }
```

// GET /api/agenda-grid?data=YYYY-MM-DD: cada agendamento inclui `clienteId` e `clienteTelefone` somente para gestora e recepcionista; profissional não recebe essas chaves.

### M6 — clientes, mensagens, e-mail

```ts
// GET /api/clientes/origens (G) -> { mes: 'YYYY-MM'; base: 'primeira_reserva_registrada'; origens: Array<{ origem: string; quantidade: number }>; total: number }. A primeira reserva é aproximação; clientes sem reserva não têm data de criação disponível.
// GET /api/clientes/reativacao (G) -> { clientes: sugestões elegíveis ordenadas por atraso relativo; bloqueados: clientes não elegíveis com motivo }; usa a regra existente de reativação.
// GET /api/clientes?q&ritmo=em_dia|perto|passou&cursor (G C)
interface ClienteLinha { id; nome; telefone; ultimaVisita: CivilDate | null; visitas: number; ritmo: 'em_dia' | 'perto' | 'passou' | 'novo'; cicloDias: number; faltasRecentes: number; aniversario: { dia: number; mes: number } | null; totalGasto?: number /* só G */ }
// -> { itens: ClienteLinha[]; nextCursor: string | null }
// GET /api/clientes/[id] (G C; R só cliente que atendeu, sem totalGasto)
interface FichaCliente extends ClienteLinha { email: string | null; origem: string | null; optOutComunicacao: boolean; cuidados: Array<{ id; tipo; texto; consentimentoEm: ISO; consentimentoOrigem: 'link' | 'balcao' }>; anotacoes: Array<{ id; texto; autor: Ref; criadoEm: ISO }>; historico: Array<{ agendamentoId; data: CivilDateTime; servico: Ref; profissional: Ref; status: string; valor?: number /* só G */ }>; proximo: { agendamentoId; data: CivilDateTime; servico: Ref; profissional: Ref } | null }
// PUT /api/clientes/[id] { nome?; telefone?; email?; aniversario?; optOutComunicacao? }
// POST /api/clientes/[id]/cuidados { tipo; texto; consentimento: { origem: 'balcao' | 'link' } }  | DELETE /api/clientes/[id]/cuidados (todos, a pedido)
// GET /api/crm/fila?data (G C)
interface FilaMensagens { itens: Array<{ id: string; motivo: 'confirmar' | 'lembrar' | 'reativar' | 'aniversario' | 'avaliar' | 'lista_espera'; cliente: Ref & { telefone: string }; texto: string; whatsappUrl: string; status: 'PENDENTE' | 'ABERTA_WHATSAPP' | 'ENVIADO' | 'BLOQUEADO_REGRA'; motivoBloqueio: string | null }>; porMotivo: Record<string, number> }
// POST /api/crm/mensagens/[id]/aberta -> { status: 'ABERTA_WHATSAPP' }
// GET/PUT /api/crm/modelos  Array<{ tipo; canal: 'WHATSAPP' | 'EMAIL'; ativo: boolean; texto: string; variaveis: string[]; previa: string }>
// POST /api/crm/campanhas/previa { publico: 'todas'|'sumidas'|'servico'|'aniversariantes_mes'; servicoId?; texto } -> { elegiveis: number; bloqueadas: { cooldown: number; optOut: number; futuro: number; semTelefone: number }; amostra: string }
// POST /api/crm/campanhas { publico; servicoId?; texto; canal: 'WHATSAPP_LINK' | 'EMAIL' } -> { campanhaId; enfileiradas: number }
// GET /api/crm/historico?cursor&clienteId? (G) -> { itens: Array<{ id; tipo; canal; cliente: Ref; status; motivoStatus: string | null; enviadoEm: ISO | null; criadoEm: ISO }>; nextCursor }
```

### M7 — integrações (G para telas; I para n8n)

```ts
// GET /api/integracoes
interface Integracoes { whatsapp: { status: 'desconectada' | 'conectando' | 'ativa' | 'erro'; numero: string | null; conectadoEm: ISO | null; erro: string | null; usoMes: { franquia: number | null; usadas: number; porCategoria: Record<'utility' | 'marketing' | 'service', number> } }; email: { status: 'ativo' | 'inativo' | 'erro'; remetente: string | null }; modoUmClique: boolean }
// POST /api/integracoes/whatsapp/conectar { etapa: 'iniciar' } -> { urlCadastro: string }  |  { etapa: 'concluir'; codigo: string } -> Integracoes['whatsapp']
// Rotas I: ver "Integração n8n e Resend (BE-INT-V3)" acima; ferramentas do robô devolvem os mesmos DTOs públicos (Vitrine.servicos, DisponibilidadeDia, recibo de reserva) sem dados de outras clientes.
```

### Ampliação de `GET /api/agenda/hoje` para fidelidade ao lab (orquestrador, 2026-10-29)

Acrescentar à resposta (sem remover nada):
- `ocupacaoPct: number` — minutos ocupados / minutos de expediente do dia (0..100).
- `dinheiro?: { recebido: number; previsto: number }` — **só `G`**: recebido = pagamentos de hoje (data do pagamento); previsto = soma dos preços dos atendimentos de hoje ainda não fechados (lido via fachada do `financeiro`/`catalogo`, sem regra nova).
- `equipe: Array<{ profissional: Ref; status: 'livre' | 'atendendo' | 'folga'; proximoHorario: CivilDateTime | null; atendimentosHoje: number }>` — todas as profissionais ativas do salão (R recebe só a si mesma).
- Em `naEspera[]`, `emAtendimento[]` e `proximas[]`: `cliente` passa a `{ id, nome, telefone, faltasRecentes, primeiraVisita: boolean, temCuidado: boolean }` (`temCuidado` = existe `ClienteCuidado` ativo; só indicador, sem texto).
- Em `proximas[]`: `confirmacao: 'pendente' | 'confirmada' | null` — `null` até o M6 (confirmação por mensagem); não inventar.

### FID-02 — dados para Início, Salão, Escala e convite iguais ao lab (orquestrador, 2026-10-30)

Thyago decidiu (2026-10-30) que os desvios do FID-01 voltam a ser iguais ao lab. Isso exige os acréscimos abaixo (sem remover campos existentes). `G` = gestora, `Rc` = recepcionista, `R` = profissional.

1. **`GET /api/agenda/hoje`**
   - `dinheiro` (só `G`) ganha `previstoDia: number` = soma dos preços de todos os atendimentos de hoje que não foram cancelados nem marcados "não veio" (fechados + abertos). Lab: "Recebido hoje · de R$ {previstoDia} previstos". `previsto` continua igual.
   - `proximas[].confirmacao` passa a `'pendente' | 'confirmada'` (sem `null`), lido de `Agendamento.confirmadoEm`.
   - `resumoHoje: { semConfirmar: number; primeiraVisita: number; comCuidado: Array<{ clienteNome: string; texto: string }> }` — `comCuidado` só para `G` e `Rc` (BR de 2026-10-29: recepcionista vê cuidados); `R` não recebe o texto.
   - Em `naEspera[]`, `emAtendimento[]` e `proximas[]`, para `G`/`Rc`: `cliente.cuidado: string | null` (texto do `ClienteCuidado` ativo). `temCuidado` continua.
   - `amanha` ganha `ocupacaoPct: number`, `semConfirmar: number`, `primeiraVisita: number`.
2. **Confirmação** — `Agendamento.confirmadoEm DateTime?` + `confirmadoPor 'cliente' | 'salao'`.
   - `POST /api/agendamentos/[id]/confirmar` (`G`, `Rc`): marca "Confirmou" (gestora recebeu resposta no WhatsApp). Idempotente.
   - `POST /api/agenda/[id]/confirmar-link`: confirmação pela cliente com Bearer do agendamento (mesma regra de token da reserva pública). Idempotente, aceita `Idempotency-Key`, devolve `{ ok: true, confirmadoEm: string }`, sem cache. Rota aprovada pelo orquestrador em 2026-10-30.
   - Evento ao vivo no canal SSE para atualizar Início/agenda.
3. **Salão** — `Salon.whatsapp String?` (só dígitos, 10–13) e `Salon.instagram String?` (`@` + 1–30 de `[a-z0-9._]`). `GET/PUT /api/configuracoes` seção `salao` ganha `whatsapp` e `instagram`, com histórico. A tela Salão segue o lab (Nome, Endereço, WhatsApp, Instagram, Destaques); link vai para Agenda online; fuso e `comoChegar` saem da tela (Thyago, 2026-10-30): fuso só no primeiro acesso, e o "como chegar" da cliente usa o endereço com link de mapa. `comoChegar` fica no servidor sem uso de tela.
4. **Escala** — `PUT /api/profissionais/[id]/escala` já aceita `abreMin/fechaMin` por dia; a tela passa a editar hora própria (lab: "09–18", "folga", "não trabalha"). Sem mudança de backend além de validar faixa dentro do horário do salão (`400` fora).
5. **Folgas e férias por data** — modelo `AusenciaProfissional { id, salonId, profissionalId, tipo 'folga'|'ferias', inicio CivilDate, fim CivilDate, criadoPor, criadoEm }`.
   - `GET /api/configuracoes/ausencias?desde=` (`G`): `Array<{ id; profissional: Ref; tipo; inicio; fim; clientesAfetadas: number; avisadas: number }>`.
   - `POST /api/configuracoes/ausencias` (`G`) `{ profissionalId, tipo, inicio, fim }` → item acima + `afetados: Array<{ agendamentoId; clienteNome; telefone; dataHora }>`; `DELETE /api/configuracoes/ausencias/[id]`.
   - `POST /api/configuracoes/ausencias/[id]/avisos` `{ agendamentoId }` registra que a gestora avisou (WhatsApp de 1 clique, sem envio automático até M7); incrementa `avisadas`.
   - Disponibilidade v3 e reserva pública não oferecem horário da profissional no período; histórico de configurações registra criação/remoção.
6. **Convite expirado** — `POST /api/auth/aceitar-convite` com token expirado responde `410 { codigo: 'CONVITE_EXPIRADO', salao: { nome: string; whatsapp: string | null } }` para o botão "Pedir novo convite" abrir o WhatsApp do salão (lab `onb`). Token inválido continua `400` sem dados do salão.

### M3.BE-ESPERA-EXCL — oferta exclusiva (2026-10-30)

- Oferta reserva a profissional/intervalo por 30 minutos, com `reservadoAte` e `ofertaToken` opaco no link do aviso. `GET /api/agenda/disponibilidade` aceita `ofertaToken`; outros acessos não veem o intervalo reservado.
- `POST /api/agendar/[slug]` aceita `ofertaToken`. Só permite horário/serviço/profissional da oferta e a cliente avisada (telefone da reserva); consome na mesma transação Serializable. Oferta inválida/expirada/consumida: `409 OFERTA_ESPERA_INVALIDA`; intervalo reservado a outra cliente: `409 RESERVADO_LISTA_ESPERA`.
- `POST /api/agendar/[slug]/lista-espera/recusar`, corpo `{ofertaToken}`, libera e processa a próxima; `POST /api/agenda/lista-espera/[id]/liberar` permite liberação manual a G/Rc. Rotina periódica expira e passa à próxima.
- `/api/agenda/hoje` e `/api/agenda/semana` incluem `reservasEspera` (id, início, profissionalId, duração, prazo e rótulo), sem token; o intervalo não aparece nas lacunas de hoje.
- Migração aditiva criada, sem aplicação em banco. Avisos antigos sem horário reservado voltam a aguardando para receber oferta concreta. Testes focais com adaptadores simulados não provam concorrência SQL.

### M6.BE-CADASTROS-LEITURA (2026-10-30)

Leituras administrativas somente para gestora, preservando campos antigos:
- `GET /api/servicos`: acrescenta `categoria`, `descricaoVitrine`, `fotos: {id,url,ordem}[]` e `profissionais: Ref[]`. Foto opcional; todo serviço ativo aparece na vitrine.
- `POST/PUT /api/servicos`: aceitam `categoria` e `descricaoVitrine`.
- `GET /api/profissionais` (G) inclui `chavePix: string|null`; `PUT /api/profissionais` (G) aceita `chavePix: string|null` e devolve a chave salva (`null` remove). `GET /api/profissional/me` (R) inclui somente a chave da profissional autenticada; `GET /api/financeiro/repasses` (G) a inclui para copiar.
- `GET /api/profissionais`: acrescenta `whatsapp`, `especialidade`, `servicoIds`, `regraRepasse: {frequencia,diaSemana,hora}|null`, `acesso: {status:'usa_app'|'convite_enviado'|'sem_acesso',conviteExpiraEm:ISO|null}`. `POST/PUT` aceitam contato/especialidade. O prazo é registrado ao emitir convite (48h, igual ao token); usuário existente tem prioridade no estado de acesso.
- `GET /api/reguas`: envelope `servicos`/`adicionais` preservado; cada régua de serviço acrescenta `servicos: Ref[]`. `POST/PUT` da régua de serviço aceitam `servicoIds` (substituição completa dos vínculos; array vazio deixa régua do salão sem uso). `tipoId` antigo segue aceito.
- Migração aditiva de propriedade por salão e tabela de vínculos preserva ids e dados das réguas atuais. Vínculos atuais são copiados sem agrupar por percentuais; uma mesma régua pode servir a vários serviços. A relação antiga permanece para compatibilidade e novos vínculos são lidos também no fechamento financeiro. Nenhuma migração foi aplicada nesta sessão.

### M4.BE-GANHOS-LAB (2026-10-30)

- `POST/PUT /api/profissionais` aceita `apelido: string|null` (2–30, a-z/0-9/hífen, único por salão; `agendar`/`reagendar` reservados). `GET /api/profissionais` acrescenta `apelido` e `linkPessoal`. Sem apelido cadastrado, preserva link público com `?profissional=id`.
- `GET /{slug}/{apelido}` redireciona para a reserva com profissional ativa escolhida; apelido inexistente/inativa retorna 404.
- `GET /api/profissional/me`: acrescenta `linkPessoal`, `especialidade` e `escala` efetiva, também no objeto `profissional`. Escala própria intersectada com o salão; ausência de escala própria usa o salão.
- `GET /api/profissional/ganhos?periodo=mes` acrescenta `serieSemanal: {semana,inicio,fim,valor}[]`. Semanas do mês são dias 1–7, 8–14, 15–21, 22–28 e 29–fim (até cinco), somando a série diária no servidor.
- Ganhos com regra não gera mais erro: próximo vencimento considera padrões aprovados (quinzenal 1/16, mensal 1, 18h no fuso). Regra semanal sem dia cadastrado retorna próximo nulo; não supõe um dia. Vencimento não executa pagamento. Migração de apelidos não aplicada em banco.

### M5.BE-CAIXA (2026-10-30)

`GET /api/financeiro/dia?data` e `POST /api/financeiro/fechamento-caixa {data,formas,motivo?}` implementam FinanceiroDia. Todas as cinco formas são obrigatórias na conferência; diferença exige motivo. Repasse é saída PIX e não desconta da gaveta. Snapshot completo do fechamento permanece imutável; pagamento posterior ao corte é identificado no caixa seguinte. Comandas abertas ficam registradas.

`GET/POST /api/financeiro/fechamento-caixa/ajustes` (somente G): consulta por `?data` e gravação `{data,forma,valor,motivo}`. Valor assinado em reais na entrada, registro em centavos com autor/data; ajuste é registro separado, não reescreve o recibo fechado. Fechamento legado sem snapshot retorna `409 CAIXA_LEGADO_SEM_DETALHE`; apresentação histórica registrada em PERGUNTAS. Migração de snapshot criada, não aplicada.

### M5.BE-DESPESAS (2026-10-30)

Validação adicional de 2026-11-06 em [QAX-03](corrections/QAX-03-RECORRENCIAS-E-CSV.md): criar despesa grava reconhecimento interno versionado e evento `despesa.lancada` na mesma transação, respeitando a relação obrigatória da outbox com sua operação. Não muda o DTO público nem acrescenta garantia de replay HTTP ao POST; concorrência mensal, rollback e exportação vigente comprovados no [relatório QAX](../../quality/QA-EXTENSIONS-2026-11-06.md).

Rotas de despesas e recorrentes conforme DTO acima; validação monetária em centavos e competência explícita. POST de recorrente cria, PUT com id atualiza. Recorrência do dia 29–31 em mês curto vence no último dia; fixa é lançada uma vez por competência, variável só aparece em lembretes. `POST /api/financeiro/despesas/recorrentes/processar` processa o salão autenticado; `npm run worker:despesas` processa salões pelo dia local, para execução diária pelo operador (agendamento externo não instalado). Rotina não envia nem transfere dinheiro.

`GET /api/financeiro/mes?mes=YYYY-MM[&formato=csv]` reconcilia faturamento por data civil do atendimento, comissões líquidas de gorjetas, aluguel mensal configurado de sublocadas e despesas por competência. Repasses pagos seguem data do movimento; saldo pendente é o atual. CSV UTF-8 com BOM, separador `;`. Despesas novas têm `criadaEm` e chave de caixa para preservar fechamento anterior; não duplicam escrita no ledger antigo. Novos eventos `despesa.lancada` na mesma transação.

Histórico sem classificação de despesa: erro explícito `409 DESPESAS_LEGADAS_SEM_TIPO` (pergunta registrada). Migração adiciona criada_em (timestamp da migração nos registros antigos) e caixa_data; não foi aplicada em banco.

### M5.BE-REPASSE (2026-10-30)

`PUT /api/profissionais/[id]/regra-repasse` acrescenta `diasMes: number[]`: quinzenal exige dois dias diferentes (padrão 1/16); mensal, um (padrão 1). Dias 29–31 são limitados ao último dia de mês curto. Semanal exige `diaSemana`; diária usa todos os dias. Hora padrão 18h, editável. Configuração fica no histórico Dinheiro.

`GET /api/financeiro/repasses` (G) retorna profissional, saldoAPagar, forma PIX, regra e próximo vencimento no fuso. Ganhos usa a mesma regra. Vencimento não paga sozinho. `/api/saldos/pagar` mantém comando idempotente/serializável parcial, passa a persistir `formaSaida: pix` e emitir `repasse.registrado`. Estorno compensatório preservado. Migração de dias_mes/forma_saida criada, não aplicada.

### M6.BE-CLIENTES (2026-10-30)

Lista retorna envelope `{itens,nextCursor}`, pesquisa nome/telefone e filtra ritmo antes de paginar (50 por página, ordem estável de id). Ritmo usa ciclo exato de RetentionPolicy: `novo` sem visita, `passou` ao atingir o ciclo, `perto` nos sete dias anteriores; `faltasRecentes` nos últimos 180 dias civis. Ficha e cuidados conforme DTO v3. Gestora recebe dinheiro; recepcionista/profissional não recebem as chaves financeiras, e os pagamentos nem são selecionados na consulta desses papéis. Profissional só lê ficha de cliente já atendida por ela.

Consentimento obrigatório com origem e instante do servidor; DELETE de cuidados registra remoção lógica e deixa de expor o texto. Escritas revalidam identidade dentro da transação. Clientes técnicos de bloqueio de horário continuam fora do cadastro.

### CRM-B (2026-10-30)

Retenção, agendamento futuro e trava de contato passam a usar dias/horários civis do salão. Lease e timeout continuam por instante real; lembrete converte horário civil em instante antes de verificar janela. Fuso nulo mantém UTC legado. A decisão v3 de `ABERTA_WHATSAPP` contar na trava prevalece sobre o texto antigo CORE-04 que dizia apenas ENVIADO: abertaEm é timestamp separado, não simula envio/entrega. Aniversário compartilha a trava e o opt-out, sem suprimir parabéns apenas por agendamento futuro. Gateway externo permanece desabilitado por padrão.

### M6.BE-MENSAGENS (2026-10-30)

Fila manual, confirmação de abertura, mensagem direta, modelos e prévia/campanhas seguem os contratos acima. Abertura revalida elegibilidade, destino, estado da reserva e oferta de espera; registra `ABERTA_WHATSAPP` sem afirmar envio. Modelos aceitam variáveis `{{cliente}}`, `{{servico}}`, `{{data}}`, `{{salao}}`, `{{link}}`. Campanhas e aniversários criam intenções locais, sem envio externo; `npm run worker:aniversarios` prepara aniversários a partir das 9h no fuso de cada salão. Chaves evitam duplicação de campanha e aniversário. Migração criada, não aplicada; testes com fakes não comprovam concorrência PostgreSQL.

Onboarding LAB: estado conta vínculos ativos de régua por salão; prévia de convite da profissional acrescenta `whatsapp` e `convidadoPor: {nome}|null`. Convites novos carregam a identidade da autora no token assinado; convites antigos retornam autor nulo.

Cadastros LAB: `GET /api/servicos` e `GET /api/profissionais` aceitam `incluirInativos=1`, mantêm isolamento do salão e retornam `ativo`; PUT aceita `ativo` para reativação. Profissional aceita e retorna `aluguelVencimentoDia` (1–31, padrão 5). Migração criada, não aplicada.

Caixa LAB: `FinanceiroDia` acrescenta pagamentos com referências e gorjeta, totais de recebimento, gorjetas, despesas do dia e serviço/horário nas comandas abertas. `POST /api/financeiro/fechamento-caixa/previa` aceita `{data,formas}` e devolve esperado, informado e diferença em reais; não grava fechamento. Os fechamentos novos preservam esses dados no snapshot imutável.

### M6.BE-EMAIL (2026-10-30)

Intenções EMAIL são criadas para confirmação, recibo e campanhas elegíveis. `criarFilaEmail` recebe porta de envio; adaptador de memória permite teste e adaptador Resend fica desabilitado por padrão, sem envio real. Processamento usa lease e conclusão condicionada ao mesmo dono; resultado incerto não é reenviado automaticamente. E-mails promocionais exigem link de descadastro assinado e opt-out próprio por e-mail, sem alterar a preferência de WhatsApp. GET do link mostra confirmação e POST efetua descadastro.

`POST /api/integracoes/email/status` verifica assinatura Svix no corpo bruto, identifica mensagem pelo id do provedor, registra evento para evitar replay e não regride estado terminal. Configuração exige `RESEND_WEBHOOK_SECRET`; ausência devolve 503. Nenhum segredo real foi utilizado. Migração adiciona preferências e recibos de webhook; não aplicada. Testes com fakes não comprovam concorrência ou entrega externa.
