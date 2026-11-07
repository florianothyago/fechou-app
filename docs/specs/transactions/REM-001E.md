---
title: REM-001E - Contrato revisado de Outbox transacional
updated: 2026-10-19
status: approved-for-implementation
project: Fechou
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# REM-001E — Contrato revisado autorizado para implementação

> Atualização de autoridade: o pedido posterior do Thyago autoriza implementar este contrato e, após aceite, WP-002..006 em worktree exclusiva. As suspensões na seção 1 e nos prompts transcritos são histórico. REM-001D permanece fora do escopo. Consulte STATE.md para o cursor atual.

## 1. Autoridade e ponto de parada

DA-01.A está aprovada pelo Thyago: persistência transacional antecipada da Outbox; worker e integrações externas na WP-006. A aprovação dessa direção não autoriza automaticamente implementar este contrato. REM-001E, REM-001D e WP-002 permanecem suspensas até autorização explícita de implementação.

Fonte: prompt fornecido pelo Thyago na retomada de 2026-10-19, transcrito na seção 8. A instrução posterior “faca isso e volte aqui como o combinado para avancarmos” autoriza a preparação documental apresentada na conversa. Este documento é uma proposta nova baseada naquele prompt e no código; não é recuperação integral do relatório ou dos contratos anteriores, que não foram localizados.

Baseline verificada: main em `47c13ad`, fundação em `5e8ef2f`, remediação de 28 arquivos em `a18b0c4`, integrada por `68ff572`. Os worktrees principal e `amphipod` estavam limpos na retomada. A afirmação de que os 28 arquivos permanecem somente no worktree de análise deixou de corresponder ao Git atual.

## 2. Alternativas e trade-offs

| Tema | Alternativas | Recomendação proposta |
| --- | --- | --- |
| Identidade da ocorrência | Horários anterior/novo confundem A→B repetido após B→A. UUID gerado a cada tentativa duplica retries. Versão persistida identifica mudanças, mas não basta para reconhecer uma requisição repetida após commit. | `operationId` estável com recibo durável da operação; identidade de cada evento derivada dessa operação e de sua posição no lote. Versão de entidade é alternativa adicional para ordenação, sem ser requisito desta fundação. |
| Retry HTTP | Rejeitar o segundo comando evita duplicação, mas não recupera o resultado perdido. Recibo de operação custa armazenamento e fingerprint. | Recuperar o resultado original quando tenant, escopo, chave e fingerprint coincidem; conflito se o conteúdo divergir. |
| Retenção | TTL universal reduz armazenamento, mas elimina eventos antes da recuperação. Retenção durável acumula dados até política explícita de limpeza. | Persistência sem TTL universal; nenhuma limpeza automática neste pacote. |
| Responsabilidade | Outbox de mensagens mistura fatos de domínio com telefone, templates e elegibilidade. Outbox genérica exige consumidor separado. | Outbox de eventos genérica; comunicação e validade na WP-006. |
| Tenant | Conferir envelope/payload detecta divergência interna, mas não prova vínculo com sessão ou entidade. FK de salão também não prova ownership do agregado. | Contexto confiável → autorização → leitura/escrita escopada da entidade → evento construído pelo produtor na mesma transação. |

Não adicionar versão a todos os agregados apenas para deduplicar eventos. Com `operationId` e recibo persistidos, duas operações legítimas com os mesmos horários continuam distintas. Se uma wave precisar de ordenação ou controle otimista, deverá introduzir a versão e seus testes naquele agregado.

## 3. Escopo de implementação proposto

REM-001E entrega contratos tipados, adaptador Prisma transacional, schema/migration aditiva, recibo de operação e testes da fundação. Pode usar entidade existente como fixture de integração para demonstrar atomicidade; não migra rotas nem conecta produtores em produção nesta etapa.

| Pacote | Responsabilidade |
| --- | --- |
| REM-001E | Fundação genérica, persistência e deduplicação transacionais, testes unitários e integração PostgreSQL isolada. |
| WP-002 / WP-003 | Conectar produtores de financeiro/agenda na mesma transação da entidade, expor/propagar chave de operação, aplicar autorização e testar as rotas reais. Só após autorização dessas waves. |
| WP-006 | Worker, claim/lease, recuperação após queda, confirmação por consumidor, tentativas, templates, elegibilidade, validade da notificação, MensagemDisparo e gateway externo. |

