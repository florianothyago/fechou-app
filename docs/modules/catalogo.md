---
tags: [fechou, module-spec, catalogo, servicos, profissionais, upsell, reguas]
created: 2026-10-19
updated: 2026-10-29
status: vigente
---

# Module Spec: `src/modules/catalogo` (Profissionais, Serviços, Upsells e Réguas)

> **Objetivo deste documento:** Especificar de forma autocontida o subdomínio **`catalogo`** (`RF-CAT-001` a `RF-CAT-004`), cobrindo os modelos Prisma (`Profissional`, `Servico`, `Adicional`, `ServicoAdicional`, `ReguaComissao`, `ReguaComissaoAdicional`), validações de domínio, Ports, Use Cases, contratos HTTP das rotas reais e testes.

---

## 1. Fronteira do Módulo e Modelos Prisma

- **Modelos de Escrita (Donos):** `Profissional`, `Servico`, `Adicional`, `ServicoAdicional`, `ReguaComissao`, `ReguaComissaoAdicional`.
- **Requisitos e Regras Atendidos:** `RF-CAT-001..004`, `BR-TEN-001`, `BR-TEN-002`, `BR-CAD-001..005`, `BR-COM-002`, `BR-COM-007`, `BR-COM-010`, `DEC-010`, `DEC-012`, `DEC-013`.

```text
src/modules/catalogo/
├── domain/
│   ├── entities/ReguaComissaoPolicy.ts    # Valida percentualA + percentualB + percentualC === 100
│   ├── entities/AdicionalPolicy.ts        # Valida modoComissao: 'herda' | 'proprio' | 'fixo'
│   └── entities/ProfissionalPolicy.ts     # Valida tipoVinculo: 'comissionada' | 'sublocada'
├── application/
│   ├── ports/ICatalogoRepository.ts
│   └── use-cases/
│       ├── GerenciarProfissionalUseCase.ts
│       ├── GerenciarServicoUseCase.ts
│       ├── GerenciarAdicionalUseCase.ts
│       ├── VincularServicoAdicionalUseCase.ts
│       ├── GerenciarReguaComissaoUseCase.ts
│       └── ConsultarCatalogoPublicoUseCase.ts
├── infrastructure/
│   └── PrismaCatalogoRepository.ts
└── index.ts
```

---

## 2. Invariantes de Domínio e Segurança (`domain/` & `application/`)

1. **Consistência Matemática da Régua de 3 Vias (`ReguaComissaoPolicy` — `BR-COM-010`):**
   - `percentualA >= 0`, `percentualB >= 0`, `percentualC >= 0`.
   - `Math.abs((percentualA + percentualB + percentualC) - 100) <= 0.01`. Caso contrário, lança `ValidationError('A soma dos percentuais A + B + C deve ser 100%')`.
2. **Modos de Comissão do Adicional (`AdicionalPolicy` — `BR-COM-007`, `DEC-013`):**
   - `'herda'`: herda a `ReguaComissao` do serviço principal no fechamento.
   - `'proprio'`: utiliza régua própria em `ReguaComissaoAdicional` (`percentualA + percentualB + percentualC === 100`).
   - `'fixo'`: utiliza `valorFixo >= 0 && valorFixo <= preco`.
3. **Vínculo de Profissional (`ProfissionalPolicy` — `BR-CAD-003`, `DEC-012`):**
   - `tipoVinculo`: `'comissionada' | 'sublocada'`, `aluguelMensal >= 0` e flag `geraFinanceiro: boolean`.
4. **Prevenção de IDOR Cross-Tenant no Vínculo `ServicoAdicional` (`VincularServicoAdicionalUseCase` — `BR-TEN-002`):**
   - Ao vincular `servicoId` e `adicionalId`, o repositório **deve** validar que **tanto** `Servico` (`id: servicoId, salonId, ativo: true`) **quanto** `Adicional` (`id: adicionalId, salonId, ativo: true`) pertencem ao mesmo `salonId` da sessão. Se qualquer um não pertencer ao `salonId` ou estiver inativo, retorna `NotFoundError` (`404`).
5. **Exclusão Lógica Obrigatória (`BR-CAD-004`, `DEC-010`):**
   - `DELETE` em `Profissional`, `Servico` e `Adicional` aplica `ativo = false` escopado por `salonId` (bloqueando se houver agendamentos ativos `'agendado'`).

---

## 3. Contratos HTTP das Rotas do Subdomínio (9 Rotas Físicas)

*Legenda RBAC (`src/lib/authz.ts`): `P` = `public`, `G` = `gestor`, `R` = `profissional`.*

