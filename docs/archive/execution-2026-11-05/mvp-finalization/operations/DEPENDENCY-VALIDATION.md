---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../../execution/README.md).

# DEP-B — Validação de Instalação de Dependências

**Data:** 2026-10-27 · **Escopo:** apenas instalação/CLI Prisma em diretórios descartáveis (`/tmp/depb/{lockchk,real,omit}`). Sem Postgres, E2E, build, rede remota de app ou env real. O repositório não foi alterado além deste arquivo.

## Entradas (digest SHA-256)
- `package.json`: `27099a20c7d753855acae58aabd1dd58aef2cacf9dc5dd3fa83c0033b7afe99c`
- `package-lock.json`: `b43c909aea9efe07d5cddbdc4ea0c82187e53649b2dd961e2716b42757593686` (inalterado após todos os dry runs)
- `prisma` em `dependencies` (`^6.11.1`); override `deepmerge-ts` `^8.0.2`.

## Versões
npm 11.16.0 (local), npm 10.9.9 (`npm exec --package=npm@10.9.9`), Node 26.3.0 (local), Node 22.23.4 (`npm exec --package=node@22`).

## Resultados
| # | Verificação | Resultado |
| - | --- | --- |
| 1 | `npm install --package-lock-only --dry-run --ignore-scripts` npm 11 | exit 0, "up to date"; lock sem mudança |
| 2 | Mesmo comando npm 10.9.9 | exit 0, "up to date"; lock sem mudança |
| 3 | `npm ci --dry-run` npm 11 / npm 10 | exit 0 ambos (772 / 891 pacotes simulados) |
| 4 | **Instalação real** `npm ci --ignore-scripts` npm 10.9.9 | exit 0, 778 pacotes, 5s; só warnings de deprecated (`@types/bcryptjs`, `recharts@2`) |
| 5 | `npm ls`: `prisma`/`@prisma/client`/`@prisma/config` | todos 6.19.3; `deepmerge-ts@8.0.2 overridden` (override efetivo) |
| 6 | `prisma --version` (real, Node 26) | exit 0, 6.19.3, engines darwin-arm64 presentes |
| 7 | `prisma generate` (schema copiado, `DATABASE_URL` fictícia, sem conexão) | exit 0, Client v6.19.3 gerado |
| 8 | **`npm ci --omit=dev --ignore-scripts`** npm 10.9.9 | exit 0, 357 pacotes; `node_modules/.bin/prisma` presente; `vitest` ausente (dev omitido) |
| 9 | omit=dev: `prisma migrate deploy --help` | exit 0, comando existe (sem DB) |
| 10 | omit=dev: `prisma generate` | exit 0, Client v6.19.3 |
| 11 | Node 22.23.4: `prisma --version` e `migrate deploy --help` | exit 0 ambos, 6.19.3 |

## Conclusão
O lock é consistente em npm 10.9.9 e npm 11; a instalação real em npm 10 funciona; a CLI Prisma e `migrate deploy` sobrevivem a `--omit=dev` e funcionam em Node 22 e 26.

## Limites
- Itens 1–3 são **dry run** e não substituem a instalação real (itens 4 e 8; só npm 10).
- Instalação real feita com `--ignore-scripts`; scripts de ciclo de vida (`postinstall`) do app não foram exercitados. `generate` foi chamado explicitamente.
- Instalação real e omit=dev só em macOS arm64/Node 26; Node 22 só rodou a CLI Prisma instalada sob Node 26 (sem reinstalar). Linux/container não testado.
- A diferença de contagem do dry run (772 vs 891) entre npm 11 e npm 10 não foi investigada (provável tratamento de opcionais/plataforma).
- `migrate deploy` executado apenas com `--help`; nenhuma migração aplicada. Sem `npm audit` nesta rodada.
- Logs em `/tmp/depb/*.log` (efêmeros).

## Validação do coordenador

- `npm audit --omit=dev --json`: zero achados em produção, inclusive mantendo Prisma CLI em `dependencies` (2026-10-27). Antes: 11 achados conforme DEP-A. Não se obteve esse resultado apenas omitindo a CLI.
- Suíte completa contra PostgreSQL descartável conferido: 582 PASS, 0 SKIP, 74 arquivos; TypeScript PASS; lint sem erros, com um aviso de navegação em config-drawer.tsx.
- Build Next 16.4.3 PASS no runner de navegador. O primeiro browser teve 6 PASS/1 FAIL por fixture no dia civil divergente do default UTC da agenda; revalidação final registrada em EVIDENCE.md.
