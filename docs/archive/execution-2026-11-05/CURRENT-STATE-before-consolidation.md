---
lifecycle: historical
knowledge_kind: fact
updated: 2026-11-05
---

> Histórico anterior à consolidação; não é roteamento vigente.

---
title: Fechou - Current State
type: reference
status: current
knowledge_kind: fact
project: Fechou
area: cross-cutting
updated: 2026-10-20
source_of_truth: codebase
---

# Estado factual do código

> **Snapshot histórico:** as contagens, versões e frases “ainda não existe” abaixo pertencem às auditorias de outubro. O estado operacional vigente está em [STATE](../../execution/STATE.md); veja o [diagnóstico de 2026-11-05](REPOSITORY-CLEANUP-2026-11-05.md). Não use este inventário como lista de trabalho pendente.

> **Consolidação local (2026-10-20):** o usuário autorizou commit/merge do trabalho entregue. Código recente está no commit `0d2d214`; o snapshot original de 17 arquivos foi preservado em `4c73c3f`. A integração será identificada pelo histórico Git da `main`. O [cursor operacional](../../execution/STATE.md) separa entrega estrutural, melhorias pendentes e definição de resultado esperado; nenhuma publicação foi autorizada. A rechecagem passou com 362 testes/0 SKIP, quatro E2E, arquitetura 13, TypeScript, lint, build e worker-check.

> **Atualização de execução (2026-10-20):** Os parágrafos abaixo preservam o snapshot anterior à execução das waves. O estado atual na branch isolada contém todos os seis módulos, rotas migradas e `DomainEventOutbox`; REM-001E e WP-002..WP-006 passaram seus critérios de aceite. A trilha e os gates finais estão em [STATE.md](../../execution/STATE.md) e [HANDOFF.md](../../execution/HANDOFF.md). Esse registro é anterior à autorização de integração local; não houve envio remoto/publicação nesta consolidação.

## Estado atual pós-waves

- Seis módulos (`identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`, `comunicacao`) implementados. Todas as rotas de API de negócio delegam a fachadas; `ARCH-004` e exceções `ARCH-005` estão zeradas, mantendo `/api/health` como infraestrutura.
- 51 Route Handlers físicos. O baseline inicial continua documentado como 38; novas rotas de finanças, identidade, agenda pública e CRM foram adicionadas durante as waves.
- `REM-001E` persiste operação/recibo/evento atomicamente e valida JSON monetário em PostgreSQL. Os fluxos públicos identificam ator por cookie/capability assinado separado de sessão e revalidam a autorização no replay.
- Financeiro, agenda, identidade/catálogo, retenção e comunicação têm testes PostgreSQL dedicados. A Outbox genérica mantém fatos; `MensagemDisparo` pertence ao consumidor.
- Gates locais finais: 362 testes PASS/0 SKIP, 61 testes de integração PostgreSQL, 13 testes arquiteturais, TypeScript, lint, build, worker-check e diff-check PASS. Nenhum staging, Supabase remoto, deploy ou mensagem real foi usado.
- PostgreSQL desta execução: instância descartável privada do worktree em 127.0.0.1:55434; não confundir com as portas 55432/55433 das outras sessões.
- Limite operacional: endpoints de worker/lembretes exigem `gestor` e são manuais nesta entrega; nenhum scheduler/deploy foi configurado. Entrega webhook externa fica desligada por padrão.

> **Objetivo:** Registrar a árvore integrada após a fundação shared e sua remediação, separando implementação, arquitetura alvo e validação local. O cursor de retomada está em [STATE.md](../../execution/STATE.md).

## Revisão e arquitetura

Base `cab9feb`, fundação `5e8ef2f`, remediação `a18b0c4` e integração `68ff572`. Consulte o HEAD atual antes de usar este inventário.