Não executar migrations em banco compartilhado/produção, nem implantar aplicação neste pacote. A migration deve ser exercitada em PostgreSQL descartável com destino explicitamente validado conforme seção 4.1. A preparação desse ambiente está sendo tratada em outra conversa; sua disponibilidade não foi confirmada aqui. Não modificar allowlists para simular migração de rotas. REM-001D não ganha escopo presumido por este contrato.

### 3.1. Envelope e armazenamento

Envelope imutável: `eventId`, `eventType`, `schemaVersion`, `salonId`, `aggregateType`, `aggregateId`, `operationId`, `eventIndex`, `occurredAt`, `payload`. `eventIndex` é inteiro não negativo, estável para cada evento de uma operação que pode gerar vários eventos. `occurredAt` representa o instante real do fato, distinto das datas civis UTC wall-clock no payload da agenda.

Modelo proposto `DomainEventOutbox`: envelope acima, `operationScope` e `createdAt`; FK para salão, unicidade de `eventId` e de `(salonId, operationScope, operationId, eventIndex)`. Índice de leitura por `(salonId, createdAt, eventId)`. Tipos de evento/schema versionados e payload validados em runtime antes da escrita. Sem telefone, template, wa.me, elegibilidade ou `expiresAt` universal. Evitar cópias desnecessárias de dados pessoais no payload.

Modelo proposto `IdempotentOperation`: `(salonId, operationScope, operationId)` único, `requestFingerprint`, identidade do ator, resultado serializável mínimo e `createdAt`. A relação composta de evento para operação impede associar evento a recibo de outro tenant/escopo. Todo comando concluído com sucesso persiste recibo na mesma transação, inclusive quando não modifica o negócio. Eventos de alteração são gravados nessa transação somente quando há mudança efetiva; não há recibo de sucesso em transação abortada. Retenção de recibos também não é reduzida por TTL de notificação.

`operationScope` identifica o caso de uso e o alvo quando existente. Fingerprint canônico inclui comando normalizado, alvo e parâmetros relevantes; não usar hash de JSON cuja ordem das chaves possa variar. Identidade do ator é comparada no replay. Uma chave fornecida pelo cliente é um identificador, nunca uma credencial ou autorização.

### 3.1.1. Representação monetária e preservação de JSON

Nos contratos versionados de evento e resultado do recibo, valores monetários são números inteiros em **centavos de BRL**, dentro do intervalo seguro de inteiros JavaScript. Exemplo: `{"valorTotal":12345,"valorGorjeta":678}` significa R$ 123,45 e R$ 6,78. A unidade e a moeda devem constar da especificação versionada de cada payload/resultado monetário; não inferir unidade pelo nome do campo. A Outbox permanece genérica e armazena JSON opaco, sem conhecer regras financeiras.

O produtor/serializador converte valores de negócio para essa representação uma única vez, na fronteira explícita do contrato. Resultados monetários no recibo usam a mesma convenção; a resposta HTTP que use reais depende de serialização explícita, idêntica na primeira resposta e no replay. É proibido depender da normalização automática de banco para produzir o JSON ou restaurar seu significado.

**Risco atual verificado:** `src/shared/db/client.ts` aplica `normalizeArgs` e `denormalizeResult` recursivamente por nome de campo. `valorTotal` e `valorGorjeta` dentro de JSON também seriam multiplicados/divididos por 100. Uma leitura pela mesma camada pode mascarar o valor incorreto realmente persistido.

A futura implementação deve garantir que as colunas JSON de payload da Outbox e resultado do recibo atravessem escrita e leitura sem transformação monetária/percentual acidental, inclusive em objetos aninhados, arrays e operações transacionais. A proteção deve distinguir colunas JSON dos novos modelos das colunas monetárias relacionais existentes, por modelo/campo ou mecanismo equivalente verificável. Não excluir globalmente qualquer campo chamado `payload`/`resultado` nem desabilitar a conversão das colunas existentes. Se houver outros JSON serializados, como snapshot do comando, aplicar a mesma preservação. Fingerprint e replay devem usar a representação contratual inalterada.

