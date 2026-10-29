---
tags: [fechou, module-spec, financeiro, comissoes, ledger, saldos, caixa, dec-021, dec-025]
created: 2026-10-19
updated: 2026-10-29
status: vigente
---

# Module Spec: `src/modules/financeiro` (Fechamento, Comissões, Ledger, Saldos e Visão Dia/Mês)

> **Objetivo deste documento:** Especificar de forma autocontida o subdomínio **`financeiro`** (`RF-FIN-001` a `RF-FIN-006`), cobrindo o `ComissionEngine` (sobre valor bruto), a regra de `100%` da gorjeta para a executora (`DEC-025`), o fechamento atômico de comanda (`Pagamento`, `Comissao`, `ComissaoBeneficiario`, `Ledger`, `SaldoProfissional`), pagamento de saldo profissional e as visões financeiras do **Dia** e do **Mês** em UTC wall-clock.

---

## 1. Fronteira do Módulo e Modelos Prisma

- **Modelos de Escrita (Donos):** `Pagamento`, `Comissao`, `ComissaoBeneficiario`, `Ledger`, `SaldoProfissional` (`saldoAPagar`).
- **Modelos Atualizados na Mesma Transação de Fechamento:** `Agendamento` (`status: 'agendado' -> 'finalizado'`).
- **Eventos Emitidos para `comunicacao`:** `atendimento.concluido` (após commit do fechamento de comanda).
- **Requisitos e Regras Atendidos:** `RF-FIN-001..006`, `BR-AGE-008..009`, `BR-COM-001..012`, `BR-FIN-001..009`, `DEC-002`, `DEC-003`, `DEC-005`, `DEC-012`, `DEC-013`, `DEC-021`, `DEC-025`.

```text
src/modules/financeiro/
├── domain/
│   ├── comissao/
│   │   ├── ComissionEngine.ts             # Motor puro de 3 vias (A/B/C), parceria, adicional ('herda'|'proprio'|'fixo'), sublocada
│   │   ├── types.ts
│   │   └── GorjetaPolicy.ts               # Regra DEC-025: 100% da valorGorjeta para a profissional executora
│   └── services/ResumoFinanceiroCalculator.ts # Cálculos puros de Resumo do Dia e DRE do Mês
├── application/
│   ├── ports/IFinanceiroRepository.ts
│   └── use-cases/
│       ├── FecharAtendimentoUseCase.ts
│       ├── PagarSaldoProfissionalUseCase.ts
│       ├── ObterSaldosProfissionaisUseCase.ts
│       ├── ObterResumoFinanceiroDiaEMesUseCase.ts
│       ├── ObterHistoricoFinanceiroUseCase.ts
│       └── ObterResumoPortalProfissionalUseCase.ts
├── infrastructure/
│   └── PrismaFinanceiroRepository.ts      # Executa fechar e pagar em withSerializableTx (IsolationLevel.Serializable)
└── index.ts
```

---

## 2. Regras Puras de Domínio e Invariantes (`domain/`)

### 2.1. `ComissionEngine` sobre Valor Bruto (`BR-COM-001` a `BR-COM-012`, `DEC-025`)
1. **Base de Cálculo Bruta (`BR-COM-012`):** As fatias `percentualA (salao)`, `percentualB (produto)` e `percentualC (execucao)` incidem sobre o valor do item (`valorFinal` / `preco`), sem desconto de taxa de maquininha. *(O arquivo morto `src/lib/calcFatias.ts` é removido no `WP-001`).*
2. **Os 3 Modelos de Execução e Fornecimento de Insumo:**
   - **Produto do Salão (`fornecedorId === null`):** Salão recebe `A + B`; Profissional executora recebe `C`.
   - **Profissional traz Produto e Executa (`fornecedorId === executanteId`):** Salão recebe `A`; Profissional executora recebe `B + C`.
   - **Parceria (`fornecedorId !== null && fornecedorId !== executanteId`):** Salão recebe `A`; Fornecedora recebe `B`; Executora recebe `C`.
3. **Modos de Adicional (`modoComissao: 'herda' | 'proprio' | 'fixo'` — `DEC-013`):**
   - `'herda'`: aplica `reguaPrincipal` do serviço.
   - `'proprio'`: aplica `reguaPropria` (`ReguaComissaoAdicional`).
   - `'fixo'`: credita `valorFixo` para a executora e o restante para o salão.
