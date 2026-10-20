---
tags: [fechou, execution, handoff, multi-agent, multi-model, dec-024, dec-025]
created: 2026-10-19
updated: 2026-10-20
status: vigente
---

# HANDOFF.md — Protocolo de Passagem de Bastão Multi-Agente e Multi-Modelo

> **Objetivo deste documento:** Garantir continuidade sem perda de contexto quando o desenvolvimento alternar entre diferentes agentes ou modelos de LLM (ex.: Claude Opus/Sonnet $\leftrightarrow$ Gemini Pro $\leftrightarrow$ GPT/Codex).

---

## 1. Protocolo de Inicialização de Sessão (Boot Checklist)

Qualquer agente que assumir este repositório **DEVE** executar estes 4 passos antes de editar qualquer arquivo:

1. **Ler o Estado Operacional:** Abrir [`docs/execution/STATE.md`](STATE.md) e identificar o pacote ativo (`WP-XXX`).
2. **Ler o Último Registro de Handoff:** Ler a seção **3. Log de Handoffs** abaixo para entender o que o agente anterior concluiu e qual é o próximo passo.
3. **Carregar Apenas o Contexto Mínimo do Pacote:** Abrir [`docs/execution/WORK-PACKAGES.md`](WORK-PACKAGES.md), localizar o `WP-XXX` ativo e ler **somente** os documentos listados em `Read Context`.
4. **Verificar a Saúde Atual da Arquitetura:** Rodar no terminal:
   ```bash
   npm run test:arch
   ```

---

## 2. Protocolo de Encerramento de Sessão (Shutdown Checklist)

Antes de encerrar seu turno ou entregar uma Wave / Work Package ao usuário, o agente **DEVE**:

1. **Rodar os 3 Gates de Verificação:**
   ```bash
   npm run test:arch
   npx vitest run
   npx tsc --noEmit
   ```
2. **Travar a Catraca Arquitetural (*Ratchet*):**
   - Se migrou rotas para `src/modules/<subdominio>/`, **remova** essas rotas de `LEGACY_ROUTES_PENDING_MIGRATION` em [`src/__tests__/architecture/dec-024-architecture.test.ts`](../../src/__tests__/architecture/dec-024-architecture.test.ts) para que nenhum agente futuro possa reintroduzir `import { db }` nelas.
   - Se concluiu a Wave 2 (`financeiro`), **remova** as rotas de `SERIALIZABLE_OMISSION_ALLOWLIST` em `dec-024-architecture.test.ts`.
3. **Atualizar [`docs/execution/STATE.md`](STATE.md):** Atualizar contadores, status da Wave e matriz de rotas.
4. **Adicionar Novo Registro na Seção 3 abaixo (`HANDOFF.md`)** com o prompt exato para o próximo agente.

---

## 3. Log de Handoffs (Mais Recente no Topo)

### Handoff `#012` — Waves REM-001E e WP-002..WP-006 aceitas na branch isolada