Os testes precisam escrever pelo adaptador/caminho transacional que a aplicação usará e consultar os JSON armazenados diretamente no PostgreSQL por SQL ou cliente sem a extensão de normalização. Comparar igualdade estrutural do JSON completo, valores, tipos e unidades, não a ordem textual das chaves de JSONB. Testar payload e resultado contendo `valorTotal` e `valorGorjeta`, inclusive aninhados/em arrays, e comparar também o valor lido pelo adaptador e o replay. Usar, por exemplo, 12345 e 678 centavos para detectar multiplicação indevida. Em regressão separada, comprovar que colunas monetárias relacionais existentes ainda gravam centavos e retornam reais (por exemplo, `Pagamento.valorTotal`: entrada 123,45 → coluna 12345 → leitura 123,45), sem alteração na conversão de percentuais existente.

### 3.2. Protocolo de operação e retries

1. Resolver contexto confiável e autorizar o caso de uso antes de consultar resultado armazenado. Gerar ou receber `operationId` uma vez, fora do callback de retry. O chamador deve conservar a chave para repetir uma requisição HTTP; gerar outra chave em cada request não garante deduplicação entre requests.
2. Em `withSerializableTx`, consultar o recibo no tenant/escopo. Se existir, conferir fingerprint e ator, revalidar a autorização de acesso e retornar o resultado original. Divergência gera `ConflictError`, sem escrita.
3. Sem recibo: reservar sua chave dentro da mesma transação; carregar a entidade com filtro de tenant e autorização aplicável; avaliar se há mudança efetiva. Se houver, modificar o negócio e construir eventos a partir da entidade efetivamente modificada. Finalizar obrigatoriamente o recibo com o resultado antes do commit, inclusive no sucesso sem alteração.
4. A escrita da Outbox recebe o `tx` existente. Não abre transação independente, não usa cliente global para gravar e não captura falha para continuar o commit. Falha de validação, recibo ou evento aborta tudo.
5. Retry de serialização reutiliza a identidade de operação e índices de eventos. IDs podem ser derivados ou pré-alocados de forma estável fora do callback. Conflito de unicidade entre requests concorrentes é resolvido após rollback, relendo o recibo em nova transação e comparando conteúdo/ator; não continuar usando transação Prisma já abortada. Retentativas têm limite.
6. Nova operação legítima recebe nova chave. A→B, B→A, A→B gera três ocorrências. Uma repetição com a primeira chave retorna o resultado original, sem reaplicar a primeira mudança sobre o estado atual. Um comando bem-sucedido sem mudança efetiva deve persistir recibo e não gera evento de alteração. Cenário obrigatório: operação 1 solicita B→B e grava seu resultado sem evento; operação 2 modifica B→C e grava seu próprio recibo/evento; replay da operação 1 recupera seu resultado original, mantém C e não cria mutação, recibo adicional ou evento.

Não executar HTTP externo, envio ou listeners com efeitos externos no callback transacional. `InProcessDomainEventBus` não substitui a persistência nem serve como confirmação de entrega durável.

### 3.3. Isolamento multi-tenant e origem confiável

Em rotas privadas, o middleware valida a sessão, remove headers internos recebidos e injeta os próprios; `extractTenantContext` só consome esse resultado. Em chamadas internas, contexto deve vir da entrada autenticada, sem aceitar `salonId` arbitrário do body.

O produtor recebe contexto autorizado, carrega/modifica agregado por `id` e `salonId` no mesmo `tx`, valida ownership dos relacionados e restrição de profissional quando aplicável, e constrói envelope/payload usando dados carregados. `salonId` do evento vem desse contexto e é conferido contra a entidade modificada. Uma função genérica de Outbox não consegue comprovar sozinha a autorização de uma entidade arbitrária: essa obrigação e seus testes pertencem também ao produtor.

