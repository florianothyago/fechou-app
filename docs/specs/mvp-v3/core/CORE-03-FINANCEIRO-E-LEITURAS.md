---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# CORE-03 — Cobrança recuperável e leitura financeira verdadeira

Base ee09ad4. Fontes IMP-02/06/07/08; arquitetura ARC-01 preserva a semântica corrigida aqui. Status: partes independentes READY; corte em dia local depende TMP-B/C. Exclusividade: `src/modules/financeiro/**`, testes financeiros do pacote. `src/app/**`/features pertencem UI; rotas e API.md são integradas por um dono único. Não concorrer com ARC-01.

## Leitura mínima

IMP-02, IMP-06/07/08, módulos/financeiro, IFinanceiroRepository/FinanceiroResults, PrismaFinanceiroRepository.historico/resumo/fecharCaixa, FinancialPolicy, ComissionEngine e tests/integration/financial.test.ts. Consultar BR-FIN/COM e E13/E14 antes de mudar valor/status/ledger.

## Fatias fechadas

- **FIN-A:** corrigir a janela semanal que hoje usa fim exclusivo de amanhã menos seis dias. Contrato: sete dias civis incluindo hoje, `[hoje-6,amanhã)`. Produzir série aditiva `{date:'YYYY-MM-DD',total:number}` com unidade BRL explícita e período/critério documentado. Preservar campos antigos até UI-06 migrar; não casar dados por label traduzido. Testes de sete datas, ano/mês/bissexto, zero confirmado real versus erro. Esta correção de contagem é independente da escolha de fonte de fuso; não declarar corte local resolvido antes TMP-C.
- **FIN-B:** contrato de prévia para fechamento: carregar atendimento/régua e apresentar totais calculados no servidor pelo domínio existente, com parâmetros e unidade explícitos. Validar profissional/tenant/assistente/fornecedor ativos e adicionais. Prévia não reserva saldo nem garante preço após mudanças: revalidar na transação de fechamento. Não duplicar ComissionEngine em React, não transformar prévia em recibo. Definir assinatura/DTO e rota fina antes de UI-05 integrar. Não criar cobrança de cartão real/pagamento online; são registros de recebimento do salão.
- **FIN-C:** aplicar autorização ativa transacional CID-B e corrigir somente gaps reproduzidos de recibo/concorrência. Fechamento, repasse parcial, despesa, estorno e fechamento de caixa reautorizam ator no replay. E13/E14 mantidos. Acoplamento UI de chave/payload é UI-00/UI-05; backend não deve exigir chave nova para retry. Concorrência testada com PostgreSQL, não por mocks.
- **FIN-D:** integrar corte temporal TMP-C e política de caixa vigente CAX-A/B. Ledger é instante real de liquidação; atendimento é data civil de competência. Respostas identificam os critérios. Não atribuir data/forma inexistente no legado por suposição. D-02 não bloqueia exibir operações já aprovadas, mas bloqueia inventar conferência expandida.

- **FIN-E (FIN-MOVEMENTS):** implementar leitura paginada/autorizada de linhas do ledger para seleção explícita de alvo de estorno. Seguir exatamente [API-CONTRACTS](../API-CONTRACTS.md), sem fabricar IDs agregados, sem mudar regra de estorno e sem afirmar que prévia de canReverse elimina revalidação transacional. Testar cursor estável, tenant e compensação de linha única. UI-06.D depende dessa leitura.

## Aceites adicionais e entrega

AC-FIN-A1: sete datas únicas, intervalo explicado e soma reconciliada com SQL. AC-FIN-A2: DTOs antigos continuam válidos durante migração, erro nunca vira corpo vazio válido. AC-FIN-B1: preview e fechamento coincidem sem alteração intermediária; alteração intermediária é detectada/revalidada. AC-FIN-C1: R$30 de R$100 com resposta perdida/retry gera saldo R$70, um movimento/recibo, duas intenções legítimas geram dois movimentos. AC-FIN-C2: status B→B, depois B→C, replay do primeiro não desfaz C. AC-FIN-D1: atendimento versus liquidação e caixa diário/mensal reconciliam pela política definida.

Cada fatia referencia AC-02.*, AC-06.*, AC-07.*, AC-08.* pertinentes em TRACEABILITY; novos AC-FIN não substituem os existentes. E2E-07/08 e perdas de resposta usam UI real + SQL; não interceptar backend para inventar saldo. Reportar somente aceites executados.

Rollback mantém campos compatíveis/recibos e ledger; não apaga movimentos. Se for necessário mudar regra de comissão, desconto, revogação de estorno ou cortar histórico, escalar o ponto específico.

> Execute apenas FIN-A/B/C/D/E atribuído, dentro do módulo financeiro e testes designados. Preserve chamadas/DTOs públicos até consumidores migrarem; entregue contrato preciso antes da UI. Não invente regra financeira nem edite páginas ou schema compartilhado. Rode prova PostgreSQL, tipos e sentinelas; relacione cada AC à evidência e ao limite.

Contratos FIN-PREVIEW, FIN-SERIES e FIN-MOVEMENTS estão fechados em [API-CONTRACTS](../API-CONTRACTS.md); prevalecem sobre descrições abreviadas e eliminam a necessidade de o executor inventar endpoint/DTO.

## Ordem ajustada — autorização antes da prévia

FIN-C depende do contrato CID-B e pode ser implementada antes de FIN-B. Leituras verificam ator atual; comandos/replays verificam snapshot na própria transação, sem preflight externo substituir a guarda. Esta segurança não depende de FIN-PREVIEW. FIN-B mantém prévia/versionamento no seu pacote e depende da autorização já instalada. Preservar centavos, recibos, eventos e regras existentes.
