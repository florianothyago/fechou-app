---
tags: [fechou, adr, dec-027, identidade, rbac, recepcionista, financeiro]
created: 2026-10-29
updated: 2026-11-06
status: vigente
---

# DEC-027 — Papel de recepcionista e projeção de dados por papel

> **Objetivo deste documento:** Definir o papel `recepcionista` (`BR-AUT-007`) e a regra técnica que esconde dinheiro de quem não deve vê-lo (`BR-FIN-010`, `BR-AUT-007`) no servidor, não só na tela.

**Status:** Vigente — aprovada por Thyago em 2026-10-29 ("todas decisoes estao de acordo").

---

## 1. Contexto e Problema
- Hoje há dois papéis (`gestor`, `profissional`, `BR-AUT-001`). O lab v3 tem a recepcionista no balcão: marca, encaixa, remarca, registra chegada e fecha comanda, sem ver dinheiro do salão.
- A profissional deve ver só a própria parte no fechamento, no recibo e nos ganhos (`BR-FIN-010`).
- Esconder valores só na interface vaza dados pela API (qualquer um abre a aba de rede).

## 2. Decisão Técnica
1. **Novo papel `recepcionista`** no JWT (`role`) e no RBAC de `src/lib/authz.ts`, com allowlist própria (`BR-AUT-002`):
   - Pode: Início, Agenda (marcar, encaixar, remarcar, cancelar, chegada `BR-AGE-015`, não compareceu), Clientes e ficha (sem total gasto), fila de mensagens e mensagem direta, fechar comanda.
   - Não pode: Financeiro, repasses, caixa, Cadastros, Configurações, campanhas, mensagens automáticas.
   - Acesso criado por convite, igual à profissional (`DEC-023`), com `purpose: 'invite'` e `role: 'recepcionista'`; sem `profissionalId`.
2. **Projeção por papel no servidor.** Cada leitura com dinheiro passa por uma função pura de projeção (`projetarPara(papel, dado)`) na camada `application` do módulo dono:
   - `gestor`: tudo.
   - `profissional`: só o próprio valor (comissão + gorjeta) nos próprios atendimentos; nunca a divisão nem a parte do salão.
   - `recepcionista`: nenhum valor de comissão, divisão, lucro, saldo, repasse, despesa, total gasto ou caixa; vê itens e totais necessários para cobrar as comandas dos atendimentos do dia (incluindo desconto/gorjeta na composição). Esclarecimento de Thyago em 2026-11-06, registrado em [DECISIONS](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-06--cobrança-pela-recepção).
   - O campo omitido **não vai na resposta** (nem como `null` com outro significado).
3. **Fechamento pela recepcionista** executa o mesmo caso de uso (`BR-AGE-008`, `Serializable`); só a resposta é projetada.
4. **Gestora no celular** (`BR-AUT-008`) não é papel novo: é a mesma sessão `gestor`; o corte de telas é de interface.

## 3. Regras de Conformidade para Agentes (`DO` / `DON'T`)
- **DO:** Testar cada rota nova para os três papéis e para outro salão (`BR-PRO-006`).
- **DO:** Projetar no servidor; a tela só reflete o que recebeu.
- **DON'T:** Reaproveitar o DTO da gestora para outro papel escondendo campos no componente.
- **DON'T:** Dar à recepcionista acesso a `/api/saldos/*`, `/api/financeiro/*`, `/api/configuracoes*`, `/api/crm/campanhas*`.

## 4. Verificação Automatizada
- Testes de RBAC (`middleware.rbac.test.ts`): allowlist da recepcionista; rotas proibidas → `403`.
- Testes de projeção: resposta para `profissional` e `recepcionista` não contém as chaves de divisão, saldo do salão nem total gasto (verificação por chave, não por valor).
- Teste de convite com `role: 'recepcionista'` recusado como sessão (`DEC-023`).
