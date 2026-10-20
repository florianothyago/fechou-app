---
title: Fechou - Estado operacional de retomada
updated: 2026-10-20
status: current
knowledge_kind: fact
project: Fechou
---

# Estado operacional de retomada

> **Objetivo:** Dar ao próximo agente um ponto de partida recuperável de um checkout Git, com trabalho entregue, pendências e limites da validação.

## 1. Ação imediata — autorização de implementação vigente

Thyago autorizou implementar a REM-001E revisada e, após seu aceite real em PostgreSQL, avançar sequencialmente WP-002..WP-006. Esta autorização substitui as suspensões anteriores desses pacotes, preservadas abaixo como histórico. Não inclui REM-001D, decisões novas de produto, Supabase remoto, deploy, mensagens reais, merge ou push.

Trabalho exclusivo em `codex/fechou-waves-20261019`, worktree `Fechou/worktrees/waves-20261019`. Origem `Fechou/app` não pode ser editada/limpa/trocada. Snapshot de 17 arquivos revisados, incluindo não rastreados, conferido por hashes antes/depois; proveniência em [SNAPSHOT-2026-10-19.json](SNAPSHOT-2026-10-19.json). Nenhum .env, segredo ou dado local copiado.

Runner desta worktree adaptado antes do uso para projeto `fechou-waves-20261019`, porta 55434, banco/usuário `fechou_waves`, volume próprio. Flowt 55432 e outra sessão Fechou 55433 preservados. Validação de configuração, container e identidade SQL continua obrigatória.

## 1.1. Cursor de execução na worktree exclusiva

**REM-001E e WP-002..WP-006: ACEITAS na branch isolada; WP-001/fundação também conferida.** Critérios e evidências atuais estão em [WORK-PACKAGES.md](WORK-PACKAGES.md), [HANDOFF.md](HANDOFF.md) e na seção final deste estado. O baseline/planejamento obsoleto e os impedimentos pré-wave foram preservados e reconciliados em [AUDIT-2026-10-19.md](AUDIT-2026-10-19.md).

Gates finais (2026-10-20): arquitetura 13 PASS; suíte completa 362 PASS, 0 SKIP (42 arquivos); integração PostgreSQL 61 PASS; TypeScript, lint, build de produção, `worker-check` e diff-check PASS. PostgreSQL 16.15 / porta 55434 / container exclusivo `50fb15f8e992`, identidade confirmada pelo runner. JSON foi consultado por SQL em E-13; as colunas monetárias seguem convertidas. Migrations foram aplicadas somente no banco próprio. O smoke browser usou sessão local assinada com IDs sintéticos para confirmar UI; as APIs retornaram vazio/erro esperado, sem disparo. Origem não foi editada.

> As seções 2–10 abaixo preservam os snapshots e handoffs cronológicos anteriores; quando divergirem deste cursor, prevalece esta atualização e os registros pós-wave no fim do documento.

## 2. Revisões e fonte da verdade

- Base anterior: `cab9feb`.
- Fundação e primeiros testes arquiteturais: `5e8ef2f`.
- Remediação que estava sem commit: `a18b0c4` (contratos shared, convite e validadores).
- Integração de código e documentos: `68ff572`; o commit de atualização deste estado vem depois. Consulte `git log -6 --oneline` e `git status --short --branch` ao retomar.
- Destino autorizado da consolidação anterior: `origin/main`. Esta revisão documental usa `codex/rem-001e-contract`, baseada em `47c13ad`; não autoriza nova integração/publicação.
- Código e documentação operacional: raiz deste repositório, com links relativos. O Brain é fonte complementar de contexto e proveniência; não é necessário para retomar os testes ou entender as pendências registradas aqui.

## 3. O que está implementado