- **Branch/worktree:** `codex/fechou-waves-20261019`, `Fechou/worktrees/waves-20261019`; checkout de origem preservado. Commits pequenos de código, UI e documentação ficam no histórico local desta branch. Sem merge/push.
- **Critérios:** REM-001E (incluindo E-13/E-14), WP-002 financeiro, WP-003 agenda/ator público, WP-004 identidade/catálogo, WP-005 retenção/cliente e WP-006 comunicação/UI estão marcados com evidência em `WORK-PACKAGES.md` e `STATE.md`.
- **Gates:** `npm run test:arch` 13 PASS; `node scripts/local-postgres.mjs suite` 360 PASS / 0 SKIP; `npm run test:integration` 61 PASS; TypeScript, lint, `node scripts/local-postgres.mjs build` (executa `npm run build`) e `git diff --check` PASS. Banco PostgreSQL 16.15 verificado em 127.0.0.1:55434, projeto/container próprio.
- **Validação visual:** smoke com `agent-browser` na aplicação standalone local, com sessão JWT de IDs sintéticos: tabs de `/clientes`, formulários de CRM e resumo de `/financeiro` renderizaram; nenhum formulário submetido/link externo acionado. O endpoint CRM mostrou estados de erro/vazio esperados para o salão sintético.
- **Integrações e limites:** serviço HTTP usado nos testes é somente servidor local controlado. Entrega real permanece desligada por padrão e não foi habilitada. Endpoints worker/lembrete são acionados manualmente e exigem gestor; nenhum scheduler/cron ou deploy foi configurado. Isso permanece tarefa operacional de ambiente, fora do escopo autorizado.
- **Banco e checkout de origem:** migrations somente na instância descartável própria; sem Supabase remoto ou dados locais. Servidor standalone de smoke parado; PostgreSQL próprio permanece disponível em 55434; containers 55432 e 55433 não foram tocados. Snapshot conferido: 17 arquivos e zero hash diferente no checkout de origem.
- **Próximo passo:** revisar o status e os hashes locais antes de qualquer integração futura. Nenhuma integração, push, deploy, cron ou envio real foi autorizado neste pedido.

### Handoff `#011` — WP-005 aceita; próximo comunicação/UI

- Motor de retenção e CRM 360 implementados; escopo de cliente/opt-out protegido. Histórico promocional real consultado pela fila, schema de mensagens antecipado como dependência de leitura, sem worker/envio ainda.
- EC-WP5-01..05 e isolamento comprovados; suíte 345 PASS sem SKIP, TypeScript/lint/arquitetura PASS. Nenhuma rota de negócio importa db diretamente; health é exceção legítima.
- Próximo WP-006: consumidor durável/claims, recuperação, elegibilidade/validade, gateway com entrega desabilitada por padrão, quatro hooks incluindo lembretes, campanhas e UI. Tests somente contra provedor simulado/local; mensagens reais proibidas.

### Handoff `#010` — WP-004 aceita; próximo clientes

- Identidade e catálogo concluídos contra critérios AC/EC: hash/sessão próprios, convite isolado, login inativa bloqueado, ownership de upsell, réguas decimais e soft-delete.
- Testes PostgreSQL de identidade/catálogo (8), suíte total 335 PASS sem SKIP; TypeScript/lint/arquitetura PASS. Restam só duas rotas de clientes na allowlist; exceções Serializable zeradas.
- Próximo WP-005: parâmetros de retenção/opt-out, domínio RetentionPolicy e fila escopada; depois WP-006 para consumidor da Outbox e UI. Sem integrações reais ou alterações externas.

### Handoff `#009` — WP-003 aceita; próximo WP-004

- Agenda implementada com ports/use cases/domínio e adaptadores de consulta, transações atômicas e Outbox. Fluxos públicos identificam ator com cookie assinado e autorizam gestão com token próprio, sem sessão inventada; actorId persistido é revalidado no replay e permite revogação.
- Provas em tests/integration/agenda.test.ts: concorrência, rollback, próprios horários, bloqueios, ownership, fechamento imutável, adicional com extensão de duração, recibo sem alteração, expiração/revogação e replays públicos.
- Integração total 39 PASS, nenhum SKIP; TypeScript/arquitetura PASS. Next: identidade/catálogo, mantendo bcrypt/JWT/cookie próprios e sem mexer em Supabase.
- Contadores: 17 imports legados; uma exceção de registro. Documentos históricos de suspensão não prevalecem sobre autorização posterior.

### Handoff `#008` — WP-002 aceita; iniciar agenda

