---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# CI por fronteira e comportamento

Comandos reproduzíveis: `npm run check:plan`, `npm run check:arch`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run test:integration:ci` (somente no destino CI validado pelo runner), `npm run test:e2e` (somente no ambiente descartável guardado).

O workflow executa em PR e push na main. Cinco jobs independentes permitem localizar a origem da falha sem aguardar tudo em sequência:

| Job | Evidência | Onde ajustar |
| --- | --- | --- |
| Specs and dependency graph | DAG, specs/links, estados e ownership do primeiro lote | WORK-QUEUE.json, specs e dependências |
| Architecture rules and diagnostics | Regras ARCH-001..007 e testes negativos | Summary do Actions, annotation do arquivo e artifact architecture-report |
| quality | Lint, tipos, testes unitários e build | Erro do compilador/linter/teste |
| integration | Migrações e contratos reais PostgreSQL 16 | Teste de comportamento/persistência/tenant/transação |
| Browser journeys with disposable PostgreSQL | Oito cenários E2E (4 auth/tenant/acessibilidade, 2 recuperação de fechamento, 1 matriz financeira de fechamento, 1 recuperação de repasse, com SQL); build e banco isolado | Artifact browser-test-report e trace da falha |

`check:arch` executa os próprios testes de arquitetura, sem duplicar a implementação dos validadores. Falha se o processo quebra, relatório falta, regra ARCH-001..007 some ou qualquer teste é ignorado/falha. Gera `artifacts/architecture/report.json` e `summary.md`; no GitHub também publica o resumo e annotations. Não aceita relatório verde de execução anterior. Artifacts retidos por sete dias.

| Regra | Fronteira protegida |
| --- | --- |
| ARCH-001 | Pureza do domínio: sem Prisma, Next, React ou infraestrutura/aplicação |
| ARCH-002 | Aplicação/ports tipados sem banco, Prisma, framework ou infraestrutura; inclui shared/application |
| ARCH-003 | Seis módulos canônicos, import entre módulos por fachada, fachada sem reexport de infra; features sem importar servidor |
| ARCH-004 | Routes sem persistência ou import de camada interna; exceções legadas não podem crescer |
| ARCH-005 | Transação Serializable e uso do runner exigido nos módulos |
| ARCH-006 | Routes privadas usam contexto do middleware; repositories referenciam salonId |
| ARCH-007 | Adaptadores de infraestrutura dos 6 módulos não importam nem executam motores de cálculo, elegibilidade ou máquina de estados |

Um import inválido gera regra + path + módulo no diagnóstico. Corrigir a dependência na camada certa e repetir o gate; não adicionar allowlist para conseguir verde. A sonda de integração do reporter foi executada com uma violação temporária real e removida após comprovar exit1 e annotation do arquivo infrator.

Essas verificações são estáticas. Referenciar salonId não comprova que toda consulta está isolada; ausência de import proibido não comprova separação completa das regras de negócio. Autorização, centavos, replay, atomicidade e concorrência precisam dos testes de comportamento/PG e revisão. Oito cenários E2E não equivalem às doze jornadas planejadas. Proteção da branch/required checks não foi configurada nesta rodada; ter workflow não impede, por si, merge manual de CI vermelho.
