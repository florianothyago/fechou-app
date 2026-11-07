---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Inventário reconciliado antes das waves

Base capturada: `47c13ad`. 38 rotas físicas; 36 imports diretos em allowlist, uma rota de disponibilidade via helper e health (infra) fora da lista. Não diminuir contadores por meta artificial.

| Rota física | Pacote |
| --- | --- |
| `src/app/api/adicionais/route.ts` | WP-004 |
| `src/app/api/agenda-grid/route.ts` | WP-003 |
| `src/app/api/agenda/bloqueio/route.ts` | WP-003 |
| `src/app/api/agenda/cancelar/route.ts` | WP-003 |
| `src/app/api/agenda/dia/route.ts` | WP-003 |
| `src/app/api/agenda/disponibilidade/route.ts` | WP-003 |
| `src/app/api/agenda/mes/route.ts` | WP-003 |
| `src/app/api/agenda/no-show/route.ts` | WP-003 |
| `src/app/api/agenda/publica/route.ts` | WP-003 |
| `src/app/api/agenda/reagendar/route.ts` | WP-003 |
| `src/app/api/agenda/route.ts` | WP-003 |
| `src/app/api/agendar/[slug]/route.ts` | WP-003 |
| `src/app/api/atendimentos/fechar/route.ts` | WP-002 |
| `src/app/api/auth/aceitar-convite/route.ts` | WP-004 |
| `src/app/api/auth/login/route.ts` | WP-004 |
| `src/app/api/auth/logout/route.ts` | WP-004 |
| `src/app/api/auth/me/route.ts` | WP-004 |
| `src/app/api/auth/register/route.ts` | WP-004 |
| `src/app/api/clientes/[id]/historico/route.ts` | WP-005 |
| `src/app/api/clientes/route.ts` | WP-005 |
| `src/app/api/configuracoes/route.ts` | WP-004 |
| `src/app/api/health/route.ts` | infra |
| `src/app/api/historico/route.ts` | WP-002 |
| `src/app/api/onboarding/status/route.ts` | WP-004 |
| `src/app/api/profissionais/convite/route.ts` | WP-004 |
| `src/app/api/profissionais/criar-acesso/route.ts` | WP-004 |
| `src/app/api/profissionais/route.ts` | WP-004 |
| `src/app/api/profissional/agenda/route.ts` | WP-003 |
| `src/app/api/profissional/bloqueio/route.ts` | WP-003 |
| `src/app/api/profissional/me/route.ts` | WP-004 |
| `src/app/api/profissional/servicos/route.ts` | WP-004 |
| `src/app/api/reguas/route.ts` | WP-004 |
| `src/app/api/resumo/route.ts` | WP-002 |
| `src/app/api/saldos/pagar/route.ts` | WP-002 |
| `src/app/api/saldos/route.ts` | WP-002 |
| `src/app/api/servicos/[id]/reguas/route.ts` | WP-004 |
| `src/app/api/servicos/route.ts` | WP-004 |
| `src/app/api/servicos/upsell/route.ts` | WP-004 |

Três exceções Serializable: fechar/pagar → WP-002; auth/register → WP-004. Portanto WP-002 deixa uma exceção legítima de registro, que só sai após migrar identidade. Health permanece exceção de infraestrutura.

Alvos ainda não existentes: estorno, despesa, fechamento-caixa → WP-002; reagendar-publico e aliases de cancelamento → WP-003; CRM → WP-006. Nome físico vigente `auth/register`, não `auth/registro`; upsell vigente `servicos/upsell`, não `servicos/[id]/adicionais`. Preservar compatibilidade dos clientes.

Metas de migração passam a usar inventário por caminho e remoção após delegação real; o objetivo final é zero imports diretos fora da infraestrutura. A verificação estática de tenant é apenas sentinela; cada repositório precisa de testes comportamentais com dois salões. Import/isolamento são analisados por AST do TypeScript; cases negativos verificam side effects e duas transações no mesmo arquivo.
