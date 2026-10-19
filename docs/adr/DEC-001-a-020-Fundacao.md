---
tags: [fechou, adr, foundation, dec-001, dec-020]
created: 2026-07-21
updated: 2026-10-19
status: vigente
---

# DEC-001 a DEC-020 — Decisões Arquiteturais Fundacionais

> **Objetivo deste documento:** Consolidar as decisões fundacionais do **Fechou** (`DEC-001` a `DEC-020`) com regras explícitas de conformidade (`DO` / `DON'T`) e critérios de verificação automatizada para agentes de IA.

---

## DEC-001 e DEC-002: Gates de Prontidão Produtiva e Go-Live
- **Status:** Vigente
- **Decisão:** Aprovação local de build/testes mockados não equivale a prontidão produtiva (`DEC-001`). Nenhum go-live ocorre sem comprovação de convite, agenda/bloqueios, precisão financeira, migrations e E2E autenticado (`DEC-002`).

---

## DEC-003 e DEC-018: Persistência PostgreSQL em Centavos e Basis Points (`Int`)
- **Status:** Vigente
- **Contexto:** Evitar erros de ponto flutuante IEEE 754 em cálculos de comissão e saldo.
- **Decisão:** Colunas monetárias (`precoBase`, `preco`, `valorFixo`, `valorTotal`, `valorServicos`, `valorGorjeta`, `valorItem`, `valor`, `saldoAPagar`, `aluguelMensal`) são persistidas como inteiros em **centavos (`Int`)** e percentuais (`percentualA/B/C`) em **basis points (`Int`)** no PostgreSQL, com conversão transparente pela Client Extension em [`src/lib/db.ts`](../../src/lib/db.ts).

---

## DEC-004: Motor de Comissões Isolado no Domínio
- **Status:** *Superseded por [`DEC-024`](DEC-024-Monolito-Modular-Clean-Hexagonal.md)* (mantido em `src/domain/comissao/ComissionEngine.ts` e migrado na Onda 1 para `src/modules/financeiro/domain/comissao/`).

---

## DEC-005 e DEC-016: Transações `Serializable` com Retry (`P2034`) e Horário Civil UTC
- **Status:** Vigente
- **Contexto:** Duplo clique ou reservas simultâneas no mesmo horário podem gerar *double-booking*, duplicação de comissão ou saldo negativo (`RNF-CON-001`, `BR-AGE-003`, `BR-FIN-007`).
- **Decisão:**
  1. Toda escrita crítica em `agenda` (criar, reagendar, bloquear) e `financeiro` (fechar comanda, pagar saldo) deve rodar dentro de `withSerializableRetry(() => db.$transaction(async (tx) => { ... }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }))`.
  2. Horários operacionais são representados como horário civil em componentes UTC (`src/lib/agenda-time.ts` $\rightarrow$ `src/shared/civil-time`).
- **Regras para o Agente:**
  - **DO:** Sempre passar `{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }` como 2º argumento de `db.$transaction`.
  - **DON'T:** Nunca envolver `db.$transaction` em `withSerializableRetry` omitindo o `isolationLevel` (o default do Prisma é `ReadCommitted`).
- **Verificação:** Teste de Arquitetura `ARCH-005`.

---

## DEC-006: Allowlist Fechada de Autorização (`src/lib/authz.ts`)
- **Status:** Vigente
- **Decisão:** Toda rota web e `/api/*` passa pela matriz declarativa de `src/lib/authz.ts` (`public` / `authenticated` / `gestor` / `profissional` / `deny` por default).

---

## DEC-007: Design System *Rose Luxury* em Tailwind CSS v4 (CSS-First)
- **Status:** Vigente
- **Decisão:** O projeto utiliza **Tailwind CSS v4** configurado via `@import "tailwindcss";` e `@theme` em [`src/app/globals.css`](../../src/app/globals.css).

---

## DEC-008 e DEC-014: Sessão Stateless no Edge Middleware e Contexto por Headers
- **Status:** Vigente
- **Decisão:** [`src/middleware.ts`](../../src/middleware.ts) valida o cookie JWT `fechou-session` (via `jose`), aplica a matriz RBAC e injeta `x-salon-id`, `x-user-id`, `x-user-email`, `x-user-role` e `x-profissional-id` nos headers da request.
- **Regras para o Agente:**
  - **DO:** Extrair contexto nos Route Handlers exclusivamente dos headers (`getSalonId`, `getUserRole`, `getProfissionalId`).
  - **DON'T:** Proibido chamar `getSession()` diretamente dentro de Route Handlers privados.
- **Verificação:** Teste de Arquitetura `ARCH-006`.

---

## DEC-009: Agendamento Público Sem Senha
- **Status:** Vigente
- **Decisão:** A cliente agenda informando apenas Nome e Telefone/WhatsApp (`BR-CLI-001`), reutilizando ou criando o registro de `Cliente` pelo telefone dentro do `salonId` (`BR-CLI-002`).

---

## DEC-010: Exclusão Lógica (`ativo: false`) em Cadastros Mestres
- **Status:** Vigente
- **Decisão:** `Profissional`, `Servico`, `Adicional` e `Cliente` nunca sofrem `DELETE` físico; são inativados com `ativo: false` (`BR-CAD-004`).

---

## DEC-011: Isolamento Multi-Tenant via Row-Level `salonId`
- **Status:** Vigente
- **Decisão:** Todas as tabelas operacionais possuem `salonId`. Toda query, update, delete ou vínculo N:N exige `salonId` explícito e validação de que todas as FKs relacionadas pertencem ao mesmo `salonId` (`BR-TEN-001`, `BR-TEN-002`).
- **Verificação:** `ARCH-006` + Testes Cross-Tenant.

---

## DEC-012, DEC-013 e DEC-015: Sublocadas, Modos de Adicional e Pagamentos
- **`DEC-012` (Vigente):** Suporte a `tipoVinculo: 'comissionada' | 'sublocada'` e `geraFinanceiro` / `aluguelMensal`.
- **`DEC-013` (Vigente):** Suporte aos 3 modos de comissão de adicionais (`modoComissao: 'herda' | 'proprio' | 'fixo'`).
- **`DEC-015` (Vigente):** Relação 1:N em `Pagamento` com registro unitário no fechamento atual e `Ledger` append-only.

---

## DEC-017 a DEC-020: Evolução Arquitetural e de Produto
- **`DEC-017` (*Superseded por DEC-024*):** Substituída pelo particionamento nos 6 subdomínios (`src/modules/*`).
- **`DEC-019` (*Superseded por DEC-021*):** Substituída pela autonomia escopada do portal profissional.
- **`DEC-020` (*Consolidada na DEC-025*):** Visão de produto consolidada nos 3 pilares do PRD.
