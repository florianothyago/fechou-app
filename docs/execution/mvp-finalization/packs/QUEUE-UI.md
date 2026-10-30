# Fila das telas — Claude Opus 5.5 (desde 2026-10-30)

Modelo: 1 Codex só backend ([QUEUE-BE](QUEUE-BE.md)) + 1 Claude Opus 5.5 só telas, trabalhando direto na `codex/v3-stream` (checkout `app`). **Uma sessão nova por pacote**, esforço médio; encerra com commit e handoff curto.

## Rotina de cada sessão

1. Leia `AGENTS.md` (regras), STATE.md (só o cursor) e esta fila; pegue o primeiro `[ ]` desbloqueado.
2. Integre o backend novo: `git merge --no-ff codex/v3-codex-a` (e outras branches listadas em "Para integrar"), `npx prisma generate` se o schema mudou, `npx tsc --noEmit`, `npm run test:arch` e os focais das áreas mescladas. Merge com conflito ou gate vermelho: pare e registre.
3. Leia só a spec § v3 do pacote, `ui/UI-00D-DESIGN-SYSTEM-V3.md` § Regras comuns, `ui/UI-STACK-V3.md` e as capturas das telas citadas em `docs/prototypes/ui-exploration-20261028/INVENTORY-V3.md` (do `lab/v3.html`, só o trecho dessas telas).
4. Implemente com o kit `src/components/v3`, `src/features/shared/{query,live}` e `src/features/shell`. Fidelidade ao lab; desvio só se for melhor e declarado. Não altere backend; contrato faltando vai para `packs/PERGUNTAS.md`.
5. Gates: focais (jsdom) + `tsc` + `test:arch`. Commit. Marque `[x]` + SHA aqui, uma linha no HANDOFF (`#036` em diante) e no cursor do STATE.

## Para integrar

- `codex/v3-codex-b` — último pacote do Codex B (M5.BE-SCHEMA, se commitado); depois remover a worktree `worktrees/v3-codex-b`.
- `worktree-agent-a52717c9994379495` — M6.UI-ONBOARDING do Codex C; depois remover a worktree `app/.claude/worktrees/agent-a52717c9994379495`.

## Fila (em ordem)

- [x] M2.UI-DESK-AGENDA — `9a87a23`; M2.UI-PRO-AGENDA — `b0dadbf` (6 desvios do HANDOFF `#036` **aprovados por Thyago em 2026-10-30**; perguntas do desfazer bloqueio e da barra inferior seguem abertas)
- [ ] FID-01 fidelidade — Início do computador sem cortes depois do `/hoje` ampliado (`src/features/inicio`, tela `desk-01-inicio`); Configurações com endereço/como chegar/comodidades e Escala (`src/features/configuracoes`, telas `desk-39` … `desk-48`; rotas `/api/configuracoes`, `/api/profissionais/[id]/escala`); contraste dos botões roxo/coral (WCAG AA). Cinza `#6B6E78` segue aguardando OK; regra de repasse espera M5.BE-REPASSE.
- [ ] M6.UI-CADASTROS (ui/UI-01 § v3; telas `desk-33` … `desk-38`; rotas `/api/servicos/[id]/fotos`, `/api/profissionais/[id]/servicos`, `/api/reguas`)
- [ ] M4.UI-PRO-GANHOS (ui/UI-04 § v3; `/api/profissional/ganhos`, `/api/notificacoes`)
- [ ] M4.UI-FECHAMENTO (ui/UI-05 § v3; inclui o restante de UI-05.FINAL)
- [ ] M3.UI-RESERVA — depois de M3.BE-PUBLICO (ui/UI-02 § v3)
- [ ] M3.UI-MINHA-RESERVA — depois de M3.BE-ESPERA
- [ ] M5.UI-VISAO-GERAL, M5.UI-DIA-CAIXA, M5.UI-REPASSES-DESPESAS — depois do M5 backend (ui/UI-06 § v3)
- [ ] M6.UI-CLIENTES, M6.UI-MENSAGENS — depois do M6 backend (ui/UI-07 § v3)
- [ ] M7.UI-INTEGRACOES — depois de M7.BE-STATUS (ui/UI-08 § v3)
