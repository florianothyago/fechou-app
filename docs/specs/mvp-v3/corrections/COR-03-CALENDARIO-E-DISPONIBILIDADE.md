---
title: COR-03 - Calendário e disponibilidade
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# COR-03 — Calendário e disponibilidade

> **Objetivo deste documento:** fechar lacunas de datas e disponibilidade nas operações já contratadas, preservando a distinção entre hora civil do atendimento e instante do movimento.

Execução: Lote 1, frente B. Dono de hora civil/disponibilidade; corte financeiro é implementado por COR-02 e validado em conjunto em TMP-07. Modelo das frentes: GPT-6.1 Terra, raciocínio alto. [Responsabilidades e integração](EXECUTION-BATCHES.md).

## Contratos e caminhos

[Regras comuns](README.md), [CORE-02](../core/CORE-02-TEMPO-E-CAIXA.md), [BE-02](../backend/BE-02-AGENDA-E-BALCAO.md), [BE-03](../backend/BE-03-RESERVA-PUBLICA.md) e decisões de fuso/antecedência em [DECISIONS](../DECISIONS.md). Usar `Salon.timeZone`; não somar offset fixo nem inferir fuso do navegador. Não reabrir D-01/D-02, já decididas nas atualizações posteriores.

Áreas: `src/shared/civil-time/`, `src/modules/agenda/application/queries/disponibilidade-v3.ts`, `src/modules/agenda/infrastructure/PrismaDisponibilidadeV3.ts`, consultas de agenda e cortes em `src/modules/financeiro/`. Consumidores de comunicação só para o cálculo de ocorrência/expiração; envio externo continua fora desta spec.

## Casos e aceite

| ID | Caso | Resultado exigido |
| --- | --- | --- |
| TMP-01 | Mesmo instante em dois salões com fusos diferentes | Hoje e período vêm do respectivo salão; agenda conserva hora civil |
| TMP-02 | Meia-noite, fim de mês/ano e fevereiro bissexto | Inclusão/exclusão correta nas bordas; data impossível recusada |
| TMP-03 | Feriado fechado/parcial, férias e escala individual | Sem vaga fora da interseção permitida; duração de adicionais respeitada |
| TMP-04 | Antecedência/janela e prazo do link: antes, exatamente no limite e depois | Comparador vigente explicitado no teste; sem criar nova tolerância |
| TMP-05 | Remarcação e duas reservas disputando a mesma vaga | Sem sobreposição confirmada; perdedora sem efeitos parciais |
| TMP-06 | Fuso IANA com hora inexistente/ambígua em mudança de offset | Aplicar comportamento já contratado; lacuna de política é bloqueio, não conversão por palpite |
| TMP-07 | Atendimento em um mês, pagamento em outro; caixa após corte | Competência pelo atendimento e recebimento pelo instante correto; conciliar SQL |
| TMP-08 | Oferta exclusiva da lista de espera, validade e expiração | Prazo físico preservado; outra cliente não ocupa reserva válida; expiração libera conforme contrato |

Usar relógio controlado para bordas, com fixtures independentes e consultas HTTP/SQL reais para TMP-05/07/08. A indisponibilidade por envio externo desligado permanece registrada em WA-PILOT; teste de expiração não prova aviso à cliente.

Testes-base: `src/shared/civil-time/iana-time-v3.test.ts`, `tests/agenda-timezone.test.ts`, `tests/civil-context.test.ts`, `tests/agenda-disponibilidade.test.ts`, `tests/agenda-disponibilidade-api.test.ts`, `tests/financial-cutoff-v3.test.ts` e `tests/integration/agenda.test.ts`.

Saída: TMP-01..08 mapeados para evidência ou bloqueio específico; correções só para divergências demonstradas. Não migrar nem reinterpretar dados históricos sem contrato e destino aprovados.

## Precisão recomendada pela revisão QA

Origem: [diagnóstico independente](../../../quality/QA-COVERAGE-2026-11-06.md), QA-06, QA-07 e QA-11. Recomendações que orientaram as provas do lote1; resultados e limites no relatório abaixo.

TMP-07 deve separar mês do atendimento e do pagamento, com antes/exato/depois do corte. TMP-08 precisa de disputa real oferta × terceira cliente × expiração no PostgreSQL. O E2E AUD-CLIENTE atual cria e resume a reserva, mas não prova gestão pelo link: acrescentar novo contexto, remarcação/cancelamento, recarga com asserção e conferência HTTP/SQL nas bordas de TMP-04/05.

## Execução de 2026-11-07

Provas por TMP-01..08 no [relatório](../../../quality/COR-LOTE-1-2026-11-06.md). TMP-03 ganhou caso HTTP/PostgreSQL real: serviço60+adicional30 altera vagas, reserva pública persiste o adicional e SQL independente confirma fim11:30; consulta posterior impede sobreposição às11:00. Duração deriva das relações vigentes; não é snapshot imutável. Casos de prazo, concorrência, corte e processador da espera preservados. Integração130 PASS; Chromium15 PASS/5 FAIL, com o novo fluxo público PASS e as cinco reprovações em COR-01/06/07. Revisão separada sem bloqueante; aceite técnico local desta COR concluído, sem inferir aceite global do MVP.