- Financeiro migrado para façade/ports/use-cases/repositório e domínio canônico. Replays e snapshots monetários explícitos em centavos; HTTP continua em reais.
- EC-WP2-01..07 comprovados em PostgreSQL (8 testes); suíte completa 332 PASS sem SKIP, TypeScript/lint PASS. Contadores reais: 30 imports legados, auth/register como única exceção Serializable.
- Três endpoints planejados criados com RBAC gestor. Receita, comissões, gorjeta e estorno usam operação transacional durável. Não houve envio externo ou remoto.
- Próximo: WP-003. Definir ator público técnico e autorização de replay antes de conectar os produtores públicos; testar perda de autorização, tenant e concorrência reais. Preservar isolamento 55434 e origem.

### Handoff `#007` — REM-001E aceita em PostgreSQL; iniciar WP-002

- Autorização posterior do Thyago substitui as suspensões REM-001E/WP-002..006. REM-001D não definido; sem remoto/deploy/mensagens reais/merge/push.
- Worktree exclusiva `Fechou/worktrees/waves-20261019`, branch `codex/fechou-waves-20261019`, snapshot em `SNAPSHOT-2026-10-19.json`.
- Banco exclusivo 55434 / projeto `fechou-waves-20261019`, configuração e system_identifier conferidos. Instâncias 55432/55433 preservadas.
- Fundação: recibo obrigatório, replay com autorização renovada, chave estável, JSON opaco ao adaptador, eventos duráveis. E-01..07, E-08F, E-10/E-11/E-13/E-14 testados; 16 testes PostgreSQL PASS sem SKIP. Cenários reais de produtores permanecem abertos.
- Preflight: AST para imports e isolamento por chamada, data inválida pública → 400 com teste, inventário real em ROUTE-INVENTORY.md. Tenant estático não substitui provas comportamentais.
- Próximo: WP-002, mantendo auth/register como exceção até WP-004. Não adaptar mocks para esconder ausência de testes reais.

### Handoff `#006` — `2026-10-19` (Ambiente local Fechou preparado; Supabase verificado via MCP)

- **Escopo autorizado:** container PostgreSQL exclusivo e consulta de disponibilidade remota. A revisão do contrato continua preservada; não implementar a REM-001E com base neste preparo.
- **Entrega:** `compose.yaml`, runner `scripts/local-postgres.mjs`, segredos locais ignorados, comandos npm protegidos e `docs/Local-Database.md`. Instância em `127.0.0.1:55433/fechou_test`, major 16 conforme CI; Flowt em 55432 intacto.
- **Evidência:** identidade do cluster na conexão TCP coincide com a do container. Cinco migrations existentes aplicadas; schema atualizado; três testes de persistência PASS, sem SKIP. Testes negativos do runner impedem uso da configuração remota herdada e execução indevida do modo CI.
- **Supabase via MCP:** projeto Fechou `INACTIVE`; SQL de leitura deu timeout. Não foi reativado/modificado. Remoto informa major 17; não confundir integração local major 16 com validação do remoto.
- **Retomada:** `npm run db:integration:verify` e `npm run test:integration`. Usar somente esse destino descartável para os futuros testes E-03..E-14. Autorizações de implementação dos pacotes permanecem separadas. Alterações estão locais, sem commit/push.


### Handoff `#005` — `2026-10-19` (Revisão documental de JSON, recibos e aceite)