- Monolito Next.js/React/TypeScript, Prisma/PostgreSQL, Tailwind v4, build standalone e Caddy.
- O `package.json` declara faixas (`next ^16.1.1`, `react ^19.0.0`, `prisma ^6.11.1`); o `package-lock.json` resolve Next **16.3.0**, React **19.2.7**, Prisma **6.19.3** e Vitest **4.1.10**. Não confundir faixa declarada com versão instalada.
- `src/shared/` implementa infraestrutura monetária, transação Serializable com retry, tempo civil, erros, HTTP/tenant e barramento de eventos em memória.
- `src/lib/{db,prisma-retry,agenda-time}.ts` são compatibilidade por re-export. O adaptador monetário foi movido para `src/shared/db/client.ts`.
- `src/domain/comissao/ComissionEngine.ts` continua sendo o motor de fechamento; `src/lib/calcFatias.ts` ainda existe como legado.
- `src/modules/` ainda não existe. Os seis subdomínios são arquitetura alvo; Waves 2 a 6 não foram executadas.

## Superfícies, dados e segurança

- Gestora, portal profissional e agendamento público implementados. Há 15 páginas e 38 Route Handlers.
- As rotas `/api` e `/api/debug` foram removidas. Há 36 rotas legadas com import direto do banco na catraca.
- O schema possui 16 modelos e cinco migrations versionadas. Dinheiro é persistido em centavos e percentuais em basis points.
- O middleware valida JWT, aplica RBAC e substitui headers internos pelo contexto verificado.
- Novos convites usam `signInviteToken`/`verifyInviteToken`, com propósito separado da sessão. `verifyToken` rejeita convites; o aceite também rejeita profissional inativa.
- Isso não significa que o login de profissional inativa foi corrigido: o login ainda não carrega a relação para checar `ativo`.
- A validação completa do adicional no vínculo de upsell, a concorrência de reagendamento/bloqueios, a gorjeta no saldo, o link pessoal e a extração modular continuam pendentes.

## Transações e eventos

- Criar agendamento interno e público declara Serializable; fechar atendimento e pagar saldo continuam com retry sem isolamento explícito.
- Há três exceções na catraca transacional, incluindo `auth/register`. A divergência com as duas exceções do plano original precisa de reconciliação.
- `InProcessDomainEventBus` captura falhas de listeners, mas não persiste eventos, não implementa Outbox e não garante recuperação após queda.
- `MensagemDisparo`, campanhas, gateway Webhook e módulos de retenção/comunicação ainda são propostas de implementação.

## Testes e infraestrutura

- 38 arquivos de teste: 37 suítes passaram e uma suíte PostgreSQL foi pulada; 355 testes PASS e três SKIP na consolidação.
- 12 testes de arquitetura passaram. São verificações estáticas com limitações reproduzidas; não comprovam isolamento PostgreSQL ou ausência de todas as dependências proibidas.
- TypeScript, lint e build local passaram. O aviso de migração futura de `middleware` para `proxy` permanece.
- O CI possui job de qualidade e integração PostgreSQL 16; sua configuração não é evidência de que um run remoto desta revisão passou.
- Nenhum teste real de PostgreSQL, migration, staging ou deploy foi executado nesta consolidação. Não há nova alegação sobre disponibilidade do banco de produção.
- `scripts/bootstrap.sql` foi preservado como legado divergente; as migrations Prisma são a fonte executável de evolução de schema.

## Continuidade

Registro histórico da revisão documental de 2026-10-19: nessa revisão, a implementação estava suspensa à espera do Thyago. A autorização foi concedida depois; não inferir estado atual a partir desse registro. Os contratos anteriores completos REM-000/REM-001/REM-001D não foram recuperados, portanto este trabalho não reconstruiu o escopo de REM-001D.

O inventário anterior, anterior à fundação shared, permanece no histórico Git de `68ff572`.

## Atualização de infraestrutura local — 2026-10-19

Registro histórico de 2026-10-19: PostgreSQL de outra sessão Fechou em `127.0.0.1:55433/fechou_test`, com cinco migrations; não é o banco da worktree atual. A instância desta execução está em 55434 e está descrita em [STATE.md](../../execution/STATE.md). No MCP, o Supabase Fechou constava `INACTIVE` e a consulta SQL somente leitura deu timeout; nenhuma mudança remota foi feita.
