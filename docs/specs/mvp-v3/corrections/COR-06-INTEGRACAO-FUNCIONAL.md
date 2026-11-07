---
title: COR-06 - Integração funcional das telas
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# COR-06 — Integração funcional das telas

> **Objetivo deste documento:** corrigir os seis achados de consumo de dados e ações sem operação real, após validar os contratos do backend e antes do acabamento visual.

Execução: Lote 3, após COR-01..05: frente A INT-01..03, frente B INT-04, frente C INT-05..06. Protocolo compartilhado de comandos e auditoria E2E têm um único responsável coordenado. Modelo das frentes: GPT-6.1 Terra, raciocínio alto. [Responsabilidades e integração](EXECUTION-BATCHES.md).

## Escopo e fontes

[Regras comuns](README.md), [API-CONTRACTS](../API-CONTRACTS.md), [UI-00A](../ui/UI-00A-COMMAND-INTENT.md), [UI-03](../ui/UI-03-AGENDA-GESTORA-E-DASHBOARD.md), [UI-04](../ui/UI-04-PORTAL-PROFISSIONAL.md) e [UI-05](../ui/UI-05-FECHAMENTO-COMPARTILHADO.md). A ordem de execução vem da fila; não redesenhar telas aqui.

## Entregas e aceite por achado

| ID / achado | Caminhos principais | Comportamento exigido |
| --- | --- | --- |
| INT-01 / AUD-03 | `src/features/inicio/detalhe-atendimento.tsx` | Observação só da fonte autorizada; ausência fica vazia/explicitamente ausente; nenhum texto fictício atribuído à cliente |
| INT-02 / AUD-04 | Mesmo detalhe e client de fechamento | Carregamento, 503 e retentativa explícitos; nunca R$ 170 inventados; recuperar R$ 200 reais da fixture após sucesso |
| INT-03 / AUD-05 | Mesmo detalhe e `src/features/inicio/comandos-agenda.tsx` | Confirmar cancelamento, chamar comando existente autorizado, atualizar agenda e persistência; desistência da confirmação não escreve |
| INT-04 / AUD-06 | `src/features/agenda/cliente-picker.tsx`, `use-agenda-dados.ts` e client | Recepção pesquisa e seleciona cliente existente do salão; marca sem duplicar cadastro nem receber dados financeiros indevidos |
| INT-05 / AUD-10 | `src/features/profissional/inicio-profissional.tsx` e contratos de ganhos/agenda | Serviço, horários, ganhos e previsão usam fontes reais e semântica documentada; sem R$ 40/R$ 220 fixos; erro não vira zero |
| INT-06 / AUD-11 | `src/features/profissional/ganhos-profissional.tsx`, `src/features/shared/commands/command-intent.ts` e client | Banner só para intenção real do usuário/salão; verificar pelo protocolo de recuperação existente, mesma chave/corpo; confirmar só com recibo válido |

Não criar endpoint de verificação se a recuperação existente já resolve. `GET` de contexto da comanda não comprova pagamento. Se faltar um campo no DTO, registrar a lacuna e acrescentá-lo no módulo dono com teste de projeção; não inventar valores no cliente. A previsão de ganhos só aparece com fórmula/fonte contratada; divergência de semântica requer definição, não soma por palpite.

## Bordas transversais e testes

- Estado vazio, dados reais não padrão, recarga, 401/403, falha de rede, 2xx inválido e repetição. Distinguir erro, intenção incerta e confirmação.
- Resposta perdida mantém intenção recuperável; repetir não duplica pagamento. Trocar usuário/salão não herda banner/recibo. Não apagar intenção incerta para exibir sucesso.
- Cancelamento com estado alterado por outra sessão: mostrar resposta real e refazer consulta. Não prometer desfazer sem operação contratada.
- Usar `src/features/inicio/__tests__/inicio-desktop.test.tsx`, `src/features/profissional/__tests__/profissional-ganhos.test.tsx`, `tests/fechamento-fonte-unica.test.ts`, testes de command-intent e o E2E de recuperação como base.
- Provar por Playwright/API/SQL os cenários AUD-DETALHE, AUD-RECEPCAO e AUD-VERDADE, preservando asserções que detectaram os defeitos. Fixtures vazias e com pagamento real devem produzir telas distintas coerentes com o banco.

Saída: seis achados encerrados individualmente por evidência; nenhuma consulta/ação fictícia em suas jornadas. Não encerra AUD-07/08 nem escolhe o destino de “Fechar comanda” no Início, que segue em UX-DECISIONS.

## Precisão recomendada pela revisão QA

Origem: [diagnóstico independente](../../../quality/QA-COVERAGE-2026-11-06.md), QA-03, QA-04, QA-11 e QA-12. Recomendações ainda não implementadas.

Os detectores de R$ 170, Marina e serviço fixo continuam úteis, mas não bastam como aceite. INT-01..06 precisam de fixtures distintas do lab e provas positivas de UI = API/banco, inclusive erro, retentativa e resposta atrasada de outro atendimento. INT-03 deve concluir/desistir do cancelamento e medir escrita; INT-04 deve buscar/selecionar/agendar sem duplicar cliente. INT-06 exige recibo válido, não qualquer chamada de rede. Separar regressão por achado e evitar dependência do teste anterior.
