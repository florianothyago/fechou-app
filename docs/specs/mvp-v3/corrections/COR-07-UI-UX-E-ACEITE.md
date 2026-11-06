---
title: COR-07 - UI UX e aceite das jornadas
updated: 2026-11-06
status: proposed
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# COR-07 — UI/UX e aceite das jornadas

> **Objetivo deste documento:** alinhar apresentação e fluxos após as correções funcionais, com seleção de telas, comparação com o lab e aprovação dos desvios.

Execução: Lote 4, tarefa UI-POLISH, após COR-06 e UX-DECISIONS. Divisão por telas depende da seleção e das decisões abaixo; preservar fronteiras de arquivos. Modelo das frentes: GPT-6.1 Terra, raciocínio alto. [Responsabilidades e integração](EXECUTION-BATCHES.md).

## Fontes e dependências

[Regras comuns](README.md), [UI-STACK-V3](../ui/UI-STACK-V3.md), [design system](../ui/UI-00D-DESIGN-SYSTEM-V3.md) e [inventário do lab](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md). A tarefa executora é `UI-POLISH`; este documento não cria outra fila de acabamento.

Backend validado e COR-06 concluída precedem esta etapa, conforme a sequência solicitada por Thyago. Não tentar corrigir número incorreto apenas pela aparência.

## Definições ainda abertas

- Onboarding incompleto sempre retorna ao assistente de configuração?
- “Fechar comanda” no Início abre o detalhe?
- Passo 4 lista toda a equipe? Papel assistente continua fora do MVP.
- AUD-08: restaurar “Recebido hoje” da gestora no celular ou aprovar a substituição observada por “Na espera”? Recepção mantém projeção própria.
- Escolher primeiro as telas e estados a alinhar; não assumir revisão de todos os 93 estados/modais em uma entrega.

As três primeiras respostas continuam em `UX-DECISIONS`; as duas últimas pertencem à seleção de UI-POLISH. Não registrar preferência proposta como aprovação.

## Entregas e aceite

| ID | Conteúdo | Prova |
| --- | --- | --- |
| UX-01 / AUD-07 | Reflow do Início da gestora/recepção em 320 CSS px | Sem rolagem horizontal, conteúdo escondido ou controles inacessíveis; regressão em 390 e 1440 px |
| UX-02 / AUD-08 | Cartão do Início da gestora conforme decisão | Dado real da fonte aprovada ou desvio explicitamente aprovado; nenhum campo financeiro liberado à recepção |
| UX-03 | Fluxos definidos de onboarding/equipe/fechamento | Navegação, retomada e confirmação coerentes após recarga; sem duplicação de registros |
| UX-04 | Telas selecionadas: vazio, carregando, erro, sucesso e pendência | Comparação atual/lab/proposta por estado, com diferença justificada |
| UX-05 | Teclado, foco, rótulos, contraste e mensagens operacionais | Verificação automatizada pertinente e revisão manual das jornadas selecionadas |

Áreas iniciais observadas: `src/features/gestora-mobile/gestora-inicio.tsx`, `src/features/inicio/inicio-desktop.tsx`, `src/features/onboarding/`, `src/features/profissional/` e respectivos testes. A lista final de arquivos depende da seleção de telas; não é autorização para redesenhar todo o sistema.

Executar Playwright para AUD-TELAS e jornadas selecionadas, preservar capturas comparáveis por papel/largura e rodar o E2E completo no fechamento do pacote. Gates locais não substituem aceite das usuárias reais do piloto.

Saída: AUD-07/08 tratados, decisões de fluxo registradas, telas selecionadas aceitas e regressões pertinentes aprovadas. Estados não selecionados permanecem declarados como não verificados.

## Precisão recomendada pela revisão QA

Origem: [diagnóstico independente](../../../quality/QA-COVERAGE-2026-11-06.md), QA-12 e QA-15. Recomendações ainda não implementadas.

Capturas/viewport no Chromium e axe na autenticação não comprovam todos os modais nem outras engines. Nas telas selecionadas, UX-01/03/04/05 precisam de foco/retorno, teclado, mensagens de erro e reflow. Definir navegadores suportados antes de exigir nova matriz. Cobertura de código atualmente exclui src/features; isso não significa ausência de testes das telas.
