---
title: Fechou - Revisão da organização de pastas
date: 2026-10-26
status: verified
project: Fechou
knowledge_kind: fact
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Revisão da organização de pastas — 2026-10-26

Revisão realizada no checkout `/Users/thyago/Documents/Projects/Fechou/app` para o commit/merge/push solicitado por Thyago. A estrutura foi conferida no filesystem e pelos testes de arquitetura, sem apagar worktrees ou remover compatibilidade usada por consumidores existentes.

| Caminho | Verificação |
| --- | --- |
| `src/modules/{agenda,catalogo,clientes,comunicacao,financeiro,identidade}` | Exatamente os seis módulos canônicos; cada um possui `domain`, `application/ports`, `application/use-cases`, `infrastructure` e `index.ts` |
| `src/modules/agenda/application/queries` | Oito consultas de negócio e helper de resultado; leitura depende de port e não importa banco/infraestrutura |
| `src/modules/agenda/infrastructure/PrismaAgendaReadRepository.ts` | Adaptador Prisma das leituras; diretório antigo de queries na infraestrutura removido |
| `src/modules/catalogo/application` | Contratos/DTOs e 20 operações explícitas; sem despachante HTTP genérico |
| `src/shared` | Fundação transversal de banco, transações, tempo, erros, eventos e HTTP |
| `src/app/api` | Adaptadores HTTP usam fachadas; allowlists de banco direto e transações legadas vazias; health é exceção de infraestrutura documentada |
| `src/app` e `src/components` | Rotas e apresentação Next.js; páginas extensas ainda não foram decompostas por jornada |
| `src/lib` e `src/domain` | Contêm compatibilidade e utilitários existentes. `db`, `prisma-retry`, `agenda-time`, `calcDisponibilidade`, status e motor financeiro reexportam implementações canônicas; não são segunda implementação |
| `docs`, `prisma`, `scripts`, `tests` | Documentação, schema/migrations, ferramentas e testes versionados no mesmo repositório |
| `Fechou/docs`, `Fechou/scripts` | Symlinks locais apontam para `app/docs` e `app/scripts`; mantidos, sem duplicar arquivos ou criar outro repositório |
| `Fechou/worktrees/*` | Checkouts auxiliares preservados; não integram a estrutura de código da aplicação |

## Evidências e limites

- `npm run test:arch`: 17 PASS; verifica pureza das camadas, fronteiras entre módulos, ports sem any/HTTP/Prisma, uso de fachadas e transações.
- Suíte completa reexecutada antes da integração: 375 PASS / 0 SKIP, incluindo 61 PostgreSQL no alvo local 55435 verificado; TypeScript PASS.
- Revisão dos caminhos de saída e comparação com segredos locais não encontrou artefatos privados/build ou segredos locais na publicação proposta; valores não foram impressos.
- O GitHub confirma repositório privado e branch padrão `main`. O remoto estava 18 commits atrás da main local consolidada; publicação inclui esse histórico e o acabamento atual. Sem force-push.
- Não há homepage nem registros de deployment no GitHub consultado. Push não é tratado como prova de deploy. O preview local usa o runner E2E e banco descartável, com gateway externo desligado.

A organização das pastas atende à estrutura modular documentada. Isso não equivale a separação completa de todas as responsabilidades: orquestração de comandos nos repositórios e decomposição das telas continuam registradas como refinamentos no [relatório arquitetural](ARCHITECTURE-COMPLETION-2026-10-26.md).
