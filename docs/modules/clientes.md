---
tags: [fechou, module-spec, clientes, crm, retencao, dec-025]
created: 2026-10-19
updated: 2026-10-29
status: vigente
---

# Module Spec: `src/modules/clientes` (CRM 360 e Motor de Retenção Inteligente)

> **Objetivo deste documento:** Especificar de forma autocontida o subdomínio **`clientes`** (`RF-CLI-001` a `RF-CLI-004`), incluindo a gestão de fichas de clientes (`Cliente`), normalização de telefone, histórico de visitas em UTC wall-clock e o **Motor de Retenção Inteligente (`RetentionPolicy`)** aprovado na `DEC-025`.

---

## 1. Fronteira do Módulo e Modelos Prisma

- **Modelos de Escrita (Donos):** `Cliente` (`id`, `salonId`, `nome`, `telefone`, `ativo`, e na evolução `DEC-025`: `optOutComunicacao`).
- **Modelos Consultados via Ports de Leitura:** `Agendamento` (atendimentos com `status === 'finalizado'` para histórico/ciclo médio e agendamentos com `status === 'agendado'` ou `'em_atendimento'` para trava de agendamento futuro) e `MensagemDisparo` (para trava de *cooldown* de 15 dias).
- **Requisitos e Regras Atendidos:** `RF-CLI-001..004`, `BR-CLI-001..005`, `BR-CRM-001..004`, `DEC-009`, `DEC-010`, `DEC-011`, `DEC-025`.

```text
src/modules/clientes/
├── domain/
│   ├── services/PhoneNormalizer.ts        # Normaliza telefone em dígitos e valida formato BR
│   └── services/RetentionPolicy.ts        # Calcula ciclo médio de retorno e elegibilidade de reativação
├── application/
│   ├── ports/IClientesRepository.ts
│   └── use-cases/
│       ├── ListarClientesCrmUseCase.ts
│       ├── SalvarClienteUseCase.ts
│       ├── ObterHistoricoClienteUseCase.ts
│       └── ListarClientesParaReativarUseCase.ts
├── infrastructure/
│   └── PrismaClientesRepository.ts
└── index.ts
```

---

## 2. Regras Puras de Domínio (`domain/`)

### 2.1. `RetentionPolicy` (`BR-CRM-001` a `BR-CRM-004`, `DEC-025`)

```typescript
export interface ClienteRetentionInput {
  clienteId: string
  ativo: boolean
  optOutComunicacao: boolean
  telefone: string | null
  datasVisitasFinalizadasUTC: Date[]       // Atendimentos com status === 'finalizado' ordenados por dataHora asc
  temAgendamentoFuturoAtivo: boolean       // status IN ('agendado', 'em_atendimento') && dataHora >= hojeUTC
  dataUltimoDisparoPromoOuReativacaoUTC: Date | null
  hojeUTC: Date
  cicloDefaultSalaoDias?: number           // Default: 60 dias (2 meses)
  cooldownDias?: number                    // Default: 15 dias
}

export interface ClienteRetentionResult {
  cicloEsperadoDias: number
  origemCiclo: 'MEDIA_HISTORICA' | 'DEFAULT_SALAO'
  diasSemVir: number | null
  atrasadaParaRetorno: boolean
  elegivelParaDisparoReativacao: boolean
  motivoBloqueio?:
    | 'INATIVA'
    | 'OPT_OUT'
    | 'SEM_TELEFONE'
    | 'SEM_VISITA_FINALIZADA'
    | 'DENTRO_DO_CICLO'
    | 'AGENDAMENTO_FUTURO_ATIVO'
    | 'EM_COOLDOWN_15D'
}
```

#### Algoritmo Exato de `calcularCicloEsperado`:
1. Se `datasVisitasFinalizadasUTC.length >= 2`:
   - Calcula os intervalos em dias (`daysBetweenCivilDatesUTC`) entre visitas consecutivas $v_i$ e $v_{i+1}$.
   - Calcula a média aritmética arredondada `Math.round(somaIntervalos / qtdIntervalos)`.
   - Aplica *clamp* no intervalo `[7, 180]` dias (`origemCiclo: 'MEDIA_HISTORICA'`).
2. Se `datasVisitasFinalizadasUTC.length < 2`:
   - Retorna `cicloDefaultSalaoDias ?? 60` (`origemCiclo: 'DEFAULT_SALAO'`).

#### Algoritmo Exato de `elegivelParaDisparoReativacao` (`BR-CRM-002` + `BR-CRM-004`):
1. Se `!ativo` $\rightarrow$ `false` (`INATIVA`).
2. Se `optOutComunicacao` $\rightarrow$ `false` (`OPT_OUT`).
3. Se `!telefoneValido(telefone)` $\rightarrow$ `false` (`SEM_TELEFONE`).
4. Se `datasVisitasFinalizadasUTC.length === 0` $\rightarrow$ `false` (`SEM_VISITA_FINALIZADA`).
5. `diasSemVir = daysBetweenCivilDatesUTC(ultimaVisitaUTC, hojeUTC)`.
6. Se `diasSemVir < cicloEsperadoDias` $\rightarrow$ `false` (`DENTRO_DO_CICLO`).
7. Se `temAgendamentoFuturoAtivo === true` $\rightarrow$ `false` (`AGENDAMENTO_FUTURO_ATIVO`).
8. Se `dataUltimoDisparoPromoOuReativacaoUTC` existir e `daysBetweenCivilDatesUTC(dataUltimoDisparo, hojeUTC) < (cooldownDias ?? 15)` $\rightarrow$ `false` (`EM_COOLDOWN_15D`).
9. Caso contrário $\rightarrow$ `elegivelParaDisparoReativacao = true`.

