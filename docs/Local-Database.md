---
title: Fechou - PostgreSQL local de integracao
updated: 2026-10-20
status: current
knowledge_kind: fact
project: Fechou
---

# PostgreSQL local de integração

> **Objetivo:** Executar as migrations existentes e os testes PostgreSQL do Fechou em instância exclusiva, com destino conferido antes de qualquer escrita.

## Topologia

- Supabase continua como provedor remoto de PostgreSQL; autenticação continua própria (bcrypt/JWT/cookie). A preparação local não muda essa decisão.
- Compose project: `fechou-waves-20261019`; serviço: `postgres`; banco/usuário: `fechou_waves`; schema: `public`.
- Acesso: `127.0.0.1:55434`; imagem PostgreSQL 16.15, alinhada ao major do CI.
- Container: `fechou-waves-20261019-postgres-1`; volume exclusivo: `fechou-waves-20261019_test_data`.
- O Flowt usa 55432 e o Fechou anterior usa 55433; ambos foram preservados. O E2E tem projeto `fechou-e2e-20261020`, banco `fechou_e2e` e porta 55435. Não reutilizar a instância de outra sessão.
- O volume guarda somente dados locais descartáveis de teste. Ele persiste ao parar o serviço. Nenhuma limpeza automática de volume faz parte destes comandos.

## Comandos na raiz do repositório

```sh
npm run db:integration:up
npm run db:integration:verify
npm run db:integration:migrate
npm run db:integration:status
npm run test:integration
```

`up` gera `.env.integration.local` com senha e segredo JWT aleatórios, permissão 0600, e sobe somente o serviço deste projeto. Esse arquivo é ignorado pelo Git. O exemplo versionável é `.env.integration.example`.

O runner define explicitamente `DATABASE_URL`, `DIRECT_URL`, JWT e modo de integração para os processos filhos. O `.env` remoto é preservado. A mensagem do Prisma de que carregou `.env` não significa que o destino remoto foi escolhido: as variáveis explícitas têm precedência, e o runner valida a conexão efetiva antes de executar o comando.

Antes de migrations/testes, o runner confere host, porta, banco, schema e usuário, labels do projeto/container, binding apenas em loopback e saúde. Também compara o identificador do cluster PostgreSQL retornado pela conexão TCP com o da instância dentro do container. Somente então executa o subprocesso com as URLs locais explícitas. Não use comandos Prisma soltos com as variáveis remotas para preparar esse ambiente.

Para parar mantendo os dados locais:

```sh
npm run db:integration:down
```

Apesar do nome legado, `down` faz somente `compose stop`; não remove container nem volume. Inicie novamente com `up`. O Docker precisa estar ativo enquanto o banco local estiver em uso.

## CI

O job PostgreSQL do GitHub Actions usa seu próprio serviço descartável na porta 5432. Executa `npm run test:integration:ci`, que exige GitHub Actions, valida URLs/identidade PostgreSQL e não usa o container local. O comando local `test:integration` exige a instância waves em 55434. O harness `test:e2e` usa exclusivamente 55435 e app 3101.

## Limites

A base atual tem 11 migrations e 61 testes PostgreSQL, incluindo Outbox, recibos, financeiro, agenda, identidade/catálogo, clientes e comunicação. Nesta consolidação os 362 testes completos passaram sem SKIP no banco E2E 55435, após verificação explícita de identidade; o runner de integração versionado continua apontando a 55434. Os quatro E2E de navegador passaram em 55435, sequencialmente à suíte. Isso não completa as demais jornadas nem valida produção.

Arquivos `.env.integration.local`/`.env.e2e.local` são privados e próprios de cada worktree. O merge não os transporta. Se a configuração local antiga pertencer a 55433, a validação em 55434 deve falhar; não rodar `up` para tentar trocar credenciais de container existente. Preparar a configuração do destino correto em etapa explícita, sem publicar o segredo.

Registro histórico da preparação inicial: em 2026-10-19, o MCP Supabase identificou o projeto Fechou como `INACTIVE`; uma consulta somente leitura terminou em timeout. O projeto remoto não foi reativado nem modificado. Esse registro não descreve o estado remoto atual; houve autorização posterior de reativação em outra etapa. Nenhum acesso/alteração remota faz parte desta consolidação.