- **Limite autorizado:** somente REM-001E.md e referências em STATE/HANDOFF/WORK-PACKAGES; sem runtime/schema/migration/produtores/worker, REM-001D/WP-002, commit/merge/push. DA-01.A preservada.
- **Antes da edição:** branch `codex/rem-001e-contract`, HEAD `47c13ad1e33e126100787e57a51367fe24beee2e`; seis docs modificados e REM-001E.md não rastreado. Preservadas as alterações existentes, inclusive nos três documentos fora do escopo desta revisão.
- **Contrato ajustado:** centavos BRL explícitos; JSON de payload/resultado opaco à conversão por nome; E-13 exige leitura direta no PostgreSQL e regressão das colunas existentes. E-14 exige recibo para sucesso sem alteração e replay B→B após B→C mantendo C.
- **Aceite:** E-08F é integralmente fundação; E-08P/E-09 e testes das rotas reais ficam WP-002/WP-003. Identidade do ator e autorização de replay público permanecem pendências explícitas dos produtores. Worker E-12 continua WP-006.
- **Ambiente:** PostgreSQL descartável sendo preparado em outra conversa, sem disponibilidade confirmada. Validar destino resolvido e identidade da conexão antes de escrever; mocks/SKIP não provam atomicidade, concorrência ou constraints.
- **Validação desta revisão:** arquitetura 12 PASS, Vitest 355 PASS / 3 SKIP PostgreSQL, TypeScript PASS; diff incremental, links locais e whitespace conferidos. Esses gates não substituem os testes futuros E-13/E-14 nem integração PostgreSQL. Não houve conexão/validação do ambiente; resultados de #004 permanecem históricos.
- **Próxima ação:** apresentar diff e critérios ao Thyago. Nenhuma autorização de implementação foi concedida por esta revisão.

### Handoff `#004` — `2026-10-19` (Contrato REM-001E preparado para revisão)

- **Pedido:** formalizar a proposta revisada e voltar ao Thyago antes de avançar na implementação.
- **Branch/base:** `codex/rem-001e-contract`, a partir de `47c13ad`.
- **Entrega:** [REM-001E.md](REM-001E.md), com prompt literal, alternativas, recibo de operação/idempotência, retenção durável, Outbox genérica, vínculo entre contexto e entidade, matriz de testes e divisão entre fundação/produtores/worker.
- **Autoridade:** DA-01.A confirmada pelo Thyago. O contrato revisado continua proposto; REM-001E, REM-001D e WP-002 sem autorização de implementação.
- **Git:** os 28 arquivos de `a18b0c4` já foram integrados à main. Ambos os worktrees estavam limpos; checks de whitespace do índice e worktree passaram. Edições desta etapa somente em documentação.
- **Gates reexecutados:** arquitetura 12 PASS; Vitest 355 PASS / 3 SKIP; TypeScript PASS. Sem PostgreSQL real, migration ou deploy. Não confundir esses gates com prova dos testes futuros do contrato.
- **Pendências:** contratos anteriores completos/relatório não recuperados; contadores e limitações da auditoria preservados. Versão de entidade é alternativa adicional, não requisito obrigatório da proposta revisada.
- **Prompt de retomada:**
  > Leia AGENTS.md, STATE.md, este handoff e REM-001E.md. Apresente o contrato para revisão do Thyago. Só implemente REM-001E após autorização explícita; não estenda a autorização a REM-001D ou WP-002. Preserve a separação entre testes da fundação e integração dos produtores reais; exija PostgreSQL descartável para comprovar atomicidade e concorrência.

### Handoff `#003` — `2026-10-19` (Consolidação Git e continuidade pelo Codex)

