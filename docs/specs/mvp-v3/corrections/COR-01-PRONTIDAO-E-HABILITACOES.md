---
title: COR-01 - Prontidão e habilitações
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# COR-01 — Prontidão e habilitações

> **Objetivo deste documento:** resolver AUD-02 sem anunciar reserva pública pronta quando falta o vínculo entre serviço e profissional.

Execução: Lote 2, frente de prontidão, após as duas decisões abaixo. A definição pode avançar durante o lote 1; alterações na disponibilidade são coordenadas com COR-03. Modelo das frentes: GPT-6.1 Terra, raciocínio alto. [Responsabilidades e integração](EXECUTION-BATCHES.md).

## Fontes e estado observado

Aplicam-se as [regras comuns](README.md), [CORE-01 CID-D](../core/CORE-01-IDENTIDADE-E-PRONTIDAO.md), [BE-03](../backend/BE-03-RESERVA-PUBLICA.md) e [UI-01](../ui/UI-01-CONTA-ONBOARDING-E-CATALOGO.md). O backend atual conta profissionais, serviços, réguas e horários separadamente; a disponibilidade pública exige `ProfissionalServico`. A auditoria encontrou `completo=true` e nenhum vínculo para os serviços criados.

## Decisões aprovadas em 2026-11-07

[Registro de aprovação](../DECISIONS.md#aprovação-de-2026-11-07--habilitações-prontidão-e-sessões). A gestora seleciona explicitamente os serviços por profissional no passo de equipe e pode editar depois; não vincular automaticamente toda equipe. Prontidão global exige ao menos um caminho válido de reserva, com pendências dos demais serviços e sem oferecê-los antes da configuração. Agenda lotada não invalida configuração.

Reutilizar cadastro de habilitações existente e derivar prontidão no servidor, considerando entidades ativas, mesmo salão e regras aplicáveis. Exceção de sublocada preservada. Sem novo schema presumido. Respostas fechadas; tarefa pronta para implementação e provas PR-01..06.

## Escopo e caminhos

- Revisar a derivação em `src/modules/identidade/infrastructure/PrismaIdentidadeRepository.ts` e o tipo em `src/modules/identidade/application/ports/IdentidadeResults.ts`.
- Integrar catálogo e agenda pelas fachadas, preservando relações do mesmo salão, entidades ativas, regras de comissão aplicáveis, `geraFinanceiro`, expediente e fuso válido.
- Conferir `src/modules/catalogo/infrastructure/actions/profissionais.ts`, `src/modules/agenda/infrastructure/PrismaDisponibilidadeV3.ts` e `src/app/api/onboarding/status/route.ts`.
- Ajustar somente o consumo necessário em `src/features/onboarding/onboarding-gestora.tsx` e seu client para salvar a escolha e apresentar a pendência. Redesenho de passos fica em COR-07.
- Alinhar o DTO documentado com os códigos reais: hoje há `SCHEDULE` no runtime e `BUSINESS_HOURS` no contrato. Preservar compatibilidade explicitamente ao resolver a divergência.

## Casos e aceite

| ID | Caso | Resultado exigido |
| --- | --- | --- |
| PR-01 | Serviço ativo sem profissional habilitada | Não anunciar o serviço como reservável; pendência explícita |
| PR-02 | Profissional/serviço inativo ou de outro salão | Vínculo não satisfaz prontidão nem disponibilidade; escrita cruzada recusada |
| PR-03 | Serviço comissionado sem regra; sublocada | Aplicar a regra vigente sem exigir régua artificial da exceção |
| PR-04 | Salvar, recarregar e repetir configuração | Estado derivado do servidor; sem duplicar profissional, serviço ou vínculo |
| PR-05 | Salão novo, habilitação válida, dia futuro aberto e livre | Vitrine mostra executora, disponibilidade oferece horário e reserva persiste |
| PR-06 | Configuração válida com agenda temporariamente lotada | Não perder habilitação nem fabricar vaga; diferenciar lotação de configuração |

Testes-base: `src/modules/identidade/infrastructure/__tests__/onboarding-time-zone.test.ts`, `src/features/onboarding/__tests__/onboarding-v3.test.tsx`, `tests/integration/identity-catalog.test.ts` e `tests/e2e/auditoria-mvp.spec.ts` (AUD-NOVO-SALAO). Provar PR-05 com HTTP real e consulta independente do vínculo/reserva no PostgreSQL.

Saída: contrato atualizado, habilitações comprovadas e detector de AUD-02 aprovado. Decisões fechadas em2026-11-07; conclusão depende da implementação e das provas. Sem alteração de schema presumida.

## Precisão recomendada pela revisão QA

Origem: [diagnóstico independente](../../../quality/QA-COVERAGE-2026-11-06.md), QA-02 e QA-10. Recomendações desta COR continuam pendentes; complementos QAX têm evidência própria no README.

O teste unitário de fuso usa contagens simuladas e não prova os vínculos. PR-05 precisa partir do onboarding real, sem habilitações inseridas diretamente na fixture. PR-02 cobre entidades inativas; preservação de histórico e corrida de inativação continuam como complemento detalhado em QAX-02 (ver README).
