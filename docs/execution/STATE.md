---
title: Fechou - Estado operacional de retomada
updated: 2026-10-19
status: current
knowledge_kind: fact
project: Fechou
---

# Estado operacional de retomada

> **Objetivo:** Dar ao próximo agente um ponto de partida recuperável de um checkout Git, com trabalho entregue, pendências e limites da validação.

## 1. Ação imediata

**Aplicar primeiro o prompt de ajustes que o Thyago já preparou, antes de iniciar a Wave 2.** O texto desse prompt não foi fornecido nesta sessão. Não inferir o conteúdo nem disparar o loop de implementação das Waves 2 a 6 a partir de um handoff antigo.

Leia [HANDOFF.md](HANDOFF.md), [auditoria](AUDIT-2026-10-19.md), [WORK-PACKAGES.md](WORK-PACKAGES.md), [Current-State.md](../Current-State.md) e somente depois as specs necessárias ao ajuste.

## 2. Revisões e fonte da verdade

- Base anterior: `cab9feb`.
- Fundação e primeiros testes arquiteturais: `5e8ef2f`.
- Remediação que estava sem commit: `a18b0c4` (contratos shared, convite e validadores).
- Integração de código e documentos: `68ff572`; o commit de atualização deste estado vem depois. Consulte `git log -6 --oneline` e `git status --short --branch` ao retomar.
- Destino autorizado da consolidação: `origin/main`. A confirmação de publicação deve usar o Git remoto, não apenas esta frase.
- Código e documentação operacional: raiz deste repositório, com links relativos. O Brain é fonte complementar de contexto e proveniência; não é necessário para retomar os testes ou entender as pendências registradas aqui.

## 3. O que está implementado

- `src/shared/{db,serializable-retry,civil-time,errors,http,events}` e re-exports compatíveis em `src/lib/`.
- `withSerializableTx` força isolamento Serializable e aceita as duas ordens de argumentos; isso ainda não migrou as rotas financeiras legadas.
- Mapper HTTP `{ erro, code }`, aliases de erros, helpers UTC, extração/validação de contexto e `requireSelfOrGestor`.
- Tokens separados de sessão/convite; novos convites usam `purpose: 'invite'`, rejeitado por `verifyToken`. Convites legados só têm compatibilidade no verificador específico de convite.
- Remoção das rotas órfãs `/api` e `/api/debug`.
- Seis regras arquiteturais com seis testes negativos adicionais. Os validadores ainda têm limitações documentadas na auditoria.
- Documentação técnica dentro de `docs/`, regras de negócio e referências de produto importadas com proveniência, exclusões de arquivos privados em `.gitignore`.

## 4. Progresso das waves

| Pacote | Situação factual | Próximo passo |
| --- | --- | --- |
| WP-001 / Fundação | Implementada; reconciliação dos contratos e dos contadores pendente | Ajustes prévios do prompt do Thyago e auditoria |
| WP-002 / Financeiro | Não iniciado; motor legado em `src/domain/comissao` | Iniciar somente após ajustes prévios |
| WP-003 / Agenda | Não iniciado | Seguir dependências do plano após WP-002 |
| WP-004 / Identidade e catálogo | Não iniciado como módulo; proteção de convite antecipada | Preservar correção e concluir demais invariantes na wave |
| WP-005 / Clientes | Não iniciado | Conforme plano |
| WP-006 / Comunicação e UI | Não iniciado; Outbox não implementada | Resolver contrato transacional antes da implementação |

Não existem subdomínios em `src/modules/` nesta revisão. Os alvos das waves continuam em WORK-PACKAGES; essa especificação não comprova implementação.

## 5. Inventário auditado e divergências do plano

- **38** Route Handlers; **36** entradas em `LEGACY_ROUTES_PENDING_MIGRATION` após excluir as duas rotas órfãs.
- **3** entradas em `LEGACY_MISSING_SERIALIZABLE_ALLOWLIST`: `atendimentos/fechar`, `saldos/pagar`, `auth/register`.
- O plano original exige 34 rotas e duas exceções ao concluir WP-001. Essa divergência está aberta; não remover itens da allowlist apenas para atingir a meta.
- Existem rotas citadas nas waves que ainda são propostas ou têm nome diferente no código (`auth/register` versus `auth/registro`, `servicos/upsell` versus `servicos/[id]/adicionais`). Reconciliar antes da próxima wave.
- **16** modelos Prisma, **5** migrations versionadas, **15** páginas e **38** arquivos de teste.

## 6. Verificação local nesta consolidação

| Gate | Resultado | Limite |
| --- | --- | --- |
| `npm run test:arch` | 12 testes PASS | Seis regras e seis casos negativos; não prova todos os desvios possíveis |
| `npx vitest run` | 355 PASS, 3 SKIP; 37 suítes PASS e 1 SKIP | Os três casos PostgreSQL foram pulados |
| `npx tsc --noEmit --incremental false` | PASS | Tipagem local |
| `npm run lint` | PASS | Análise estática local |
| `npm run build` | PASS | Build standalone local; não houve publicação da aplicação |

O primeiro build usou cache de desenvolvimento anterior, que ainda referenciava as rotas removidas. Esse cache foi movido para backup temporário fora do repositório; o novo build passou. O aviso de depreciação `middleware` → `proxy` permanece. Não foi executado codemod.

Não foram executados migrations, bootstrap SQL, integração PostgreSQL, E2E em staging ou deploy. PASS local não equivale a prontidão produtiva (DEC-001/002).

## 7. Pendências que o próximo agente deve preservar

- Limitações dos validadores, tratamento HTTP de data inválida, contadores e correspondência entre rotas/specs: [AUDIT-2026-10-19.md](AUDIT-2026-10-19.md).
- Textos formais REM-000, REM-001 e DA-01 não localizados; referências REM-001A/B em testes não são contratos nem aceite humano.
- Outbox transacional é recomendação da auditoria, ainda sem nova aprovação registrada. A DEC-025 descreve best-effort pós-commit e precisa ser reconciliada com a exigência de recuperação de eventos.
- Login de profissional inativa, ownership de upsell, concorrência financeira/agenda, gorjeta, link pessoal e demais pendências das waves continuam abertos quando não explicitamente entregues.
- O prompt de ajustes do Thyago ainda não está neste repositório. Solicitar seu conteúdo na próxima sessão se não estiver na conversa.
