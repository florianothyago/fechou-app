---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../../execution/README.md).

# Fila do backend — Codex único (desde 2026-10-30)

> **Aviso de retomada — 2026-11-05:** fila histórica de despacho. As instruções de integrar branches e os bloqueios abaixo podem estar superados. Consulte primeiro [STATE](../../../../execution/STATE.md), o último [HANDOFF](../../../../execution/HANDOFF.md) e [DECISIONS](../../../../specs/mvp-v3/DECISIONS.md) § 2026-11-03. D-03 e D-05 foram decididas; contratação/configuração externa permanecem pendentes. Não repetir pacotes apenas por estarem desmarcados aqui.

Modelo de trabalho (Thyago, 2026-10-30): **1 Codex só backend** + **1 Claude Opus 5.5 só telas**, sem orquestrador acompanhando. Ver [QUEUE-UI](QUEUE-UI.md) e DISPATCH § Economia de tokens.

## Regras do executor

- Worktree `worktrees/v3-codex-a`, branch `codex/v3-codex-a`. Antes de cada pacote: `git merge codex/v3-stream` (pega telas e integrações).
- Um commit por pacote. Gates: testes focais + `npx tsc --noEmit` + `npm run test:arch`. Sem suíte completa, E2E ou build.
- Fonte: spec indicada + `API-CONTRACTS.md` § v3 ("DTOs fechados de M3 a M7"). Detalhe menor: decida e registre no commit.
- Pergunta de produto: escreva em `packs/PERGUNTAS.md` (data, pacote, pergunta, o que assumiu ou se parou) e siga para o próximo pacote que não dependa dela.
- Não faça merge na `codex/v3-stream` nem na `main`, não faça push, não edite STATE.md/HANDOFF.md. Marque `[x]` e o SHA abaixo ao concluir cada item.
- Abrir sem pedir aprovação a cada commit: `codex --add-dir /Users/thyago/Documents/Projects/Fechou/app/.git "<prompt>"`.

## Fila (em ordem)

