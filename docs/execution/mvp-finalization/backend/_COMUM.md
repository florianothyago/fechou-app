# Regras comuns das specs de backend v3

Vale para BE-01..06 e INT-01. Executor padrão: **Codex GPT Terra 6.1, esforço alto**, orquestrado pelo Opus 5.5 ([DISPATCH](../DISPATCH.md) § Roteamento v3).

- **Arquitetura:** monolito modular `DEC-024`; domínio puro, casos de uso com portas, `Prisma*Repository` com `salonId` e `withSerializableTx` onde há concorrência; rotas finas delegando à fachada do módulo (`ARCH-001..006`).
- **Contratos:** só os de [API-CONTRACTS](../API-CONTRACTS.md) § v3. Faltou campo ou rota? Parar e reportar ao orquestrador; não inventar.
- **Next 16:** ler [next-16](../ui/stack/next-16.md) antes de tocar rota; APIs de requisição só assíncronas.
- **Schema:** cada marco começa por `M?.BE-SCHEMA`, uma migração aditiva única com os campos do marco (listados em `docs/modules/*.md` § Extensão v3); as demais tarefas do marco **não** tocam `prisma/schema.prisma`. Dado legado preservado; nunca rodar contra banco remoto.
- **Projeção por papel** (`DEC-027`) em toda leitura com dinheiro; testar as chaves ausentes para `profissional` e `recepcionista`.
- **Eventos:** toda mutação que muda tela grava evento na outbox na mesma transação (lista em [dados-ao-vivo](../ui/stack/dados-ao-vivo.md)).
- **Testes (modo econômico):** por tarefa, só o teste focal (`npx vitest run <arquivo> --reporter=dot`) e `npx tsc --noEmit`; suíte completa, `npm run test:arch`, PostgreSQL e E2E no fechamento do marco pelo orquestrador.
- **Proibido:** commit/merge/push sem o orquestrador; envio real de mensagem; segredo em código, log ou relatório; dados reais de clientes.
- **Handoff:** formato do [DISPATCH](../DISPATCH.md) § Handoff do executor, com AC → teste → resultado.