- `src/shared/{db,serializable-retry,civil-time,errors,http,events}` e re-exports compatíveis em `src/lib/`.
- `withSerializableTx` força isolamento Serializable e aceita as duas ordens de argumentos; isso ainda não migrou as rotas financeiras legadas.
- Mapper HTTP `{ erro, code }`, aliases de erros, helpers UTC, extração/validação de contexto e `requireSelfOrGestor`.
- Tokens separados de sessão/convite; novos convites usam `purpose: 'invite'`, rejeitado por `verifyToken`. Convites legados só têm compatibilidade no verificador específico de convite.
- Remoção das rotas órfãs `/api` e `/api/debug`.
- Seis regras arquiteturais com seis testes negativos adicionais. Os validadores ainda têm limitações documentadas na auditoria.
- Documentação técnica dentro de `docs/`, regras de negócio e referências de produto importadas com proveniência, exclusões de arquivos privados em `.gitignore`.

## 4. Progresso das waves

| Pacote | Situação factual | Próximo passo |
| --- | --- | --- |
| WP-001 / Fundação | Implementada; reconciliação dos contratos e dos contadores pendente | Ajustes prévios do prompt do Thyago e auditoria |
| WP-002 / Financeiro | Não iniciado; motor legado em `src/domain/comissao` | Iniciar somente após ajustes prévios |
| WP-003 / Agenda | Não iniciado | Seguir dependências do plano após WP-002 |
| WP-004 / Identidade e catálogo | Não iniciado como módulo; proteção de convite antecipada | Preservar correção e concluir demais invariantes na wave |
| WP-005 / Clientes | Não iniciado | Conforme plano |
| WP-006 / Comunicação e UI | Não iniciado; Outbox não implementada | Resolver contrato transacional antes da implementação |

Não existem subdomínios em `src/modules/` nesta revisão. Os alvos das waves continuam em WORK-PACKAGES; essa especificação não comprova implementação.

## 5. Inventário auditado e divergências do plano

- **38** Route Handlers; **36** entradas em `LEGACY_ROUTES_PENDING_MIGRATION` após excluir as duas rotas órfãs.
- **3** entradas em `LEGACY_MISSING_SERIALIZABLE_ALLOWLIST`: `atendimentos/fechar`, `saldos/pagar`, `auth/register`.
- O plano original exige 34 rotas e duas exceções ao concluir WP-001. Essa divergência está aberta; não remover itens da allowlist apenas para atingir a meta.
- Existem rotas citadas nas waves que ainda são propostas ou têm nome diferente no código (`auth/register` versus `auth/registro`, `servicos/upsell` versus `servicos/[id]/adicionais`). Reconciliar antes da próxima wave.
- **16** modelos Prisma, **5** migrations versionadas, **15** páginas e **38** arquivos de teste.

## 6. Verificação local nesta consolidação

| Gate | Resultado | Limite |
| --- | --- | --- |
| `npm run test:arch` | 12 testes PASS | Seis regras e seis casos negativos; não prova todos os desvios possíveis |
| `npx vitest run` | 355 PASS, 3 SKIP; 37 suítes PASS e 1 SKIP | Os três casos PostgreSQL foram pulados |
| `npx tsc --noEmit --incremental false` | PASS | Tipagem local |
| `npm run lint` | PASS | Análise estática local |
| `npm run build` | PASS | Build standalone local; não houve publicação da aplicação |

O primeiro build usou cache de desenvolvimento anterior, que ainda referenciava as rotas removidas. Esse cache foi movido para backup temporário fora do repositório; o novo build passou. O aviso de depreciação `middleware` → `proxy` permanece. Não foi executado codemod.

Não foram executados migrations, bootstrap SQL, integração PostgreSQL, E2E em staging ou deploy. PASS local não equivale a prontidão produtiva (DEC-001/002).

## 7. Pendências que o próximo agente deve preservar

