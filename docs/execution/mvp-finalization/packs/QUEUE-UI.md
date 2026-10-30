# Fila das telas — Claude Opus 5.5 (desde 2026-10-30)

Modelo: 1 Codex só backend ([QUEUE-BE](QUEUE-BE.md)) + 1 Claude Opus 5.5 só telas, trabalhando direto na `codex/v3-stream` (checkout `app`). **Uma sessão nova por pacote**, esforço médio; encerra com commit e handoff curto.

## Rotina de cada sessão

1. Leia `AGENTS.md` (regras), STATE.md (só o cursor) e esta fila; pegue o primeiro `[ ]` desbloqueado.
2. Integre o backend novo: `git merge --no-ff codex/v3-codex-a` (e outras branches listadas em "Para integrar"), `npx prisma generate` se o schema mudou, `npx tsc --noEmit`, `npm run test:arch` e os focais das áreas mescladas. Merge com conflito ou gate vermelho: pare e registre.
3. Leia só a spec § v3 do pacote, `ui/UI-00D-DESIGN-SYSTEM-V3.md` § Regras comuns, `ui/UI-STACK-V3.md` e as capturas das telas citadas em `docs/prototypes/ui-exploration-20261028/INVENTORY-V3.md` (do `lab/v3.html`, só o trecho dessas telas).
4. Implemente com o kit `src/components/v3`, `src/features/shared/{query,live}` e `src/features/shell`. Fidelidade ao lab; desvio só se for melhor e declarado. Não altere backend; contrato faltando vai para `packs/PERGUNTAS.md`.
5. Gates: focais (jsdom) + `tsc` + `test:arch`. Commit. Marque `[x]` + SHA aqui, uma linha no HANDOFF (`#036` em diante) e no cursor do STATE.

## Para integrar

- `codex/v3-codex-a` — integrado até `ce3ff77` (só docs das filas: M3.BE-ESPERA, M5.BE-SCHEMA e FIN-D marcados) em 2026-10-30; merge `2a94924`.
- `codex/v3-codex-b` — integrado até `528c7da` (corte do financeiro) em 2026-10-30; M5.BE-SCHEMA ainda sem commit, worktree `worktrees/v3-codex-b` mantida (limpa).
- `worktree-agent-a52717c9994379495` — M6.UI-ONBOARDING do Codex C: sem commit novo em 2026-10-30 (branch já contida na stream); worktree mantida até haver entrega.

## Fila (em ordem)

- [x] M2.UI-DESK-AGENDA — `9a87a23`; M2.UI-PRO-AGENDA — `b0dadbf` (6 desvios do HANDOFF `#036` **aprovados por Thyago em 2026-10-30**; desfazer bloqueio = sim, barra inferior segue o lab)
- [x] FID-01 fidelidade — `7f6fb70` (desvios no HANDOFF `#038`, aguardando OK). Cores do lab mantidas por decisão de Thyago (2026-10-30): cinza `#8A8D96`, botões `#907AD6`/`#F28482`, degradê `#8C73D6 → #A68BE0 → #EC9097`, mesmo abaixo de AA. regra de repasse espera M5.BE-REPASSE.
- [ ] **FID-02 (depois de FID-02.BE)** — Thyago quer tudo igual ao lab (2026-10-30): ladrilho "Recebido hoje · de R$ X previstos"; "Confirmou"/"Não confirmou", "N clientes de hoje sem confirmar", "1 com cuidado (Nome: texto)" e amanhã com ocupação/sem confirmar/primeira visita (`desk-01`, `desk-04`); botão "Confirmou" no detalhe; Salão só com Nome, Endereço, WhatsApp, Instagram e Destaques (`desk-40`); Escala com hora própria, "Efeito na agenda online" ao lado e Folgas e férias por data com clientes afetadas/avisadas (`desk-42`). Contrato: API-CONTRACTS § "FID-02". Fuso horário e o texto "Como chegar" saem da tela Salão (Thyago, 2026-10-30): fuso só no primeiro acesso; "como chegar" para a cliente = endereço com link de mapa.
- [ ] M6.UI-ONBOARDING — Codex C parou sem commit por falta de contrato; agora em API-CONTRACTS § "FID-02" item 6 + WhatsApp do salão (item 3). Fazer depois de FID-02.BE.
- [ ] M6.UI-CADASTROS (ui/UI-01 § v3; telas `desk-33` … `desk-38`; rotas `/api/servicos/[id]/fotos`, `/api/profissionais/[id]/servicos`, `/api/reguas`) — **bloqueado (2026-10-30):** faltam as leituras (fotos, categoria, quem faz, acesso ao app, repasse por profissional) e a resposta de Thyago sobre vitrine sem foto (réguas compartilhadas: decidido como no lab). Proposta em `PERGUNTAS.md`; espera `M6.BE-CADASTROS-LEITURA` na QUEUE-BE.
- [x] M4.UI-PRO-GANHOS — `3a69e61` (ui/UI-04 § v3; `/api/profissional/ganhos`, `/api/notificacoes`); 6 desvios no HANDOFF `#042`, aguardando OK; 3 perguntas em `PERGUNTAS.md`
- [ ] **M4.UI-PRO-GANHOS-LAB (depois de M4.BE-GANHOS-LAB)** — link pessoal curto, barras semanais S1–S4 no mês, perfil com especialidade e escala própria (telas `pro-*` de Ganhos/Perfil).
- [ ] M4.UI-FECHAMENTO (ui/UI-05 § v3; inclui o restante de UI-05.FINAL)
- [ ] M3.UI-RESERVA — depois de M3.BE-PUBLICO (ui/UI-02 § v3)
- [ ] M3.UI-MINHA-RESERVA — depois de M3.BE-ESPERA
- [ ] M5.UI-VISAO-GERAL, M5.UI-DIA-CAIXA, M5.UI-REPASSES-DESPESAS — depois do M5 backend (ui/UI-06 § v3)
- [ ] M6.UI-CLIENTES, M6.UI-MENSAGENS — depois do M6 backend (ui/UI-07 § v3)
- [ ] M7.UI-INTEGRACOES — depois de M7.BE-STATUS (ui/UI-08 § v3)
