---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-06 — Fechamento coerente para gestora e profissional

Estado: especificado. Prioridade: alta. Dependências: IMP-01/02/03/04/08/11.

## Evidência e alternativa

Gestora em `src/app/page.tsx` não envia gorjeta; portal profissional possui esse campo. Backend suporta fornecedor, assistente, gorjeta e divisão. Expor campos isoladamente ou compartilhar a jornada: recomenda-se resumo e formulário comuns, adaptados ao papel.

## Contrato

- Antes de confirmar, apresentar serviço e adicionais, executoras/fornecedoras, régua, desconto, gorjeta, assistente, total cobrado e distribuição prevista. Inputs opcionais somente quando aplicáveis; padrão igual ao atual.
- Gestora opera no salão; profissional apenas própria comanda, sem ganhar autorização administrativa. Não permitir mudar beneficiário para profissional de outro tenant/inativa.
- Comissão sobre bruto conforme DEC-025; gorjeta integral da executora principal; assistente reduz comissão conforme regra existente, sem apropriar gorjeta. Preservar sublocação/geraFinanceiro e modos de adicional.
- Dinheiro é BRL: fronteiras HTTP atuais em reais continuam compatíveis; JSON de evento/recibo em centavos e colunas existentes mantêm adaptador. Definir schemas DTO por endpoint para impedir conversão dupla; não trocar todas as unidades na mesma correção.
- Prévia é informativa; cálculo final autoritativo no servidor dentro da transação. Qualquer discrepância de valor/regra entre prévia e confirmação deve ser apresentada, sem cobrar silenciosamente valor diferente. Se exigir confirmação de versão/total esperado, adicionar contrato compatível e teste.
- Contrato de status: inventariar `agendado`, `confirmado`, `em_andamento` e alias `em_atendimento`. Documentar transições e manter leituras do legado; testar fechamento de todos os estados ativos permitidos pelas regras vigentes. Não inventar endpoint de iniciar atendimento sem rastrear regra de produto.
- Sucesso exibe recibo e valores persistidos; repetir após falha de rede recupera mesmo resultado. Fechamento e Outbox atômicos; gateway continua posterior.

## Aceite

- AC-06.1: gestora e profissional fecham com gorjeta pela UI; total e créditos iguais ao SQL/recibo, sem comissão duplicada.
- AC-06.2: caso de regra 30/20/50 em R$200, assistente R$15 e gorjeta R$30: salão R$60, fornecedora R$40, executora R$115, assistente R$15; recebimento R$230 e distribuição R$230.
- AC-06.3: desconto, adicional herda/próprio/fixo, fornecedor igual à executora, sublocada com/sem financeiro, arredondamento e valor zero permitido por regra possuem cenários explícitos.
- AC-06.4: dois fechamentos concorrentes produzem um pagamento, créditos/ledger únicos e um evento; outro tenant/profissional é bloqueado. Erro antes do commit não deixa escrita parcial.

Read: financeiro, DEC-025 e REM-001E; write: formulário comum, DTOs/casos de uso financeiros e testes; alterações em domínio só por regressão. E2E-07/11, testes puros do motor e PostgreSQL financeiro. Reversão preserva lançamentos e usa estorno compensatório; não recalcular histórico com régua nova.