4. **Profissional Sublocada (`BR-COM-006`, `DEC-012`):**
   - Se `profissional.tipoVinculo === 'sublocada' && profissional.aluguelMensal > 0`: registra `Ledger` com `tipoMovimento: 'receita_sublocada'`, sem gerar rateio ordinário em `Comissao`/`SaldoProfissional`.

### 2.2. Regra de Gorjeta (`GorjetaPolicy` — `BR-FIN-004`, `DEC-025`)
- Se `valorGorjeta > 0`:
  - A gorjeta **não** passa pelo rateio percentual A/B/C do salão;
  - `100%` de `valorGorjeta` é somado ao incremento de `SaldoProfissional.saldoAPagar` da profissional executora principal (`agendamento.profissionalId`) — quando não sublocada;
  - Na tabela `Pagamento`, grava `valorGorjeta = gorjeta`, `valorServicos = valorTotal` e `valorTotal = valorTotal + gorjeta`.
  - No `Ledger`, registra a passagem auditável da gorjeta sem inflar o `lucroSalao`.

### 2.3. Isolamento `Serializable` Obrigatório (`RNF-CON-001`, `ARCH-005`)
As 2 mutações financeiras abaixo **devem** usar `withSerializableTx` (que injeta `Prisma.TransactionIsolationLevel.Serializable`):
1. **`FecharAtendimentoUseCase` (`POST /api/atendimentos/fechar`):**
   - Valida ownership (`DEC-021`): se `actor.role === 'profissional'` e `agendamento.profissionalId !== actor.profissionalId`, retorna `403`.
   - Dentro da transação `Serializable`, executa `tx.agendamento.updateMany({ where: { id: agendamentoId, salonId, status: 'agendado' }, data: { status: 'finalizado' } })`; se `count === 0`, aborta (`AGENDAMENTO_JA_FECHADO`).
   - Persiste `Pagamento`, `Comissao`, `ComissaoBeneficiario`, `Ledger` (`'receita'`, `'comissao_profissional'`) e `upsert` de `SaldoProfissional` (`saldoAPagar` incrementado pela comissão + `100%` da `valorGorjeta`).
2. **`PagarSaldoProfissionalUseCase` (`POST /api/saldos/pagar`):**
   - Dentro da transação `Serializable`, executa `tx.saldoProfissional.updateMany({ where: { profissionalId, salonId, saldoAPagar: { gte: valorRepasse } }, data: { saldoAPagar: { decrement: valorRepasse } } })`; se `count === 0`, aborta (`SALDO_INSUFICIENTE`).
   - Cria lançamento no `Ledger` (`tipoMovimento: 'pagamento_profissional'`, `valor: -valorRepasse`).

---

## 3. Contratos HTTP das Rotas do Subdomínio (6 Rotas Físicas)

*Legenda RBAC (`src/lib/authz.ts`): `A` = `authenticated` (`gestor` + `profissional`), `G` = `gestor`, `R` = `profissional`.*

| Rota Física (`src/app/api/**`) | Métodos | RBAC | Use Case / Handler | Status Codes |
| :--- | :---: | :---: | :--- | :--- |
| `/api/atendimentos/fechar` | `POST` | `A` | `FecharAtendimentoUseCase` (`Serializable` + gorjeta 100% + hook `atendimento.concluido`) | `200`, `400`, `401`, `403`, `404` |
| `/api/saldos` | `GET` | `G` | `ObterSaldosProfissionaisUseCase` (lista `saldoAPagar` por profissional e `totalGeral`) | `200` |
| `/api/saldos/pagar` | `POST` | `G` | `PagarSaldoProfissionalUseCase` (`Serializable`) | `200`, `400`, `401`, `404` |
| `/api/resumo` | `GET` | `G` | `ObterResumoFinanceiroDiaEMesUseCase` (Visão do **Dia** e DRE do **Mês** em UTC wall-clock) | `200` |
| `/api/historico` | `GET` | `G` | `ObterHistoricoFinanceiroUseCase` (`?data=YYYY-MM-DD` ou `?periodo=semana\|mes\|ano` em UTC wall-clock) | `200` |
| `/api/profissional/me` | `GET` | `R` | `ObterResumoPortalProfissionalUseCase` (perfil, `salonSlug`, resumo de atendimentos e `saldoAPagar`) | `200`, `403`, `404` |

---

## 4. Matriz de Testes Obrigatórios do Módulo

