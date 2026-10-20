---
title: Fechou - PostgreSQL local de integracao
updated: 2026-10-19
status: current
knowledge_kind: fact
project: Fechou
---

# PostgreSQL local de integração

> **Objetivo:** Executar as migrations existentes e os testes PostgreSQL do Fechou em instância exclusiva, com destino conferido antes de qualquer escrita.

## Topologia

- Supabase continua como provedor remoto de PostgreSQL; autenticação continua própria (bcrypt/JWT/cookie). A preparação local não muda essa decisão.
- Compose project: `fechou-integration`; serviço: `postgres`; banco/usuário: `fechou_test`; schema: `public`.
- Acesso: `127.0.0.1:55433`; imagem PostgreSQL 16, alinhada ao major do CI.
- Container: `fechou-integration-postgres-1`; volume exclusivo: `fechou-integration_test_data`.
- O Flowt usa outro container em `127.0.0.1:55432`. Não usar sua instância nos testes do Fechou.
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

O job PostgreSQL do GitHub Actions usa seu próprio serviço descartável na porta 5432. Executa `npm run test:integration:ci`, que exige GitHub Actions, valida URLs/identidade PostgreSQL e não usa o container local. O comando local `test:integration` sempre exige a instância Fechou em 55433.

## Limites

As cinco migrations existentes preparam a base atual. Nenhuma tabela da REM-001E é criada por essa preparação. Os três testes atuais cobrem persistência monetária, dados de agendamento e constraint de preço negativo; não comprovam atomicidade/concorrência da futura Outbox.

Em 2026-10-19, o MCP Supabase identificou o projeto Fechou como `INACTIVE`; uma consulta somente leitura terminou em timeout. O projeto remoto não foi reativado nem modificado. Isso não determina sozinho o motivo da indisponibilidade ou a integridade dos dados remotos.
