---
tags: [fechou, adr, dec-031, design-system, ui, metodo]
created: 2026-11-17
updated: 2026-11-17
status: vigente
---

# DEC-031 — Método de telas: catraca visual, ficha de tela e prova automática

> **Objetivo deste documento:** tornar previsível a construção e a manutenção de telas, independentemente do agente ou modelo executor.

**Status:** Vigente — aprovada por Thyago em 2026-11-17 ("sim aceito esse metodo, vamos testalo").

## 1. Contexto

`DEC-028` definiu o design system v3 e a fidelidade ao lab, mas a regra ficou só em documento. Em 2026-11-17 o código tinha 1.198 tamanhos de fonte digitados à mão, hex literal em 26 arquivos, telas de até 1.365 linhas e aceite visual em planilha manual parada desde 2026-10-30. Telas passaram por Sonnet, Gemini e GPT, cada um com estilo próprio.

## 2. Decisão

1. **Catraca visual (`npm run test:ui`)**, no padrão do `test:arch`: regras `UI-001..008` (tamanho, cor, raio, arquivo grande, ganho travado, import interno entre áreas, ciclo entre áreas, camada) só deixam o número cair. Gate obrigatório de shutdown. Detalhe em [UI-FUND-01](../specs/mvp-v3/ui/fundacao/UI-FUND-01-METODOLOGIA.md).
2. **Escala tipográfica, cores e raios como tokens** em `src/app/globals.css`, nomeando os valores do lab ([UI-FUND](../specs/mvp-v3/ui/fundacao/README.md)).
3. **Estrutura por área e propriedade** (`index.ts`, `api/`, `model/`, `hooks/`, `screens/`, `components/`): peça fica com o dono da responsabilidade, não com quem a usa mais.
4. **Ficha de tela proporcional** (checklist, ficha curta, ficha completa) ([modelo](../specs/mvp-v3/ui/FICHA-TELA-TEMPLATE.md)) antes de construir ou alterar tela: referência do lab, estados, papéis, contrato, desvios aprovados e provas. Definition of Done = ficha comprovada.
5. **Prova automática**: capturas Playwright comparadas por pixel e axe por tela/estado/largura. Começa local com `/dev/kit`; telas reais entram por ficha.
6. **Executor único**: Claude Opus 5.5 executa e revisa telas (Thyago, 2026-11-17), substituindo o roteamento Sonnet/Opus de `UI-STACK-V3`.

Ajustes de Thyago (2026-11-17): UI-006 com exports explícitos e exceções documentadas (`UI_006_EXCECOES`); UI-008 por responsabilidade e propriedade; UI-004 é alerta operacional, não medida de qualidade; ficha proporcional à complexidade.

## 3. Consequências

- Dívida existente não bloqueia entrega; só não pode crescer. Cada PR mostra o ganho no diff da baseline.
- Valores fora da escala exigem desvio declarado na ficha, como já exigia `DEC-028`.
- Baseline visual `darwin` não roda no CI Linux até ter baseline própria; limite declarado.

## 4. Verificação

`npm run test:ui` (`scripts/ui-ratchet.mjs`, baseline `src/__tests__/ui/design-system-baseline.json`, regras `UI-001..008`), `src/__tests__/ui/tokens.test.ts`, `npm run test:visual`.