1. **`ComissionEngine.test.ts` e `GorjetaPolicy.test.ts` (`domain`):**
   - Cobre produto do salão, produto da profissional, parceria, modos de adicional (`'herda'`, `'proprio'`, `'fixo'`), sublocada e verifica que `valorGorjeta` vai 100% para `saldoAPagar` da executora.
2. **`FecharAtendimentoUseCase.test.ts` (`application`):**
   - Garante bloqueio contra duplo fechamento (`AGENDAMENTO_JA_FECHADO`);
   - Garante que `profissional` não fecha comanda de outra profissional (`403`);
   - Garante crédito de `comissao + valorGorjeta` em `SaldoProfissional.saldoAPagar`.
3. **`PagarSaldoConcurrency.integration.test.ts` (`infrastructure`):**
   - Duas chamadas simultâneas `Promise.allSettled` tentando sacar 100% do mesmo `SaldoProfissional` em transação `Serializable`: exatamente 1 sucede e 1 falha com `SALDO_INSUFICIENTE`, nunca deixando `saldoAPagar < 0`.

## Implementação WP-002 / DA-01.A

Fechamento, repasse, estorno, despesa e caixa executam pela fachada financeira com persistência `Serializable`. Fechamento persiste `atendimento.concluido` e recibo na mesma transação do negócio; nenhum worker/webhook roda dentro dela. As provas de fechamento/repasse/estorno, gorjeta, assistente, tenant e UTC ficam em `tests/integration/financial.test.ts` (PostgreSQL real descartável). A matriz histórica de rotas acima foi reconciliada no inventário executável das waves.

## Extensão v3 (2026-10-29, proposta; ainda não implementada)

Fonte: [Business-Rules](../product/Business-Rules.md) 1.4–1.6, [PRD](../product/PRD.md) § 3.7, ADRs DEC-026..030 (propostas). Telas em [INVENTORY-V3](../prototypes/ui-exploration-20261028/INVENTORY-V3.md); rotas em [API-CONTRACTS](../execution/mvp-finalization/API-CONTRACTS.md) § v3. Campos de schema abaixo são propostas para a spec de backend; migração só no pacote do marco.

### Regras e requisitos
`BR-FIN-010..014`, `RF-FIN-006..010`, projeção por papel (`DEC-027`).

### Schema proposto
- `FechamentoCaixa` ampliado: por forma (`esperado`, `informado`, `diferenca`, `motivo`), `trocoInicial`, `despesasGaveta`, `comandasAbertas` (pendências), `fechadoPor`, `fechadoEm`; imutável depois de fechado; correção por `AjusteCaixa`.
- `Despesa`: `descricao`, `valorCentavos`, `origem` (gaveta, pix, cartao), `tipo` (fixa, variavel), `competencia`, `pagaEm`, `recorrenteId?`.
- `DespesaRecorrente`: `descricao`, `valorCentavos?` (nulo = valor varia, só lembra), `diaDoMes`, `origem`, `ativa`.
- `RegraRepasse` por profissional: `frequencia` (diaria, semanal, quinzenal, mensal), `diaSemana?`, `hora?`.
- `Pagamento` (repasse) aceita valor parcial; `saldoAPagar` nunca negativo (`BR-FIN-007`).

### Casos de uso novos
`ConferirCaixaUseCase` / `FecharCaixaUseCase` (por forma, motivo obrigatório), `LancarDespesaUseCase`, `GerarDespesasRecorrentesJob` (diário, fuso do salão), `PagarRepasseParcialUseCase`, `DefinirRegraRepasseUseCase`, `VisaoGeralFinanceiraQuery` (indicadores, acumulado e previsão, meta, ranking de serviços e profissionais, clientes novas/retorno, ocupação por hora), `VisaoMesCompetenciaQuery` (`BR-FIN-013`) e `ExportarPlanilhaMesQuery` (CSV), `GanhosProfissionalQuery` (só a própria parte), `ExtratoProfissionalQuery`.

### Eventos novos
`caixa.fechado`, `despesa.lancada`, `repasse.registrado`.

### Testes obrigatórios
Diferença sem motivo recusada; pagamento após fechamento vai para o dia seguinte; repasse parcial concorrente sem saldo negativo; recorrente fixa lançada uma vez por mês (idempotente); visão do mês por competência bate com a soma dos atendimentos; projeção da profissional sem divisão.
