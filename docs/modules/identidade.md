---
tags: [fechou, module-spec, identidade, auth, rbac, onboarding, dec-023]
created: 2026-10-19
updated: 2026-10-29
status: vigente
---

# Module Spec: `src/modules/identidade` (Identidade, Sessão, Convites e Salão)

> **Objetivo deste documento:** Especificar de forma completa e autocontida o subdomínio **`identidade`** (`RF-IDN-001` a `RF-IDN-005`), incluindo modelos Prisma (`Salon`, `Usuario`), invariantes de domínio, Ports, Use Cases, contratos HTTP das rotas reais do repositório e cenários de teste obrigatórios.

---

## 1. Fronteira do Módulo e Modelos Prisma

- **Modelos de Escrita (Donos):** `Salon`, `Usuario` (onde `profissionalId === null` representa `gestor` e `profissionalId !== null` representa `profissional`).
- **Modelos Consultados via Leitura:** `Profissional`, `Servico`, `ReguaComissao` (para validar vínculo ativo no convite/login e status de `/api/onboarding/status`).
- **Requisitos e Regras Atendidos:** `RF-IDN-001..005`, `BR-TEN-001`, `BR-AUT-001..006`, `BR-ONB-001`, `DEC-008`, `DEC-014`, `DEC-023`.

```text
src/modules/identidade/
├── domain/
│   ├── entities/SalonSlug.ts
│   ├── services/TokenScopePolicy.ts       # Separa SessionToken vs InviteToken (purpose: 'invite')
│   └── services/HorariosExpedientePolicy.ts # Valida horaAbertura e horaFechamento (0..1440 min)
├── application/
│   ├── ports/IIdentidadeRepository.ts
│   └── use-cases/
│       ├── RegistrarSalaoUseCase.ts
│       ├── AutenticarUsuarioUseCase.ts
│       ├── EmitirConviteProfissionalUseCase.ts
│       ├── AceitarConviteProfissionalUseCase.ts
│       ├── CriarAcessoProfissionalUseCase.ts
│       ├── AtualizarConfiguracoesSalaoUseCase.ts
│       └── ObterStatusOnboardingUseCase.ts
├── infrastructure/
│   ├── PrismaIdentidadeRepository.ts
│   └── JoseTokenService.ts
└── index.ts
```

---

## 2. Invariantes de Domínio (`domain/`)

1. **Separação Estrita de Tokens (`TokenScopePolicy` — `DEC-023`):**
   - **Cookie de Sessão (`fechou-session`):** `{ userId, salonId, email, role: 'gestor' | 'profissional', profissionalId? }` — **nunca** contém `purpose: 'invite'`.
   - **Token de Convite (`URL ?token=`):** `{ purpose: 'invite', salonId, profissionalId, email, nome, salonNome }` — **nunca** é aceito pelo Middleware (`src/middleware.ts`) como sessão válida no cookie `fechou-session`.
2. **Validação de Profissional Ativa no Login e no Aceite de Convite (`BR-AUT-005`):**
   - Se `usuario.profissionalId !== null`, o login (`POST /api/auth/login`) e o aceite de convite (`POST /api/auth/aceitar-convite`) exigem `profissional.ativo === true` e `profissional.salonId === usuario.salonId`.
3. **Expediente em Minutos do Dia (`Salon.horaAbertura` / `horaFechamento`):**
   - Inteiros no intervalo `0..1440` com `horaFechamento > horaAbertura` (default: `480` = 08:00, `1200` = 20:00).

---

## 3. Contratos HTTP das Rotas do Subdomínio (9 Rotas Físicas)

*Legenda RBAC (`src/lib/authz.ts`): `P` = `public`, `A` = `authenticated` (`gestor` ou `profissional`), `G` = `gestor`, `R` = `profissional`.*