---

## 3. Contratos HTTP das Rotas do Subdomínio

*Legenda RBAC (`src/lib/authz.ts`): `G` = `gestor`.*

| Rota Física (`src/app/api/**`) | Métodos | RBAC | Use Case | Status Codes |
| :--- | :---: | :---: | :--- | :--- |
| `/api/clientes` | `GET`, `POST` | `G` | `ListarClientesCrmUseCase` (exclui clientes dummy de bloqueio), `SalvarClienteUseCase` | `200`, `201`, `400` |
| `/api/clientes/[id]/historico` | `GET` | `G` | `ObterHistoricoClienteUseCase` (usa UTC wall-clock em `src/shared/civil-time`) | `200`, `404` |
| `/api/clientes/reativacao` *(Nova — DEC-025)* | `GET` | `G` | `ListarClientesParaReativarUseCase` (fila diária de clientes elegíveis + ciclo esperado + preview de mensagem) | `200` |

---

## 4. Matriz de Testes Obrigatórios do Módulo

1. **`RetentionPolicy.test.ts` (`domain`):**
   - Cliente com 1 visita `'finalizado'` há 62 dias $\rightarrow$ usa fallback `60 dias`, `atrasadaParaRetorno: true`, `elegivel: true`.
   - Cliente com 3 visitas a cada 30 dias que está há 35 dias sem vir $\rightarrow$ média histórica `30 dias`, `atrasadaParaRetorno: true`, `elegivel: true`.
   - **Caso de Borda `EC-CRM-01`:** Cliente há 70 dias sem vir, mas com agendamento `'agendado'` futuro $\rightarrow$ `elegivel: false` (`AGENDAMENTO_FUTURO_ATIVO`).
   - **Caso de Borda `EC-CRM-02`:** Cliente há 70 dias sem vir, mas recebeu promoção há 10 dias $\rightarrow$ `elegivel: false` (`EM_COOLDOWN_15D`).
2. **`ObterHistoricoClienteUseCase.test.ts` (`application`):**
   - Verifica formatação de datas em UTC wall-clock e filtro estrito por `salonId`.

## Implementação WP-005 / DA-01.A

A fila calcula retenção em domínio puro e consulta somente mensagens realmente `ENVIADO` para o cooldown; preparação de campanha/link não constitui envio. `optOutComunicacao`, parâmetros do salão e histórico ficam tenant-scoped. A WP-006 revalida elegibilidade sob lock imediatamente antes do webhook. Evidência PostgreSQL: `tests/integration/financial.test.ts`, `tests/integration/agenda.test.ts` e `tests/integration/comunicacao.test.ts`.

## Acabamento arquitetural — 2026-10-26

PrismaClientesRepository.retentionCandidates carrega dados escopados; ClientesUseCases.queue aplica RetentionPolicy, separa elegíveis/bloqueados e ordena por atraso. DTOs de entrada e saída são explícitos. Evidências e limites em [relatório](../archive/execution-2026-11-05/ARCHITECTURE-COMPLETION-2026-10-26.md).

## Extensão v3 (2026-10-29, proposta; ainda não implementada)

Fonte: [Business-Rules](../product/Business-Rules.md) 1.4–1.6, [PRD](../product/PRD.md) § 3.7, ADRs DEC-026..030 (propostas). Telas em [INVENTORY-V3](../prototypes/ui-exploration-20261028/INVENTORY-V3.md); rotas em [API-CONTRACTS](../specs/mvp-v3/API-CONTRACTS.md) § v3. Campos de schema abaixo são propostas para a spec de backend; migração só no pacote do marco.

### Regras e requisitos
`BR-CLI-006..010`, faltas na ficha (`BR-AGE-010`), `RF-CLI-005`, `RF-CLI-006`, projeção sem total gasto para recepcionista (`DEC-027`).

### Schema proposto
- `Cliente`: `email?`, `aniversarioDia?`, `aniversarioMes?`, `origem?` (instagram, indicacao, google, passou_na_frente, outro), `criadoPor` (publico, profissional, balcao).
- `ClienteCuidado`: `salonId`, `clienteId`, `tipo` (alergia, gestacao, quimica, sensibilidade, livre), `texto`, `consentimentoEm`, `consentimentoOrigem` (link, balcao), `removidoEm?` (`BR-CLI-007`).
- `ClienteAnotacaoTecnica`: `salonId`, `clienteId`, `agendamentoId`, `autorProfissionalId`, `texto`, `criadoEm` (`BR-CLI-009`).
- `VerificacaoTelefone`: código de 6 dígitos com hash, expiração 10 min, 5 tentativas (`BR-CLI-008`).
- `LinkPessoalCliente`: token assinado de uso da própria cliente, gerado no agradecimento (`BR-CLI-010`).

### Casos de uso novos
`CompletarPerfilClienteUseCase` (pós-confirmação), `RegistrarCuidadoComConsentimentoUseCase`, `ExcluirCuidadosUseCase`, `RegistrarAnotacaoTecnicaUseCase` (no fechamento), `IniciarVerificacaoTelefoneUseCase` / `ConfirmarVerificacaoTelefoneUseCase`, `ResolverLinkPessoalUseCase`, `BuscarClientesParaProfissionalQuery` (só nome, telefone e visitas, `BR-AGE-012`), `FichaClienteQuery` com faltas recentes e projeção por papel.

### Testes obrigatórios
Cuidado sem consentimento não grava; exclusão a pedido; fluxo público sem verificação não expõe dados; link pessoal expirado/alheio recusado; busca da profissional não retorna histórico nem total gasto.
