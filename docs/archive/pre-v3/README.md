# Referências aposentadas antes da limpeza de 2026-11-05

Estes arquivos preservam conteúdo histórico e não participam da execução:

- `bootstrap.sql.txt`: schema legado divergente. Provisionamento usa exclusivamente `prisma/migrations/` pelos runners de banco.
- `seed-demo.ts.txt`: versão antiga, divergente da carga usada pelo comando `npm run db:seed:demo` (`scripts/seed-demo.cjs`). Não regenerar o `.cjs` a partir dela.
- `crm-workspace.tsx.txt`: implementação antiga sem importadores em `src/` ou `tests/`; a jornada atual fica em `src/features/crm/`.
- `result.json`: resultado de um pacote antigo, não descreve o estado atual.

As extensões `.txt` impedem que referências aposentadas entrem na checagem de tipos/lint como código de execução. O histórico Git preserva seus caminhos originais.