Em fluxos públicos, resolver salão pelo slug/recurso público e verificar a autorização específica daquele fluxo. O id de agendamento ou slug isolado não concede, por si só, permissão para reagendar/cancelar. **Pendência explícita da integração de produtores em WP-002/WP-003:** definir como cada fluxo público identifica o ator, vincula esse ator à operação original e autoriza recuperar o recibo, incluindo acesso negado e perda/revogação da autorização. A solução ainda não está definida; resolver o tenant pelo recurso não resolve identidade ou autorização de replay. Não inventar sessão autenticada para operação pública nem tratar `operationId` como credencial. A fixture da fundação não comprova essa autorização pública. Um consumidor futuro sempre consulta entidade/recibo usando também `salonId`; um `aggregateId` sem filtro não basta.

### 3.4. Retenção, expiração e entrega

Eventos representam fatos duráveis. Estarem há mais de duas horas na Outbox não autoriza excluí-los nem considerá-los inexistentes. Nenhum worker ou backfill automático é antecipado nesta implementação.

Na WP-006, o consumidor de comunicação decide se ainda faz sentido notificar usando tipo do evento, horário, estado atual da entidade e suas políticas. Pode registrar processamento sem envio, com motivo auditável, preservando o evento. Validade de lembrete, descarte de confirmação histórica e opt-out pertencem a esse consumidor; duas horas não são adotadas como política aprovada.

A WP-006 deve distinguir reprocessamento do evento de reenvio externo, persistir deduplicação por `(consumerId, eventId)` e tratar entrega de resultado incerto. Não prometer envio exatamente uma vez quando o provedor não oferece idempotência. Política de limpeza/arquivo do evento exige definição explícita posterior, considerando consumidores pendentes e retenção de dados.

## 4. Critérios de aceite e matriz de testes proposta

Os testes abaixo são requisitos futuros, não resultados desta revisão documental.

| ID | Cenário / evidência exigida | Onde e quando |
| --- | --- | --- |
| E-01 | Envelope válido, versionado e imutável; rejeitar tipo, versão, payload e tenant divergentes. | Unitário, REM-001E. |
| E-02 | Adaptador usa exclusivamente o `tx` recebido; nenhuma escrita global ou transação aninhada. | Unitário, REM-001E. |
| E-03 | Mutação, recibo e evento commitam juntos; falha injetada antes/depois da inserção do evento reverte os três. | PostgreSQL real, REM-001E, com fixture de negócio. |
| E-04 | Falha ao persistir Outbox impede commit de negócio; evento/recibo não sobrevivem a erro posterior do negócio. | PostgreSQL real, REM-001E. |
| E-05 | P2034/40001 e perda de resposta após commit não duplicam mutação, recibo ou evento; resultado original recuperado. | Unitário + PostgreSQL real, REM-001E. |
| E-06 | Requests concorrentes com mesma chave/conteúdo produzem uma mutação e resultado consistente; conteúdo divergente gera 409. | PostgreSQL real, REM-001E. |
| E-07 | A→B, B→A, A→B com chaves distintas geram três eventos; replay da chave antiga não reaplica alteração. Dois eventos na mesma operação têm índices distintos e estáveis. | Fixture PostgreSQL, REM-001E; rota real na WP-003. |
| E-08F | Fundação: mesma chave em tenants distintos mantém recibos/resultados isolados; consulta por tenant incorreto não retorna recibo. Contexto de teste com outro ator não recupera resultado. Envelope/payload incompatíveis com o contexto explícito da fixture são rejeitados, assim como evento ligado a recibo de outro tenant/escopo. Comprovar filtros, comparação de ator e constraints compostas, sem alegar autenticação real. | Unitário + PostgreSQL real, obrigatório para concluir REM-001E. |
| E-08P | Produtores reais: middleware/entrada autorizada fornece contexto; envelope e payload coerentes entre si, mas forjados contra sessão ou entidade realmente modificada, são rejeitados. Ator autenticado sem autorização não recupera recibo e não provoca escrita. | WP-002/WP-003, fora do aceite REM-001E; depende de rotas/produtores reais. |
| E-09 | Agregado e relacionados de outro tenant, ownership profissional indevido e autorização pública inválida não geram mutação nem evento. Nos fluxos públicos, provar identificação/vínculo do ator e recuperação autorizada do recibo; negar recuperação por terceiro ou com autorização perdida/revogada, sem usar operationId como credencial. | Rotas reais, WP-002/WP-003; não declarar coberto apenas pela fundação. |
| E-10 | Evento e recibo com mais de duas horas continuam recuperáveis; adaptador não aplica filtro/limpeza por validade de mensagem. | PostgreSQL real + unitário, REM-001E. |
| E-11 | Migration aplica em banco descartável, preserva registros existentes e impõe unicidade/FKs compostas; Prisma gera e tipa os novos modelos. | PostgreSQL real, REM-001E. |
| E-12 | Worker reinicia após queda, dois workers não confirmam processamento conflitante e consumidor suprime notificações antigas com motivo, preservando evento. Timeout externo não reverte negócio. | WP-006, fora da entrega REM-001E. |
| E-13 | Payload e resultado com `valorTotal`/`valorGorjeta` em centavos, inclusive aninhados e arrays: JSON realmente armazenado é estruturalmente igual ao serializado, verificado por SQL/cliente sem extensão; leitura/replay preservam valores. Colunas monetárias e percentuais existentes mantêm conversão anterior. | Unitário + PostgreSQL real pelo adaptador transacional da aplicação, obrigatório para concluir REM-001E. |
| E-14 | Operação 1 B→B bem-sucedida persiste recibo e zero eventos; operação 2 B→C persiste recibo e evento; replay da operação 1 retorna seu resultado original, mantém C, dois recibos e somente o evento da operação 2. | Fixture PostgreSQL, obrigatório para concluir REM-001E; integração na rota real na WP-003. |

