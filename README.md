# Fechou

Aplicação de agenda e gestão financeira para salões, com gestão, portal profissional e agendamento público. Código, documentação e estado de execução ficam neste repositório.

## Retomada por outro agente

1. Leia [AGENTS.md](AGENTS.md).
2. Leia [estado atual](docs/execution/STATE.md) e o [último handoff](docs/execution/HANDOFF.md).
3. Consulte o [índice](docs/INDEX.md), os [contratos das waves](docs/execution/WORK-PACKAGES.md) e as [pendências da auditoria](docs/execution/AUDIT-2026-10-19.md).
4. Aplique primeiro o prompt de ajustes que o Thyago já preparou. Seu conteúdo ainda não foi fornecido nesta sessão; não iniciar automaticamente a Wave 2.

`src/shared/` está implementado. A migração para os seis subdomínios em `src/modules/` ainda não começou. PASS local não significa validação em produção.

## Desenvolvimento e verificação

Use as dependências de `package-lock.json` e configure um ambiente local a partir de `.env.example`. Credenciais reais ficam fora do Git.

```sh
npm ci
npm run db:generate
npm run test:arch
npm test
npx tsc --noEmit --incremental false
npm run lint
npm run build
```

O PostgreSQL local exclusivo usa a porta 55433. Inicie com `npm run db:integration:up`, aplique a base existente com `npm run db:integration:migrate` e teste com `npm run test:integration`. O runner confere a identidade do destino antes de escrever; veja [Local-Database.md](docs/Local-Database.md) e [Testing.md](docs/Testing.md). Migrations e deploy têm autorização separada; não fazem parte da retomada automática.

## Documentação e privacidade

- [Arquitetura](docs/Architecture.md), [estado factual](docs/Current-State.md), [decisões](docs/adr/README.md), [PRD](docs/product/PRD.md) e [regras de negócio](docs/product/Business-Rules.md).
- [Governança da documentação](docs/Documentation-Model.md) e [política de versionamento](docs/Repository-Privacy.md).
- As referências de produto importadas preservam seu status histórico e proveniência em `docs/product/reference/`. Não são nova aprovação de produto nem prova de implementação.
- O Brain é contexto complementar. Um checkout deste repositório contém o necessário para retomar o desenvolvimento.
- `scripts/bootstrap.sql` é legado, diverge das migrations atuais e não deve ser executado para provisionar o banco.