- **Pedido do Thyago:** versionar toda a documentação de projeto, preservar o privado, commitar as mudanças, integrar na main e permitir retomada em outro canal.
- **Código recuperado:** fundação `5e8ef2f` e remediação antes sem commit `a18b0c4`. A integração em `68ff572` preserva também a limpeza local e as instruções de Brain atualizadas.
- **Docs:** `docs/` agora está dentro do repositório; links operacionais relativos. Incluídas regras e referências de produto com proveniência, auditoria, README e política de privacidade. Symlinks locais mantêm `Fechou/docs` e `Fechou/scripts` compatíveis sem criar uma segunda fonte editável.
- **Verificação local:** arquitetura 12 PASS; Vitest 355 PASS/3 SKIP; TypeScript, lint e build PASS. Integração PostgreSQL não executada. Ver limites em STATE.md.
- **Estado real:** shared implementado; nenhum módulo em `src/modules/`. Há 36 rotas legadas e três exceções transacionais. Não declarar Wave 1 aceita contra os contadores originais sem reconciliá-los.
- **Próximo passo prioritário:** o Thyago tem um prompt de ajustes anterior à implementação das próximas waves. O texto ainda não está disponível nesta sessão/repositório. Aplicá-lo primeiro; preservar as pendências da auditoria e não iniciar automaticamente Wave 2.
- **Limites:** REM-001A/B aparece nos testes; textos formais REM-000/REM-001 e DA-01 não foram localizados. Outbox transacional segue recomendação, não nova decisão aprovada. Não houve migration ou deploy.
- **Prompt mínimo de retomada:**
  > Leia AGENTS.md, docs/execution/STATE.md, HANDOFF.md e AUDIT-2026-10-19.md no checkout atual; confira branch/HEAD/status. Use o prompt de ajustes fornecido pelo Thyago antes de continuar as waves. Não trate o handoff #002 como autorização para executar WP-002..006 agora. Preserve os gates de PostgreSQL/staging e não converta recomendações de auditoria em decisões aprovadas.



### Handoff `#002` — `2026-10-19` (Wave 1 `WP-001` Concluída)
- **Agente / Papel:** Software Architect & Implementation Agent (Antigravity)
- **Branch / Worktree:** `florianothyago/analise-arquitetura-repositorio-fechou` (`.`)
- **Pacotes Concluídos nesta Sessão:**
  - Formalização do **Contrato de Loop Autônomo**, **Critérios de Aceite (`AC-WP1..6`)** e **Casos de Borda Obrigatórios (`EC-WP1..6`)** em [`docs/execution/WORK-PACKAGES.md`](WORK-PACKAGES.md).
  - **Execução completa da Wave 1 (`WP-001` — Fundação `src/shared/`):**
    - Criados [`src/shared/db/client.ts`](../../src/shared/db/client.ts), [`src/shared/serializable-retry/with-serializable-tx.ts`](../../src/shared/serializable-retry/with-serializable-tx.ts), [`src/shared/civil-time/agenda-time.ts`](../../src/shared/civil-time/agenda-time.ts), [`src/shared/errors/domain-errors.ts`](../../src/shared/errors/domain-errors.ts), [`src/shared/http/error-mapper.ts`](../../src/shared/http/error-mapper.ts), [`src/shared/http/tenant-context.ts`](../../src/shared/http/tenant-context.ts), [`src/shared/events/domain-events.ts`](../../src/shared/events/domain-events.ts) e [`src/shared/index.ts`](../../src/shared/index.ts).
    - Mantidos re-exports compatíveis em `src/lib/{db,prisma-retry,agenda-time}.ts`.
    - Removidas as 2 rotas órfãs (`src/app/api/debug/route.ts` e `src/app/api/route.ts`).
    - Criada a suíte [`src/shared/__tests__/shared-foundation.test.ts`](../../src/shared/__tests__/shared-foundation.test.ts) validando 100% dos critérios `AC-WP1-01..05` e casos de borda `EC-WP1-01..06` (12 testes PASS).
- **Estado dos Testes na Saída:**
  - `npm run test:arch`: **6/6 PASS**.
  - `npx vitest run`: **37 suítes / 346 testes PASS**.
  - `npx tsc --noEmit`: **0 erros**.
- **Prompt Pronto para o Próximo Passo do Loop Autônomo (`Next Action Prompt`):**
  > "Execute o loop autônomo a partir da **Wave 2 (`WP-002` — Subdomínio `src/modules/financeiro/`)** seguindo estritamente `docs/execution/WORK-PACKAGES.md` até concluir a **Wave 6 (`WP-006`)**, validando todos os Critérios de Aceite (`AC-WP2..6`), Casos de Borda (`EC-WP2..6`) e zerando as catracas `ARCH-004` e `ARCH-005` em `src/__tests__/architecture/dec-024-architecture.test.ts`."