| Rota Física (`src/app/api/**`) | Métodos | RBAC | Use Case / Handler | Status Codes Esperados |
| :--- | :---: | :---: | :--- | :--- |
| `/api/auth/register` | `POST` | `P` | `RegistrarSalaoUseCase` | `200` (cria `Salon` + `Usuario` + cookie `fechou-session`), `400`, `409`, `429` |
| `/api/auth/login` | `POST` | `P` | `AutenticarUsuarioUseCase` | `200` (emite `fechou-session`), `400`, `401` (credenciais inválidas ou prof inativa), `429` |
| `/api/auth/logout` | `POST` | `A` | Expira cookie `fechou-session` | `200` (`{ ok: true }`) |
| `/api/auth/me` | `GET` | `A` | Consulta usuário autenticado + salão | `200`, `401`, `404` |
| `/api/profissionais/convite` | `POST` | `G` | `EmitirConviteProfissionalUseCase` (`DEC-023`) | `201` (`{ token, url }`), `400`, `404` (prof não pertence ao `salonId` ou inativa), `409` |
| `/api/profissionais/criar-acesso` | `POST` | `G` | `CriarAcessoProfissionalUseCase` (rota legada/híbrida) | `200`, `400`, `404`, `409` |
| `/api/auth/aceitar-convite` | `GET`, `POST` | `P` | `AceitarConviteProfissionalUseCase` (`DEC-023`) | `GET`: `200`, `400`, `404` / `POST`: `201` (cria `Usuario` + cookie `fechou-session`), `400`, `404`, `409` |
| `/api/configuracoes` | `GET`, `PUT` | `G` | `AtualizarConfiguracoesSalaoUseCase` | `200`, `400`, `404`, `409` |
| `/api/onboarding/status` | `GET` | `G` | `ObterStatusOnboardingUseCase` | `200` (`{ profissionais, servicos, reguas, completo }`) |

---

## 4. Matriz de Testes Obrigatórios do Módulo

1. **`TokenScopePolicy.test.ts` (`domain`):**
   - Garante que o token de convite carrega `purpose: 'invite'` e é rejeitado pelo validador de sessão.
2. **`AceitarConviteProfissionalUseCase.test.ts` (`application`):**
   - Rejeita token de sessão comum tentando passar por convite;
   - Rejeita aceite se `profissional.ativo === false` ou `profissional.salonId !== token.salonId`;
   - Cria `Usuario` com hash `bcrypt` quando válido.
3. **`middleware.rbac.test.ts` (`http/edge`):**
   - Bloqueia com `401` qualquer requisição cujo cookie `fechou-session` carregue `purpose: 'invite'`.

## Implementação WP-004

Login, registro, convites, configuração e onboarding delegam ao módulo de identidade. Sessão própria bcrypt/JWT/cookie continua separada do token de convite; login valida profissional ativa e tenant. Configuração só devolve `webhookConfigurado`, nunca o segredo armazenado. O update valida URL HTTPS sem credenciais/fragmento e converte URL malformada em `ValidationError` HTTP 400. Testes comportamentais PostgreSQL: `tests/integration/identity-catalog.test.ts`.

## Extensão v3 (2026-10-29, proposta; ainda não implementada)

Fonte: [Business-Rules](../product/Business-Rules.md) 1.4–1.6, [PRD](../product/PRD.md) § 3.7, ADRs DEC-026..030 (propostas). Telas em [INVENTORY-V3](../prototypes/ui-exploration-20261028/INVENTORY-V3.md); rotas em [API-CONTRACTS](../execution/mvp-finalization/API-CONTRACTS.md) § v3. Campos de schema abaixo são propostas para a spec de backend; migração só no pacote do marco.

### Regras e requisitos
`BR-AUT-007` (recepcionista), `BR-AUT-008` (gestora no celular: corte só de interface), `BR-AGE-011/013/014`, `BR-FIN-012/014`, `BR-MSG-005` (configurações), `RF-IDN-006`, `RF-IDN-007`, `DEC-027`.

### Schema proposto
- `Usuario.papel` (`'gestor' | 'profissional' | 'recepcionista'`), preenchido a partir do legado (`profissionalId = null` → `gestor`); deixa de inferir papel só por `profissionalId`.
- `Salon`: `timeZone` (IANA, padrão `America/Sao_Paulo`, `BR-AGE-013`), `janelaReservaDias` (60), `antecedenciaReservaMin` (120), `limiteCancelamentoLinkMin` (1440), `trocoInicialCentavos`, `aniversarioAtivo`, `aniversarioTexto`, `listaEsperaAtiva`.
- `ConfiguracaoHistorico` (append-only): `salonId`, `usuarioId`, `secao`, `antes`, `depois`, `criadoEm` (tela Configurações › Histórico).
- `HorarioFuncionamento` por dia da semana e `Feriado` (data, fechado ou horário especial) — substituem `horaAbertura/horaFechamento` únicos, mantidos como legado na leitura.

### Casos de uso novos
`ConvidarRecepcionistaUseCase` (convite `purpose: 'invite'`, `DEC-023`), `AtualizarConfiguracoesSalaoUseCase` (valida faixas e grava histórico), `ListarPendenciasConfiguracaoUseCase` (estende `/api/onboarding/status` com pendências v3), `ProjetarPorPapel` (função pura compartilhada, `DEC-027`).

### Testes obrigatórios
RBAC da recepcionista (rotas permitidas e `403`), convite de recepcionista recusado como sessão, faixas de configuração, histórico gravado em toda alteração, fuso inválido recusado.
