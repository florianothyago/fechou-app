---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-02 — Comandos repetíveis e recibos recuperáveis

Estado: especificado. Prioridade: alta. Dependência: nenhuma; integrar com IMP-06/07.

## Evidência, risco e escolha

`src/app/financeiro/page.tsx:handlePagar` e `src/app/page.tsx:confirmarFechar` não enviam chave; `requestOperationId` cria UUID por requisição. `executeOperation` já oferece recibo e fingerprint transacionais.
Uma resposta perdida após repasse parcial permite novo lançamento se houver saldo. Desabilitar botão cobre somente a interação local. Recomendação: chave e payload estáveis por intenção, recuperando o recibo existente.

## Contrato e escopo

- Inventariar todos os comandos de agenda, financeiro e CRM. Aplicar o mesmo ciclo: rascunho → enviando → confirmado / rejeitado / resultado incerto.
- Gerar chave antes da primeira tentativa; manter snapshot imutável do payload. Timeout/queda após envio preserva ambos; repetir exatamente o mesmo comando retorna recibo. Alterar payload nunca reaproveita chave.
- Persistir comandos pendentes financeiros em `sessionStorage`, com versão e escopo de usuário/salão, sem senha, cookie ou grant. Restaurar após recarga na mesma aba; logout limpa; mudança de usuário/salão nunca reaproveita comando. Dados de comando mínimos e limpos após resultado terminal. Fechar aba encerra recuperação automática; UI orienta consultar histórico antes de repetir.
- Nova intenção legítima recebe nova chave mesmo com conteúdo igual. Resultado incerto impede substituir o comando silenciosamente por outra intenção na mesma UI; primeiro recuperar ou conferir histórico.
- Usar endpoints existentes para replay; não criar consulta pública por operationId. Recuperação sempre reautoriza ator, tenant e entidade. Rejeição por autorização revogada não apaga o fato histórico e deve orientar suporte autorizado.
- Manter fallback atual do servidor para clientes legados; novas telas sempre enviam chave. Preservar E-13/E-14 e DA-01.A.
- Separar sucesso do comando de falha na atualização da lista: lista que falhou após commit não transforma operação confirmada em falha.
- Fora: exactly-once em provedor externo e outbox offline de operações não enviadas.

## Aceite

- AC-02.1: repasse R$30 sobre R$100, commit e resposta perdida; retry + recarga mesma aba deixam saldo R$70 e um único ledger/recibo.
- AC-02.2: mesma chave com outro valor retorna conflito; outra pessoa/tenant não recupera recibo; duas intenções de R$30 geram dois movimentos legítimos.
- AC-02.3: fechamento e mudanças B→B/B→C com replay preservam estado C e resultado original, sem novo evento.
- AC-02.4: comandos pendentes não atravessam logout/troca de conta; erro de refresh não oferece repetir pagamento confirmado.

## Testes e entrega

Helper de ciclo de comando testado por comportamento; rotas/repositórios com PostgreSQL para concorrência e recibos; E2E-06/07/08 com perda de resposta após commit (proxy/route interception somente do transporte, sem mock do backend/banco). Write scope futuro: hooks/componentes de comando, telas consumidoras, testes; mudanças backend somente quando regressão demonstrar lacuna. Sem migration prevista. Reversão pode restaurar UI anterior, mantendo recibos; não limpar recibos para recuperar testes.
