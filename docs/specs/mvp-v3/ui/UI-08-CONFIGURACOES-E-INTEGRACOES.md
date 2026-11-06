---
id: UI-08
status: specified
date: 2026-10-29
marco: M6 (seções) e M7 (Integrações)
executor: claude-sonnet-5.5-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-08 — Configurações e Integrações

Resultado: a gestora ajusta o salão no computador numa tela com seções, busca, "o que falta", prévia ao vivo da agenda online e das mensagens, histórico de alterações e a conexão do WhatsApp; no celular vê o resumo e o aviso de que ajustes completos ficam no computador (`BR-AUT-008`). Regras comuns em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md).

## Telas de referência
`desk-39-configuracoes-pend` … `desk-48-configuracoes-hist`, `gm-07-configuracoes` ([INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)). Lab: `v3-desk-cfg.js`.

## Pacote de contexto
[API-CONTRACTS](../API-CONTRACTS.md) § Cadastros e configurações e § Integração; [identidade](../../../modules/identidade.md) § Extensão v3; `BR-AGE-011/013/014`, `BR-CRM-001/004`, `BR-AUT-007`, `BR-MSG-005/006`, `BR-FIN-012/014`.

## Tarefas e aceite

1. **M6.UI-CONFIG — seções:** navegação por seção com busca, "o que falta" (pendências), Salão, Horários e feriados, Escala, Agenda online com prévia do link, Mensagens com prévia renderizada, Dinheiro (troco, regra de repasse), Acessos (convites de profissional e recepcionista), Histórico; resumo no celular. AC: salvar por seção com Desfazer; valores fora da faixa mostram o erro do servidor; histórico mostra autora, antes e depois; recepcionista não acessa.
2. **M7.UI-INTEGRACOES — WhatsApp e e-mail:** estado da conexão, botão **"Conectar WhatsApp"** (*Embedded Signup*), número exibido, uso do mês (franquia e excedente), estado do e-mail. AC: sem integração mostra o modo de 1 clique (`wa.me`) como ativo; erro de conexão com ação clara; nenhum segredo exibido.

**Desvio declarado em relação ao lab:** a seção Integrações do lab pede para colar a URL do webhook; a v3 implementa "Conectar WhatsApp" (`DEC-026`). Aprovado por Thyago em 2026-10-29.

## Não escopo
Escolha do provedor (D-05); cobrança da franquia (PRICE-TERMS).