- Limitações dos validadores, tratamento HTTP de data inválida, contadores e correspondência entre rotas/specs: [AUDIT-2026-10-19.md](AUDIT-2026-10-19.md).
- Contratos anteriores completos REM-000/REM-001/REM-001D e relatório original não recuperados; referências REM-001A/B em testes não são contratos nem aceite humano. A proposta revisada REM-001E está disponível, sem implementação.
- DA-01.A foi confirmada pelo Thyago no prompt transcrito em [REM-001E.md](REM-001E.md). A DEC-025 e as specs ainda precisam de reconciliação na futura implementação: persistência local atômica e envio externo após commit.
- Login de profissional inativa, ownership de upsell, concorrência financeira/agenda, gorjeta, link pessoal e demais pendências das waves continuam abertos quando não explicitamente entregues.
- O prompt agora está preservado em [REM-001E.md, seção 8](REM-001E.md#8-prompt-fornecido-pelo-thyago-fonte-literal). Próxima ação: revisão humana do contrato, sem implementar os pacotes suspensos.

## 8. Verificação da revisão documental REM-001E

- Checkout principal e worktree de análise estavam limpos antes das edições. Os 28 arquivos foram commitados em `a18b0c4` e integrados; não estão exclusivamente no worktree de análise.
- Arquitetura: 12 PASS; Vitest: 355 PASS / 3 SKIP (PostgreSQL); TypeScript: PASS. Lint/build acima são evidência da consolidação anterior, não nova execução desta revisão.
- `git diff --check`: PASS. Somente documentação alterada; runtime, schema, migrations e allowlists preservados. Os testes futuros da REM-001E estão especificados, não implementados.


## 9. Revisão posterior do contrato (somente documentação)

- DA-01.A preservada. JSON de eventos/resultados monetários: inteiros em centavos BRL, sem transformação recursiva acidental; testar JSON real no PostgreSQL e preservar conversões de colunas existentes (E-13).
- Recibo obrigatório em todo sucesso, inclusive sem alteração; cenário B→B, B→C, replay da primeira operação preservando C e resultado original (E-14).
- Aceite REM-001E: E-01..07 em seu escopo de fundação, E-08F, E-10, E-11, E-13 e E-14. E-08P/E-09 e integração real de E-07/E-14 permanecem WP-002/WP-003; worker E-12 permanece WP-006.
- Pendente nos produtores públicos: identificar ator e autorizar recuperar recibo, sem sessão inventada nem operationId como credencial.
- Ambiente PostgreSQL descartável em preparação em outra conversa; disponibilidade não confirmada. Validar explicitamente o destino antes de qualquer escrita. SKIP/mocks não provam atomicidade, concorrência ou constraints.
- Branch/HEAD antes da edição: `codex/rem-001e-contract` / `47c13ad`; sete alterações documentais prévias preservadas. Nenhum runtime/schema/migration modificado; sem commit, merge ou push. Resultados da seção 8 são históricos da revisão anterior.

## 10. Preparação do ambiente local e verificação MCP (2026-10-19)

Esta seção atualiza a disponibilidade do ambiente; os resultados e indisponibilidades das seções anteriores são históricos. Implementação de REM-001E/REM-001D/WP-002 continua sem autorização.

- Pedido explícito do Thyago nesta conversa: preparar um container exclusivo para o Fechou e verificar disponibilidade Supabase via MCP. Opção mantida: Supabase como PostgreSQL remoto e autenticação própria; Docker somente para ambiente local.
- Instância criada: `fechou-integration-postgres-1`, PostgreSQL 16.15, `127.0.0.1:55433`, banco/usuário `fechou_test`, schema `public`, volume `fechou-integration_test_data`. Flowt em 55432 permaneceu com o mesmo ID e saudável.
- `compose.yaml` é a definição principal; `docker-compose.postgres.yml` apenas inclui a configuração para compatibilidade. `.env.integration.local` tem segredos locais aleatórios, está ignorado e o `.env` remoto foi preservado.
- `scripts/local-postgres.mjs` confere URLs, labels, porta, saúde, banco, usuário e identificador real do cluster PostgreSQL antes de migrations/testes. URLs remotas herdadas são sobrescritas no comando local. O runner de CI rejeita destino remoto e execução fora do GitHub Actions.
- Aplicadas somente as cinco migrations já versionadas. `db:integration:status`: schema atualizado. `test:integration`: 1 suíte / 3 testes PASS, nenhum SKIP. Isso comprova a base atual, não os critérios futuros da Outbox.
- MCP Supabase: projeto Fechou `ogshitnxqtehxopqzqez`, região `sa-east-1`, status `INACTIVE`; SQL somente leitura terminou em timeout. Não houve reativação, migration ou qualquer alteração remota. O metadata remoto informa PostgreSQL major 17; local/CI usam major 16, portanto isso não prova paridade completa com o ambiente hospedado.
- Comandos e limites: [Local-Database.md](../Local-Database.md). `db:integration:down` apenas para o container, mantendo dados. Não houve limpeza de volume, commit, merge ou push nesta preparação.


## Aceite WP-002 na worktree exclusiva

- Seis rotas existentes financeiras (incluindo profissional/me) delegam à fachada; três rotas previstas adicionadas (estorno/despesa/fechamento-caixa). Allowlist: 30; exceção transacional restante: auth/register.
- Motor canônico em modules/financeiro/domain, compatibilidade no caminho antigo; calcFatias e testes do motor paralelo removidos conforme plano, casos migrados ao motor ativo.
- EC-WP2-01..07: `tests/integration/financial.test.ts`, 8 testes PostgreSQL reais, incluindo duas variantes de sublocação, parceria/assistente/gorjeta, concorrência de fechamento/repasse, duplo estorno e data civil UTC.
- Gates: suíte completa 332 PASS, zero SKIP; TypeScript/lint PASS; arquitetura 13 PASS e diff-check PASS. Novos produtores financeiros persistem evento/recibo junto ao negócio; E-08P financeiro com rota real testado. Escopo de prova pública aguarda WP-003.


## Aceite WP-003 na worktree exclusiva

- Agenda migrada e 13 imports diretos removidos após delegação real: allowlist 17, auth/register ainda exceção única. Catálogo público e disponibilidade canônicos; aliases de cancelar/reagendar compartilham use case. Link pessoal corrigido com /agendar.
- `tests/integration/agenda.test.ts`: 15 casos reais (inclui parametrizações). E-08P/E-09/E-14 públicos: identidade pública assinada (não sessão), grant de gerenciamento com tenant/reserva/ator, expiração e vínculo persistido publicActorId; revalidação inclusive de recibos de criação e reagendamento. operationId nunca autentica. Cookie de criação HttpOnly; grant distinto de session/invite.
- Testes de mutação de agenda antes baseados em mocks foram migrados para PostgreSQL, mantendo cenários de cliente tenant, data inválida, conflitos de duração, status concorrente e adicionais. Provas de leitura continuam unitárias. Resultado completo: 327 PASS antes do último ajuste de catálogo; integração atual 39 PASS/zero SKIP; arquitetura 13, TypeScript/lint PASS.
- Nenhum envio ou integração externa foi conectado. Revogação usa invalidação do vínculo público; não há nova conta/sessão pública.

- Verificação de migration/reprodução: removidas apenas linhas finais vazias dos SQLs gerados das waves 2/3 antes do aceite de diff-check. Para não editar checksums de migrations já aplicadas, o banco próprio anterior foi preservado como `fechou_waves_before_whitespace`; novo `fechou_waves` criado no mesmo cluster exclusivo e todas as oito migrations reaplicadas. Suíte completa no banco novo: 327 PASS, zero SKIP. Nenhum container/volume alheio alterado.


## Aceite WP-004 na worktree exclusiva

- Identidade/catálogo migrados com domínio, ports e use cases; rotas finas preservam autenticação própria bcrypt/JWT/cookie. Login exige profissional ativa e do mesmo salão. Convites emitidos com purpose invite e 48h conforme DEC-023; aceite concorrente protegido por Serializable e unicidade salonId/profissionalId.
- Upsell valida serviço e adicional ativos no mesmo salão dentro da transação. Réguas validam tolerância 0,01 e persistem basis points; exclusão lógica preservada. Configuração valida expediente inteiro e ordenado.
- `tests/integration/identity-catalog.test.ts`: 8 PASS PostgreSQL; EC-WP4-01..05, registro/cookie/hash, aceite simultâneo, tenant e soft-delete. Suíte completa 335 PASS, nenhum SKIP; TypeScript/lint PASS; arquitetura 13 PASS. Allowlist 2 (clientes); exceções Serializable zero.
- CI recebeu apenas segredo fictício de teste de comprimento suficiente para os novos tokens públicos; nenhum segredo real versionado.


## Aceite WP-005 na worktree exclusiva

- RetentionPolicy implementada com visitas finalizadas, média/clamp 7..180, fallback 60, telefone, futuro ativo, opt-out e cooldown por histórico real ENVIADO. Fila por atraso relativo e histórico em UTC; clientes técnicos de bloqueio excluídos.
- Dependência reconciliada: schema MensagemDisparo/CampanhaComunicacao antecipado somente para permitir a leitura real de cooldown da WP-005; worker/gateway/integrações permanecem WP-006. Retenção usa nomes canônicos do WORK-PACKAGES (cicloRetornoPadraoDias, cooldownPromoDias, reativacaoAuto).
- EC-WP5-01..05: 7 testes puros e três PostgreSQL com tenant/ownership/histórico/opt-out. Suíte completa 345 PASS, zero SKIP; arquitetura 13, TypeScript/lint/diff-check PASS. Allowlists: zero (health continua infra).
- Projeto Vitest postgres executa arquivos sequencialmente para evitar que limpeza de fixtures independentes produza conflitos de SSI fora dos cenários. Concorrência explícita dentro dos testes continua ativa e comprovada.

## Aceite WP-006 e fechamento das waves

- Consumidor usa `OutboxConsumption` com `SKIP LOCKED`, lease, fencing e retries limitados; eventos duráveis permanecem na Outbox. Planejamento da mensagem e marcação do consumo são atômicos; envio ocorre depois do commit.
- Quatro hooks de agenda/financeiro materializam mensagens, além de lembretes idempotentes pela ocorrência fonte. Mensagens antigas/superadas são suprimidas no consumidor com motivo; sem TTL universal.
- `tests/integration/comunicacao.test.ts`: 11 casos PostgreSQL com HTTP local, incluindo campanhas concorrentes, dois workers, queda/recovery, fencing, retry/backoff, timeout incerto e não reversão. `MessagePolicy.test.ts`: 4 casos puros; `ComunicacaoWorker.test.ts` verifica varredura em batches, limite por salão e isolamento de falha.
- CRM `/clientes` oferece fila, campanhas, mensagens, opt-out, links manuais e processamento. O resumo diário/mensal aparece em `/financeiro` e `/dashboard`; smoke browser local verificou abas e páginas. `npm run build` prepara standalone mesmo sem pasta `public/`.
- Os endpoints de processamento são manuais/autenticados para gestor; o worker recorrente está disponível em `npm run worker:communication` com período configurável. Nenhum daemon/cron foi iniciado ou instalado porque a autorização não inclui deploy. `FECHOU_WEBHOOK_DELIVERY_ENABLED` não foi habilitado; nenhum envio real foi feito.
- O servidor local de smoke foi parado. O PostgreSQL descartável próprio continua disponível na porta 55434 para retomada; containers de Flowt/Fechou em 55432/55433 permaneceram intocados. Código, UI e reconciliação documental foram commitados nesta branch isolada, sem merge ou push.