- [x] M3.BE-SCHEMA / M3.BE-SCHEMA-B — `07d3d14`, `38f7c3e`
- [x] M3.BE-VITRINE — `5e51a52`
- [x] M4.BE-FECHAMENTO — `eebc2f8`; M4.BE-NOTIF — `a2524c2`; M4.BE-GANHOS — `15861a5` (Codex B)
- [x] M3.BE-STORAGE — `43aafa2`; adaptador em memória; Supabase Storage aguarda D-06 (backend/BE-03-RESERVA-PUBLICA.md)
- [x] M3.BE-PUBLICO — `ab00105` (BE-03)
- [x] **FID-02.BE** — implementação `6f325ef` + confirmação pública `d7219ee`. API-CONTRACTS § "FID-02" itens 1–6: `previstoDia`, confirmação (`confirmadoEm` + rotas), cuidado para G/Rc, `amanha` ampliado, WhatsApp/Instagram do salão, validação da escala, `AusenciaProfissional` + rotas + bloqueio na disponibilidade, convite expirado com contato do salão. Pode dividir em 2–3 commits.
- [x] M3.BE-ESPERA — `06ae48f` (BE-03)
- [x] **M3.BE-ESPERA-EXCL** — `2edd24f` — Thyago (2026-10-30): a vaga oferecida pela lista de espera fica **exclusiva da cliente avisada por 30 min**. Contrato: a oferta guarda `reservadoAte` e um `ofertaToken` (vai no link do aviso); a disponibilidade v3 e a reserva pública escondem o horário para todos, exceto quem envia o `ofertaToken` válido; `POST` da reserva pública aceita `ofertaToken` e consome a oferta na mesma transação de concorrência; ao expirar ou recusar, o horário libera e a próxima da fila (FIFO) recebe nova oferta. Balcão/gestora veem o horário como "reservado para a lista de espera" até expirar, e podem liberar à mão.
- [x] **M6.BE-CADASTROS-LEITURA — `0ae6d2a`** — `GET /api/servicos` e `GET /api/profissionais` ampliados conforme `PERGUNTAS.md` (2026-10-30, M6.UI-CADASTROS): fotos com id/url, `profissionais` por serviço, `servicoIds`, `regraRepasse`, `acesso`, `whatsapp`/`especialidade` da profissional. **Réguas compartilhadas** (Thyago, 2026-10-30): uma régua do salão serve a vários serviços, como no lab; o banco muda para isso (régua por salão + vínculo do serviço, migrando as réguas atuais) e `GET /api/reguas` devolve `servicos: Ref[]` por régua. Vitrine x foto (Thyago, 2026-10-30): foto é opcional; `vitrinePublica` deixa de filtrar `fotos.length > 0` e mostra todo serviço ativo; não criar `naVitrine`.
- [x] **M4.BE-GANHOS-LAB** — `d6ff021` — Thyago (2026-10-30), igual ao lab: (a) `Profissional.apelido` único por salão (`[a-z0-9-]`, 2–30) + rota pública `/{slug}/{apelido}` que abre a reserva com a profissional escolhida; `GET /api/profissional/me` e `/api/profissionais` devolvem `linkPessoal`; (b) `GET /api/profissional/ganhos?periodo=mes` devolve também `serieSemanal: Array<{ semana: 1..5; inicio: CivilDate; fim: CivilDate; valor: number }>` (soma no servidor); (c) `GET /api/profissional/me` ganha `especialidade: string | null` (campo novo em `Profissional`, editável pela gestora em Cadastros › Equipe) e `escala: Array<{ diaSemana; abreMin; fechaMin }>` efetiva (própria ou do salão). Junto: corrigir o 500 de Ganhos com `RegraRepasse` se o M5.BE-REPASSE ainda não tiver saído.
- [x] M5.BE-SCHEMA — `e2124ca`; revalidado pelo Codex único (teste focal, tipos e arquitetura; sem aplicar migração)
- [x] FIN-D — `528c7da`; testes focais/tipos/arquitetura revalidados, prova SQL reservada ao fechamento do marco. Codex B entregou `528c7da` (corte local e competência mensal); confira o que falta da spec antes de refazer — corte competência/caixa (core/CORE-03-FINANCEIRO-E-LEITURAS.md); o fuso por salão do M1 cobre o TMP-B
- [x] M5.BE-CAIXA — `7107f80` (BE-05). Repasse sai sempre por PIX (Thyago, 2026-10-30): registrar a saída como PIX; não afeta o dinheiro físico da gaveta
- [x] M5.BE-DESPESAS — `2611355` — inclui recorrentes, BR-FIN-014 (BE-05)
- [x] M5.BE-REPASSE — `aa7ba1c` (BE-05) — vencimento padrão (Thyago, 2026-10-30): quinzenal dias 1 e 16, mensal dia 1, 18h no fuso do salão, editável pelo salão em Configurações › Dinheiro; repasse sempre registrado à mão pela gestora (PIX), o vencimento só alimenta "próximo repasse"/lembrete. Ajustar Ganhos para não devolver erro com regra cadastrada.
- [x] **M6.BE-ONBOARDING-LAB** — `fe2c7d0` — `GET /api/onboarding/status` conta réguas por `ReguaServico` (régua do salão compartilhada), para `completo` virar `true`; `GET /api/auth/aceitar-convite` passa a trazer `convidadoPor: { nome }` e `whatsapp` da profissional convidada (PERGUNTAS 2026-10-30, M6.UI-ONBOARDING).
- [x] **M6.BE-CADASTROS-LAB** — `e9ad283` — `Profissional.aluguelVencimentoDia` (padrão 5) lido/gravado em `/api/profissionais`; `GET /api/servicos` e `GET /api/profissionais` aceitam `?incluirInativos=1` (com `ativo` no item); reativar por `PUT { ativo: true }` (PERGUNTAS 2026-10-30, M6.UI-CADASTROS b/d).
- [x] **M4.BE-FECHAMENTO-LAB** — `fe418d4`; `adicionalIds` seleciona adicionais, rateio em centavos por maiores restos, comissão fixa limitada à base rateada; valores acima da tabela são rejeitados — `GET /api/atendimentos/[id]/fechamento` com `itens: Array<{ id; nome; tipo: 'servico'|'adicional'; valor }>`; prévia e comando de fechar aceitam adicionais mantidos/retirados e itens adicionados (valor recalculado no servidor); prévia e resposta de fechar trazem `proximoRepasse` da profissional; `GET /api/clientes/[id]/sugestao-retorno?profissionalId=` com ritmo da cliente ("a cada N semanas") e 3 horários livres (PERGUNTAS 2026-10-30, M4.UI-FECHAMENTO).
- [x] **M3.BE-RESERVA-LAB** — `70d65d7` — `GET /api/vitrine/[slug]` grava o cookie de visitante exigido por `POST /api/agendar/[slug]`; resposta da reserva traz a autorização do perfil (grant) para cliente nova; vitrine com `especialidade` e `proximoHorario` por profissional; calendário do mês com `ultimoDiaAberto`; link curto público `/r/{codigo}` para a reserva (PERGUNTAS 2026-10-30, M3.UI-RESERVA). Também: vitrine e `resumo-publico` com `salao.whatsapp`; `409 FORA_DO_PRAZO_LINK` com `contatoSalao` em `wa.me`; `resumo-publico` com `adicionais: Ref[]`; mensagem de agradecimento usa `/{slug}/agendar?de-novo={token}` (M3.UI-MINHA-RESERVA).
- [x] **M5.BE-CAIXA-LAB** — `0fad8b5` — `FinanceiroDia` com `pagamentos: Array<{ pagamentoId; ocorridoEm; cliente: Ref; servico: Ref; profissional: Ref; forma; valor; gorjeta }>`, `recebido: { valor; quantidade }`, `gorjetas`, `despesasDia` (todas as formas); `comandasAbertas` com `servico: Ref` e `horario`; rota de prévia da conferência que devolve esperado × contado e a diferença por forma (a tela não calcula dinheiro) (PERGUNTAS 2026-10-30, M5.UI-DIA-CAIXA).
- [x] **M5.BE-FIN-LAB** — `5eee8de` — repasses com `ultimoRepasse: { em; valor } | null`, `origemSaldo`, sublocada com `aluguel: { valor; pagoNoMes }`; `Profissional.chavePix` (cadastro + repasse); rota `GET /api/financeiro/movimentos` (contrato FIN-MOVEMENTS) com `?profissionalId=`; `categoria` em `Despesa`/`DespesaRecorrente` com lista do salão (padrão: Aluguel, Produtos, Luz e água, Internet e sistema, Contador, Limpeza e café, Outros); `FinanceiroMes` com `ficouComSalao`, `atendimentos`, `variacaoPct`, `porProfissional` (PERGUNTAS 2026-10-30, M5.UI-REPASSES-DESPESAS).
- [x] M5.BE-VISAO-GERAL (BE-05) — `ca3663f`; apropriação por dia do mês e previsão pela média por dia útil transcorrido
- [x] M6.BE-CLIENTES — `a622bb0` (backend/BE-06-CLIENTES-E-MENSAGENS.md)
- [x] CRM-B — `c78e003` (core/CORE-04-AGENDA-E-COMUNICACAO.md)
- [x] M6.BE-MENSAGENS — `0fd9a66` (BE-06)
- [x] M6.BE-EMAIL — `303515f` (BE-06) — sem envio real; Resend fica atrás de adaptador; correção de recibo transacional no commit seguinte
- [x] M7.BE-SCHEMA — `fcd180c`; revalidado com teste focal, tipos e arquitetura; migração não aplicada nesta sessão.
- [x] M7.BE-OUTBOX — `8524e42`; janela de 24 h, modelos Meta e adaptador em memória. Envio real bloqueado por D-05.
- [x] M7.BE-STATUS — `9d433aa`; HMAC, repetição, entrada e eco.
- [x] M7.BE-BOT — `bffc7b9`; chave por salão, telefone no conteúdo assinado, ferramentas e pausa.
- [ ] **Parar antes de M7.N8N e M7.CONECTAR:** dependem de D-05 (provedor WhatsApp) aberta.
