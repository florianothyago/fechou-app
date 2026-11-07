---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-10 — E2E reproduzível com banco exclusivo

Estado: especificado; harness não implementado. Prioridade: alta. Dependência: nenhuma para harness; cada jornada depende do pacote que implementa seu comportamento.

## Evidência e decisão técnica

Base `ab3fd16` não tem Playwright Test/configuração/suite E2E versionada. Há 362 testes históricos, incluindo 61 PostgreSQL, e cadastro/login exploratório pela UI. Recomendação: Playwright Test, mantendo agent-browser para exploração. Não trocar integração por navegador nem exigir navegador para cada regra pura.

## Contrato

- Incorporar E2E-01..12 da [spec existente](../SPEC-CIVIL-TIME-E2E.md), sem renumerá-los; cada cenário referencia AC do pacote responsável e vice-versa.
- `playwright.config.ts`, `tests/e2e/`, scripts propostos `test:e2e`, `test:e2e:ui`; dependência dev compatível, versão travada no lockfile usado pelo CI (npm/package-lock atualmente). Não regenerar bun.lock sem necessidade/decisão.
- Projeto/container/banco E2E próprios, binding loopback/porta livre. Antes de migrations/fixtures, conferir URL allowlist, labels, porta e identidade SQL/cluster. Rejeitar remoto, banco de desenvolvimento, banco de outra execução e configurações incompletas. Nunca herdar `.env` remoto como fallback.
- App de teste em porta própria, URL explícita, build identificado e health/readiness com limite. Preview do usuário 3100 e bancos 55432/55433/55434 não são destinos da nova suíte.
- Dois salões isolados por runId, usuários/roles reais e catálogo determinístico; login inicial pela UI. Reutilização de storageState somente após autenticação real, com estado por usuário e artefato ignorado. Logout/login testado sem state fabricado.
- Jornadas principais usam API/Prisma reais; interceptar transporte só para simular queda/atraso de resposta e nunca substituir resultado de negócio por mock. Concorrência com dois contexts, evidência SQL escopada ao runId.
- Clock controlado por injeção de teste restrita ao processo; produção não expõe endpoint de controle/fixtures. Provider local controlado e allowlist exclusivos; gateway real desligado.
- Executar Chromium desktop e viewport móvel nas jornadas críticas. Viewport não prova Safari/iOS físico; documentar cobertura de engine/device. Teclado e acessibilidade IMP-11.
- Esperar por estado/response; sem sleep fixo como sincronização. Dados independentes entre testes. Execução E2E não concorre pelo banco com integração de outra sessão.
- CI com job E2E separado e artefatos privados. Redigir tokens/cookies/PII antes de publicar logs/trace; retenção proposta 7 dias. Se trace não puder ser sanitizado com segurança, mantê-lo privado e publicar só resumo.
- Falha, retry, flakiness e skip aparecem no relatório. Sucesso após retry não apaga a primeira falha. Não reduzir assertions/aumentar timeout só para obter verde.

## Aceite

- AC-10.1: checkout limpo consegue provisionar destino exclusivo e executar E2E-01..12 por comando documentado, sem credencial remota.
- AC-10.2: runner recusa destinos não permitidos ANTES da primeira escrita; fixtures/cleanup só tocam runId próprio; nenhum prune/reset geral.
- AC-10.3: evidências incluem SHA, comando, dependências, versão/identidade de banco, contagens por camada, screenshots sanitizadas e limitações reais.
- AC-10.4: replay/concorrência/rollback consultam PostgreSQL; não há SKIP nos aceites exigidos. Matriz relaciona AC→teste→resultado, sem alegar cobertura só por nome de arquivo.

Read: Testing, runner local, REM-001E e contrato de cada jornada. Write: harness/fixtures/CI/docs/tests; não alterar produção para aceitar bypass público. Limpeza de infraestrutura somente com escopo exato e autorização quando destrutiva. Reversão remove integração de CI se necessário, sem apagar evidência ou enfraquecer testes existentes.