**Aceite da REM-001E:** E-01, E-02, E-03, E-04, E-05, E-06, E-07 (fixture), E-08F, E-10, E-11, E-13 e E-14 (fixture) devem passar integralmente, com evidências registradas. E-08F não contém parcela de produtor pendente. **Aceite posterior de WP-002/WP-003:** E-08P e E-09, mais E-07/E-14 nas rotas reais aplicáveis; não contam como entrega da fundação. **WP-006:** E-12. Nenhum teste de fixture conclui os critérios de produtor real.

### 4.1. Ambiente e evidência de validação

A preparação do PostgreSQL descartável está sendo tratada em outra conversa. Este documento não afirma que o ambiente já esteja disponível, configurado ou validado.

Antes de qualquer migration/teste de escrita, validar explicitamente o destino efetivo usado por cada comando e registrar, sem credenciais: host, porta, database/schema, identidade do container/instância e evidência de que é recurso descartável e isolado. Conferir a configuração resolvida pelo processo e a identidade retornada pela conexão; nome de variável, nome sugestivo do banco ou `RUN_POSTGRES_INTEGRATION=1` isoladamente não comprovam o destino. Se houver dúvida, parar antes de escrever e reportar a barreira. Não usar banco compartilhado ou produção, nem preparar esse ambiente nesta revisão documental.

Executar `npm run test:arch`, `npx vitest run`, `npx tsc --noEmit --incremental false`, `git diff --check` e os testes PostgreSQL com `RUN_POSTGRES_INTEGRATION=1` apontando exclusivamente ao destino descartável validado. Registrar comandos, revisão, resultados e a leitura direta de JSON exigida em E-13, sem expor segredos. **SKIP e mocks não comprovam atomicidade, concorrência ou constraints** e não satisfazem E-03..07, E-08F (parcela PostgreSQL), E-10..11 ou E-13..14. Não marcar REM-001E implementada sem todas essas provas; ambiente indisponível significa aceite de integração pendente.

## 5. Reconciliação documental na futura implementação

Atualizar `modules/shared.md`, `modules/comunicacao.md`, `WORK-PACKAGES.md` e a seção de eventos da DEC-025 para refletir DA-01.A: fato persistido junto ao negócio; consumo/envio externo após commit. Preservar o histórico e a garantia de que falha externa não reverte negócio. Separar `DomainEventOutbox` de `MensagemDisparo`. Remover a chave de alteração baseada só no horário em exemplos de comunicação. Não apresentar esta reconciliação futura como realizada por esta proposta.

## 6. Verificações da retomada documental

