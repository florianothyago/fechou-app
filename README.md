# Fechou

Aplicação de agenda e gestão financeira para salões, com gestão, portal profissional e agendamento público. Código, documentação e estado de execução ficam neste repositório.

## Retomada por outro agente

1. Leia [AGENTS.md](AGENTS.md).
2. Leia [estado atual](docs/execution/STATE.md) e o [último handoff](docs/execution/HANDOFF.md).
3. Consulte o [índice](docs/INDEX.md), os [contratos das waves](docs/execution/WORK-PACKAGES.md) e as [pendências da auditoria](docs/execution/AUDIT-2026-10-19.md).
4. Consulte o [plano pós-auditoria](docs/execution/PLANO-IMPLEMENTACAO-POS-AUDITORIA.md): as waves estão implementadas; as melhorias IMP-01..12 têm estados próprios.

`src/shared/` e os seis módulos em `src/modules/` estão implementados, com fachadas, domínio, aplicação e infraestrutura. A migração estrutural cumpriu os gates das waves; contratos genéricos, responsabilidades ainda na infraestrutura e UI concentrada continuam como pontos de acabamento. IMP-10/11 têm uma primeira fatia E2E/autenticação entregue; isso não conclui as 12 specs nem comprova produção.

A consolidação local na `main` foi autorizada em 2026-10-20. O diretório principal é `Fechou/app`; `Fechou/docs` aponta para seu `docs/`. Confira `git branch --show-current`, `git log -3 --oneline` e `git status` ao retomar. Mudanças futuras usam branch própria; não editar diretamente na `main`.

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

O runner de integração desta versão usa exclusivamente `127.0.0.1:55434/fechou_waves`; o harness E2E usa `127.0.0.1:55435/fechou_e2e`. A instância anterior 55433 foi preservada e não é destino dos runners atuais. Inicie com `npm run db:integration:up`, aplique a base existente com `npm run db:integration:migrate` e teste com `npm run test:integration`. O runner confere a identidade do destino antes de escrever; veja [Local-Database.md](docs/Local-Database.md) e [Testing.md](docs/Testing.md). Migrations e deploy têm autorização separada; não fazem parte da retomada automática.

O harness E2E já está disponível: `npm run db:e2e:verify` e `npm run test:e2e` (quatro testes iniciais; demais jornadas pendentes). A suíte inclui build e migrations existentes no banco E2E exclusivo. Não iniciar ambiente ou aplicar migrations sem destino autorizado e verificado. Segredos locais não acompanham o merge; um `.env.integration.local` antigo pode pertencer à instância 55433 e não deve ser reutilizado para 55434.

## Documentação e privacidade

- [Arquitetura](docs/Architecture.md), [estado factual](docs/Current-State.md), [decisões](docs/adr/README.md), [PRD](docs/product/PRD.md) e [regras de negócio](docs/product/Business-Rules.md).
- [Governança da documentação](docs/Documentation-Model.md) e [política de versionamento](docs/Repository-Privacy.md).
- As referências de produto importadas preservam seu status histórico e proveniência em `docs/product/reference/`. Não são nova aprovação de produto nem prova de implementação.
- O Brain é contexto complementar. Um checkout deste repositório contém o necessário para retomar o desenvolvimento.
- `scripts/bootstrap.sql` é legado, diverge das migrations atuais e não deve ser executado para provisionar o banco.
