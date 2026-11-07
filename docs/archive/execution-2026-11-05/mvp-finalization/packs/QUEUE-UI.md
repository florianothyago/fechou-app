---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../../execution/README.md).

# Fila das telas — Claude Opus 5.5 (desde 2026-10-30)

> **Aviso de retomada — 2026-11-05:** fila histórica de despacho. As instruções de integrar branches e os bloqueios abaixo podem estar superados. Consulte primeiro [STATE](../../../../execution/STATE.md), o último [HANDOFF](../../../../execution/HANDOFF.md) e [DECISIONS](../../../../specs/mvp-v3/DECISIONS.md) § 2026-11-03. D-03 e D-05 foram decididas; contratação/configuração externa permanecem pendentes. Não repetir pacotes apenas por estarem desmarcados aqui.

Modelo: 1 Codex só backend ([QUEUE-BE](QUEUE-BE.md)) + 1 Claude Opus 5.5 só telas, trabalhando direto na `codex/v3-stream` (checkout `app`). **Uma sessão nova por pacote**, esforço médio; encerra com commit e handoff curto.

## Rotina de cada sessão

1. Leia `AGENTS.md` (regras), STATE.md (só o cursor) e esta fila; pegue o primeiro `[ ]` desbloqueado.
2. Integre o backend novo: `git merge --no-ff codex/v3-codex-a` (e outras branches listadas em "Para integrar"), `npx prisma generate` se o schema mudou, `npx tsc --noEmit`, `npm run test:arch` e os focais das áreas mescladas. Merge com conflito ou gate vermelho: pare e registre.
3. Leia só a spec § v3 do pacote, `ui/UI-00D-DESIGN-SYSTEM-V3.md` § Regras comuns, `ui/UI-STACK-V3.md` e as capturas das telas citadas em `docs/prototypes/ui-exploration-20261028/INVENTORY-V3.md` (do `lab/v3.html`, só o trecho dessas telas).
4. Implemente com o kit `src/components/v3`, `src/features/shared/{query,live}` e `src/features/shell`. Fidelidade ao lab; desvio só se for melhor e declarado. Não altere backend; contrato faltando vai para `packs/PERGUNTAS.md`.
5. Gates: focais (jsdom) + `tsc` + `test:arch`. Commit. Marque `[x]` + SHA aqui, uma linha no HANDOFF (`#036` em diante) e no cursor do STATE.

## Para integrar

- `codex/v3-codex-a` — integrado até `b3f2790` (M6.BE-CLIENTES, CRM-B fuso civil) em 2026-10-30, merge `ec3201b`; antes, até `aa7ba1c` (merge `df51925`).
- `codex/v3-codex-b` — integrado até `528c7da` (corte do financeiro) em 2026-10-30; M5.BE-SCHEMA ainda sem commit, worktree `worktrees/v3-codex-b` mantida (limpa).
- `worktree-agent-a52717c9994379495` — M6.UI-ONBOARDING do Codex C: sem commit novo em 2026-10-30 (branch já contida na stream); worktree mantida até haver entrega.

## Fila (em ordem)


> **2026-10-30 — novo fluxo (DISPATCH regra 10):** fase B (base) com Gemini, fase C (acabamento) com Opus só depois do backend da tela pronto; toda entrega com captura do app rodando ao lado da captura do lab. Opus pausado até o Postgres local com dados de exemplo existir. M6.UI-CLIENTES: base com o Gemini (Thyago acompanhando).