- Antes das edições, principal em `47c13ad` e worktree `amphipod` em `a18b0c4`, ambos limpos; `git diff --check` e `git diff --cached --check` sem saída e com código 0 nos dois.
- `git show --stat a18b0c4`: 28 arquivos, 755 inserções, 155 exclusões. O commit já é ancestral da main; a exclusividade no worktree de análise não permanece.
- Gates locais reexecutados: arquitetura 12 PASS; Vitest 355 PASS / 3 SKIP; TypeScript PASS. Os skips são PostgreSQL; nenhum teste da matriz futura foi implementado nesta revisão.
- Somente documentação editada na branch `codex/rem-001e-contract`; sem migration, mudança de runtime, deploy ou implementação das etapas suspensas.

## 7. Pendências preservadas

Contratos anteriores completos de REM-000/REM-001/REM-001D e relatório original não foram recuperados. Não reconstruir seus aceites por nomes de testes. Divergência do plano permanece: 36 rotas legadas e três exceções transacionais, contra 34/duas previstas. Limitações dos validadores e demais problemas da [auditoria](../../archive/execution-2026-11-05/AUDIT-2026-10-19.md) permanecem abertos. A preparação do PostgreSQL descartável está em outra conversa; disponibilidade e destino ainda precisam de validação explícita antes da implementação com escrita/testes. A identificação do ator e a autorização de recuperação de recibos em fluxos públicos permanecem pendências de WP-002/WP-003, junto aos critérios E-08P/E-09. Preservação de JSON (E-13) e recibo obrigatório sem alteração (E-14) são requisitos da fundação ainda não implementados.

Próximo passo: Thyago revisar esta proposta e autorizar explicitamente a implementação da REM-001E, com eventuais ajustes de contrato. Essa autorização não se estende automaticamente à REM-001D ou WP-002.

## 8. Prompt fornecido pelo Thyago (fonte literal)

> Revisei o relatório de execução e a proposta da REM-001E.
>
> Mantenho aprovada a decisão arquitetural DA-01.A: persistência transacional antecipada da Outbox, com worker e integrações externas na WP-006.
>
> Antes de autorizar a implementação da REM-001E, revise quatro pontos:
>
> 1. **Idempotência:** não utilize exclusivamente horários anterior/novo para identificar ocorrências de reagendamento. Avalie identificador de operação, versão da entidade ou outra estratégia que diferencie repetições legítimas de retries.
>
> 2. **Retenção versus expiração:** separe a persistência durável do evento de domínio da janela de validade de uma notificação. Não aplique um TTL universal de duas horas aos eventos.
>
> 3. **Responsabilidades:** mantenha a Outbox genérica. Políticas de elegibilidade, descarte de mensagens históricas e validade para comunicação devem pertencer ao consumidor apropriado na WP-006.
>
> 4. **Isolamento multi-tenant:** além de comparar campos do envelope e payload, defina como o evento será vinculado ao contexto autenticado e à entidade realmente modificada.
>
> Apresente as alternativas, trade-offs e a versão revisada do contrato REM-001E, incluindo os testes necessários.
>
> Também confirme se os 28 arquivos modificados estão somente no worktree de análise e apresente o resultado de `git diff --check`.
>
> Não execute a REM-001E, REM-001D ou WP-002 ainda. Não realize alterações adicionais nesta etapa.


## 9. Revisão documental solicitada após a proposta inicial

Revisão limitada a documentação, preservando DA-01.A: representação monetária explícita e JSON opaco; recibo obrigatório para todo sucesso; E-08 separado em E-08F/E-08P; ator/autorização pública pendentes nos produtores; PostgreSQL descartável com destino validado, preparado em outra conversa. Não autoriza runtime, schema, migrations, produtores, worker, REM-001D ou WP-002, nem commit, merge ou push.

Antes de editar nesta revisão: branch `codex/rem-001e-contract`, HEAD `47c13ad1e33e126100787e57a51367fe24beee2e`; seis documentos modificados e REM-001E.md ainda não rastreado. Alterações existentes preservadas. Gates registrados na seção 6 pertencem à revisão anterior. Nesta revisão documental: arquitetura 12 PASS, Vitest 355 PASS / 3 SKIP PostgreSQL, TypeScript PASS e diff --check PASS. Os testes novos acima são requisitos, não testes executados; não houve conexão PostgreSQL ou validação de ambiente.