| Rota Física (`src/app/api/**`) | Métodos | RBAC | Responsabilidade | Status Codes |
| :--- | :---: | :---: | :--- | :--- |
| `/api/profissionais` | `GET`, `POST`, `PUT`, `DELETE` | `G` | CRUD de profissionais do salão; `DELETE ?id=...` aplica `ativo = false`. | `200`, `201`, `400`, `404` |
| `/api/servicos` | `GET`, `POST`, `PUT`, `DELETE` | `G` | CRUD de serviços do salão; `DELETE ?id=...` aplica `ativo = false`. | `200`, `201`, `400`, `404` |
| `/api/servicos/[id]/reguas` | `GET` | `G` | Lista as réguas (`ReguaComissao`) de um serviço do `salonId`. | `200`, `404` |
| `/api/servicos/upsell` | `POST`, `DELETE` | `G` | Vincula/desvincula `adicionalId` a `servicoId` validando ambos no `salonId` (`BR-TEN-002`). | `201`/`200`, `400`, `404`, `409` |
| `/api/adicionais` | `GET`, `POST`, `PUT`, `DELETE` | `G` | CRUD de adicionais (`modoComissao`: `'herda' \| 'fixo' \| 'proprio'`). | `200`, `201`, `400`, `404` |
| `/api/reguas` | `GET`, `POST`, `PUT`, `DELETE` | `G` | CRUD de `ReguaComissao` (`tipo: 'servico'`) e `ReguaComissaoAdicional` (`tipo: 'adicional'`). | `200`, `201`, `400`, `404` |
| `/api/agendar/[slug]` | `GET` | `P` | `ConsultarCatalogoPublicoUseCase` por `slug` (suporta `?profissional=[id]` — `DEC-022`). | `200`, `404` |
| `/api/agenda/publica` | `GET` | `P` | Alias público por `?slug=...` (delega para `ConsultarCatalogoPublicoUseCase`). | `200`, `400`, `404` |
| `/api/profissional/servicos` | `GET` | `R` | Lista serviços ativos executados pela profissional autenticada em atendimentos `'finalizado'`. | `200`, `403`, `404` |

---

## 4. Matriz de Testes Obrigatórios do Módulo

1. **`ReguaComissaoPolicy.test.ts` (`domain`):** Rejeita somas $\neq 100\%$ e valores negativos; aprova `percentualA + percentualB + percentualC === 100`.
2. **`VincularServicoAdicionalUseCase.test.ts` (`application`):**
   - **Teste Anti-IDOR (`BR-TEN-002`):** Tentar vincular `servicoId` do Salão A com `adicionalId` do Salão B falha com `NotFoundError` (`404`).
3. **`GerenciarCatalogoSoftDelete.test.ts` (`application`):** Garante inativação com `ativo: false` preservando referências históricas.

## Implementação WP-004

Catálogo possui fronteiras domain/application/infrastructure e as rotas existentes delegam pela fachada. Vínculos de upsell validam serviço e adicional ativos no mesmo salão na transação Serializable; exclusões lógicas preservam histórico. A suite PostgreSQL `tests/integration/identity-catalog.test.ts` verifica ownership, concorrência e soft-delete.

## Acabamento arquitetural — 2026-10-26

Ports e aplicação expõem 20 operações nomeadas com DTOs, sem resource/method/URLSearchParams. A política de entrada é pura e centralizada no domínio; ownership e checks do snapshot permanecem transacionais no adaptador. Evidências e limites em [relatório](../archive/execution-2026-11-05/ARCHITECTURE-COMPLETION-2026-10-26.md).

## Extensão v3 (2026-10-29, proposta; ainda não implementada)

Fonte: [Business-Rules](../product/Business-Rules.md) 1.4–1.6, [PRD](../product/PRD.md) § 3.7, ADRs DEC-026..030 (propostas). Telas em [INVENTORY-V3](../prototypes/ui-exploration-20261028/INVENTORY-V3.md); rotas em [API-CONTRACTS](../specs/mvp-v3/API-CONTRACTS.md) § v3. Campos de schema abaixo são propostas para a spec de backend; migração só no pacote do marco.

### Regras e requisitos
`BR-CAD-006` (fotos), vitrine pública, `RF-CAT-005`, `DEC-029`.

### Schema proposto
- `ServicoFoto`: `salonId`, `servicoId`, `caminho`, `ordem` (1..3), `autorizacaoDeclaradaPor`, `autorizacaoEm`, `removidaEm?`.
- `Servico`: `categoria` (unhas, cabelo, cílios, sobrancelha, outro: cor de fundo da vitrine sem foto), `descricaoVitrine?`, `publicadoVitrine` derivado (tem foto ativa).
- `Profissional`: `servicosHabilitados` (N:N `ProfissionalServico`) para "Com quem" e para remarcar com troca de profissional (`BR-AGE-007`); `regraRepasse` fica em `financeiro`.

### Casos de uso novos
`AdicionarFotoServicoUseCase` (porta `ArmazenamentoDeFotos`, `sharp` WebP 4:5), `RemoverFotoServicoUseCase`, `ReordenarFotosUseCase`, `ListarVitrinePublicaQuery` (serviços ativos, com foto opcional, por categoria, com "próximo horário" vindo de `agenda`), `DefinirHabilitacoesProfissionalUseCase`.

A gestora, o serviço ativo do mesmo salão e a disponibilidade de uma das três posições são verificados antes de gravar. Cadastro e vitrine usam o mesmo adaptador. A exclusão move a foto de `servicos` para `servicos-lixeira` (privado), mantendo o caminho e registrando `removidaEm`. O catálogo pode restaurar internamente antes de 30 dias se houver posição livre. Após esse prazo, o script de expurgo apaga o objeto privado e exclui o registro.

### Testes obrigatórios
4ª foto recusada; foto de outro salão `403`; serviço ativo sem foto continua na vitrine; habilitação limita "Com quem".