> **2026-10-30 (Thyago): primeiro fechar o app funcional do MVP; Mensagens, Campanhas, automáticas e integração WhatsApp (desk-14…20, gm-05, desk-44, M7) ficam para depois, com atenção dele.**
- [x] M2.UI-DESK-AGENDA — `9a87a23`; M2.UI-PRO-AGENDA — `b0dadbf` (6 desvios do HANDOFF `#036` **aprovados por Thyago em 2026-10-30**; desfazer bloqueio = sim, barra inferior segue o lab)
- [x] FID-01 fidelidade — `7f6fb70` (desvios no HANDOFF `#038`, aguardando OK). Cores do lab mantidas por decisão de Thyago (2026-10-30): cinza `#8A8D96`, botões `#907AD6`/`#F28482`, degradê `#8C73D6 → #A68BE0 → #EC9097`, mesmo abaixo de AA. regra de repasse espera M5.BE-REPASSE.
- [x] FID-02 — `0c5bc97` (Início, Salão `desk-40` e Escala `desk-42` iguais ao lab; 4 desvios no HANDOFF `#043`, aguardando OK; 2 perguntas em `PERGUNTAS.md`)
- [x] M6.UI-ONBOARDING — `f588ba9` (onb-01 … onb-08; desvios no HANDOFF `#044`, aguardando OK; aviso de bug do status e 4 perguntas em `PERGUNTAS.md`)
- [x] M3.UI-RESERVA-LAB — `2b098a5` (depois de M3.BE-RESERVA-LAB) — tirar a chamada ao `GET` antigo; perfil salvo sem código após reservar; "Com quem" com especialidade e próximo horário; "agenda até {data}" no calendário; link `fechou.app/r/{codigo}`; confete na confirmação. Na "Sua reserva": "Falar com o salão" pelo WhatsApp e remarcar considerando os adicionais.
- [x] M5.UI-FIN-LAB — `72720e7` (falta só o campo chave Pix em Cadastros › Equipe, fora do escopo desta worktree) (depois de M5.BE-FIN-LAB) — Repasses com "Último repasse", "Vem de", aluguel da sublocada e chave Pix com Copiar; Extrato pela rota nova filtrada; categorias de despesa nos filtros, tabela e lançamento; Mês com "Ficou com o salão", atendimentos, "+N% vs mês anterior" e tabela Por profissional vindos do servidor; campo chave Pix em Cadastros › Equipe.
- [x] M5.UI-DIA-CAIXA-LAB — `6aa3ebd` (depois de M5.BE-CAIXA-LAB) — tabela de comandas do dia (`desk-25`), cartões "Recebido hoje · N comandas", "Gorjetas" e despesas do dia como no lab, "Fechar agora" abrindo o fechamento no painel, diferença da conferência vinda do servidor (tirar a soma da tela).
- [x] M4.UI-FECHAMENTO-LAB — `7b2959c` (depois de M4.BE-FECHAMENTO-LAB) — itens com valor, chave liga/desliga e "+ Adicionar"; "repasse hoje às HH:MM" na prévia e no resultado; "Já agendar o retorno" com 3 datas; "Fechar comanda" na Agenda do balcão e na rotina do Início.
- [x] M6.UI-CADASTROS-LAB — `f200c54` (depois de M6.BE-CADASTROS-LAB) — "Vence todo dia N" no aluguel (editável), serviços e profissionais inativos esmaecidos com "Reativar" e Desfazer no Inativar, como no lab (`desk-33`, `desk-37/38`).
- [x] M6.UI-ONBOARDING-LAB — `48ae9f2` (depois de M6.BE-ONBOARDING-LAB) — convite com "{nome} te convidou", tela de senha com WhatsApp da profissional, pronto com "Hoje você tem N atendimentos. O primeiro é às HH:MM", e Início volta a usar `completo` do servidor (tirar a marca local).
- [x] M6.UI-CADASTROS — `2f92a4c` (ui/UI-01 § v3; telas `desk-33` … `desk-38`); 11 desvios no HANDOFF `#045`, aguardando OK; 4 perguntas em `PERGUNTAS.md`
- [x] M4.UI-PRO-GANHOS — `3a69e61` (ui/UI-04 § v3; `/api/profissional/ganhos`, `/api/notificacoes`); 6 desvios no HANDOFF `#042`, aguardando OK; 3 perguntas em `PERGUNTAS.md`
- [x] M4.UI-PRO-GANHOS-LAB — `eab606e` (desvios no HANDOFF `#046`, aguardando OK) — link pessoal curto, barras semanais S1–S4 no mês, perfil com especialidade e escala própria (telas `pro-*` de Ganhos/Perfil).
- [x] M4.UI-FECHAMENTO — `2cc5712` (ui/UI-05 § v3; telas `pro-04/05`, `desk-05`); 9 desvios no HANDOFF `#047`, aguardando OK; 3 perguntas em `PERGUNTAS.md`. Restante de UI-05.FINAL (E2E com banco real, projeção por papel no Playwright) fica para o fechamento do marco M4.
- [x] M3.UI-RESERVA — `7cf36ab` (ui/UI-02 § v3; telas `cli-01` … `cli-10`, `cli-16/17`); 10 desvios no HANDOFF `#048`, aguardando OK; 5 perguntas em `PERGUNTAS.md`
- [x] M3.UI-MINHA-RESERVA — `642175f` (ui/UI-02 § v3; telas `cli-11` … `cli-15`); 7 desvios no HANDOFF `#049`, aguardando OK; 3 perguntas em `PERGUNTAS.md`
- [x] M5.UI-DIA-CAIXA — `c630bed` (ui/UI-06 § v3; telas `desk-25`, `desk-26`, `gm-06`); 8 desvios no HANDOFF `#050`, aguardando OK; 3 perguntas em `PERGUNTAS.md`
- [x] M5.UI-REPASSES-DESPESAS — `7fa7c62` (ui/UI-06 § v3; telas `desk-27` … `desk-32`); 11 desvios no HANDOFF `#051`, aguardando OK; 5 perguntas em `PERGUNTAS.md` (extrato espera a rota `GET /api/financeiro/movimentos`)
- [ ] M5.UI-VISAO-GERAL (depois de M5.BE-VISAO-GERAL) — ui/UI-06 § v3
- [ ] M6.UI-CLIENTES, M6.UI-MENSAGENS — depois do M6 backend (ui/UI-07 § v3)
- [ ] M7.UI-INTEGRACOES — depois de M7.BE-STATUS (ui/UI-08 § v3)
