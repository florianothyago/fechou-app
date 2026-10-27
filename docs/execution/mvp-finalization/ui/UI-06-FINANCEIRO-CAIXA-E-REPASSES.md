---
id: UI-06
status: specified
date: 2026-10-27
baseline: ee09ad4
---

# UI-06 — FINANCEIRO-CAIXA-E-REPASSES

Resultado: gestora distingue dado financeiro confirmado, erro e desatualização, executa repasses/despesas/estornos com segurança e confere o caixa conforme a política aprovada. Detalha IMP-07 AC-07.1..4, IMP-08 AC-08.1..4, IMP-02/11; E2E-08/12/11.

## Baseline e leitura mínima

Ler IMP-01/02/07/08/11, `src/app/financeiro/page.tsx`, `src/app/dashboard/page.tsx`, `src/components/financial-overview.tsx`, DTOs FinanceiroResults e endpoints `/api/{saldos,historico,resumo,saldos/pagar,financeiro/despesa,financeiro/fechamento-caixa,transacoes/[id]/estornar}`. Leitura atual de saldos/histórico não verifica HTTP antes de fallback zero/vazio. Repasse não envia key. O gráfico monta sete labels locais e procura por rótulo formatado; backend legado calcula seis dias completos. FinancialOverview já valida resumo, mas em erro esconde o último resumo e não marca desatualização.

## Ownership e contratos

Dono de `src/features/finance/**`, `src/app/financeiro/page.tsx`, `src/app/dashboard/page.tsx`, `src/components/financial-overview.tsx`, testes próprios e `tests/e2e/finance*.spec.ts`. Não edita root/home, ConfigDrawer, shared helpers ou backend; UI-I adapta consumidores globais quando necessário.

- Clients decodificam saldos/histórico/resumo individualmente. `FinanceOverviewView` recebe `ReadState` por bloco e callbacks; toolbar define o período/critério operacional explicitamente.
- `PaymentDialog` recebe beneficiário, saldo confirmado, intenção e callbacks. Confirma alvo, valor, saldo anterior/restante; recibo persistido é autoridade. `ExpenseDialog`/`ReversalDialog` usam lane de comando estável e descrição/consequência. Estorno de linha não é “desfazer atendimento inteiro”.
- **Dependência backend FIN-SERIES:** série por chave ISO `YYYY-MM-DD`, limites do período e unidade explícitos, preservando contratos antigos enquanto houver consumidores. Sem esse contrato, não remendar gráfico com labels localizados ou depender do relógio do navegador para mudar o significado do período.
- **Dependência backend FIN-MOVEMENTS:** leitura autorizada de movimentos/IDs e histórico de repasses apto a selecionar alvo de estorno. Não fabricar IDs por soma de cards. Formas de saída só entram quando o owner de caixa definir contrato compatível.

## Microtarefas, dependências e aceite

1. **UI-06.A — leituras confiáveis:** extrair clients/hooks e view, mantendo último valor válido em falha de refresh; UI-00.B, pronta sem D-02. AC-U06.1: 401/403/500/JSON inválido/offline nunca viram zero; erro por bloco é persistente e retry recupera sem apagar outros dados válidos.
2. **UI-06.B — repasse:** diálogo, controller com UI-00.C e receipt. AC-U06.2: repasse de R$30 sobre saldo R$100 com resposta perdida/reload/retry deixa R$70 e uma linha/recibo; duas intenções legítimas de R$30 têm keys diferentes e dois movimentos; concorrência não deixa saldo negativo.
3. **UI-06.C — histórico/série:** depois de FIN-SERIES e contrato temporal de D-01, usar datas ISO e período de sete dias incluindo hoje; ignorar respostas atrasadas. AC-U06.3: sete datas únicas em virada de mês/ano/bissexto e total igual ao SQL, com critério caixa/competência identificado.
4. **UI-06.D — despesas/estornos:** depois de FIN-MOVEMENTS, tornar operações existentes encontráveis; sem falsear reversão agregada. AC-U06.4: confirmação informa linha/valor/impacto, retry não duplica, estorno duplo negado e histórico preservado.
5. **UI-06.E — caixa:** D-02 + contrato backend aprovado. Antes disso apenas extrair composição/rotular resumo legado e deixar a conferência expandida pendente. AC-U06.5: dado legado não recebe meio/fuso inventado; se expandida aprovada, inicial R$20 + entrada R$100 - saída R$40 = esperado R$80; informado R$75 mostra diferença -R$5; pós-corte não reescreve snapshot.

## Limites

D-02 bloqueia somente conferência/campos dependentes, não as correções de HTTP/repasse. D-01 bloqueia corte local definitivo. Preservar BR-FIN-009: comissão provisionada e repasse liquidado não podem ser subtraídos duas vezes. Cartão registrado não promete dinheiro disponível em banco. Não criar adquirente, pagamento online, saldo negativo proibido ou relatório de lucro comercial do SaaS por conta própria.

## Gates, reversão e prompt de execução

Aplicar os contratos de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md). Rodar arquitetura, Vitest e TypeScript; usar backend/Prisma reais no E2E e consultar SQL escopado ao runId quando houver dinheiro, replay ou concorrência. Fakes só validam estado/componente. Em cada superfície alterada, verificar teclado, foco/Escape, 360px e desktop, zoom 200% e reflow 320 CSS px; registrar screenshot sanitizado e resultado por AC, sem concluir conformidade total por axe. Não mudar a identidade visual nem tokens globais nesta tarefa.

Reversão: voltar o consumidor da jornada preservando contratos compatíveis, dados persistidos, recibos e acessos protegidos. Não apagar histórico/catálogo/Outbox nem reduzir assertions para obter verde. Escalar ao integrador se faltar DTO, regra aprovada, endpoint ou autorização; não aumentar o write scope para resolver isso silenciosamente.

> **Prompt para executor menor:** leia AGENTS, esta spec, UI-00 e apenas a read list da fatia atribuída. Confirme branch/status; há trabalho concorrente. Implemente uma única microtarefa, somente nos paths autorizados, com tipos explícitos e teste do comportamento descrito. Não importe infraestrutura/Prisma ou fachada servidor no cliente; não edite arquivos UI-I, src/modules, schema ou rotas HTTP. Preserve o backend como autoridade, resultado incerto e dados sensíveis. Entregue arquivos, interfaces exportadas, ACs demonstrados, comandos/resultados e wiring ainda necessário. Não faça commit/merge/push, deploy, envio real ou alteração de banco remoto.
