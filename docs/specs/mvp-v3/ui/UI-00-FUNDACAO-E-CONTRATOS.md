---
id: UI-00
status: ready_for_slices
date: 2026-10-27
baseline: ee09ad4
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-00 — Fundação de leitura, intenção de comando e composição

Objetivo: permitir que cada jornada seja implementada por uma tarefa pequena, sem repetir transporte, resultado incerto ou tratamento de sessão. Esta spec detalha IMP-02 e a fatia transversal de IMP-08/11; preserva os AC existentes. Não é evidência de implementação. A microtarefa UI-00.A está reservada ao integrador/root; ninguém cria helper concorrente.

## Baseline e leitura mínima

Ler `AGENTS.md`, `STATE.md`, IMP-02, IMP-08, IMP-11, `src/hooks/useSession.ts`, `src/components/config-drawer.tsx`, `src/shared/http/operation-id.ts` e o contrato HTTP da jornada a integrar. Já existem primitives em `src/components/ui`, fachadas backend tipadas e quatro E2E iniciais; não reinstalar harness nem refazer UI de autenticação acessível.

`useSession` atual retorna nome/email/nome do salão/slug, sem identidade completa para escopo de storage. `MeResult` não oferece `salonId`: a integração de comandos privados depende de identidade fornecer `userId`/`salonId` confiáveis no contrato autenticado, sem derivá-los de slug. UI-00.A puro não depende dessa mudança. Contrato requerido por CORE-ID: acrescentar `salonId` ao DTO autenticado; `userId=data.id`, papel normalizado e profissionalId vêm do servidor. Não criar um campo userId diferente sem necessidade de compatibilidade.

## Contratos fechados propostos

- `src/features/shared/http/request-json.ts`: `requestJson<T>(path, decode, {signal,...request})` verifica HTTP e JSON, executa decoder de `unknown`, distingue `unauthenticated`, `forbidden`, `validation`, `conflict`, `network`, `server`, `invalid-response`. Não captura senha/grant/cookie em logs. Não muda regra do backend nem infere sucesso de 2xx com corpo inválido.
- `ReadState<T>`: `idle | loading | ready{value,updatedAt} | refreshing{value,updatedAt} | stale{value,updatedAt,error} | error{error}`. `value=0`/lista vazia só existem após resposta válida. Refresh falho mantém último valor com aviso; primeira falha não mostra zero. Abort/contador de requisição impede resposta antiga sobrescrever filtro atual.
- `src/features/shared/commands/command-intent.ts` (UI-00.A): intenção imutável com versão, `scope:{salonId,userId}`, `lane` (endpoint/ação+entidade), key aleatória e snapshot JSON; estados `prepared/sending/uncertain/confirmed/rejected`. Interfaces de storage e geração de key injetadas; nenhuma dependência de React, fetch ou banco. Cada nova intenção legítima recebe key nova; preparar novamente a mesma intenção pendente com payload canônico igual reutiliza a key; retry reutiliza os mesmos bytes de payload e key. Intenção incerta bloqueia outra intenção na mesma lane até recuperação/reconciliação explícita. `clearScope` só limpa o escopo indicado.
- UI-00.C: controller React usa o helper e o client HTTP; transporte interrompido, 5xx e resposta inválida depois de envio mantêm `uncertain`, sem assumir rollback. Rejeição de negócio claramente retornada pode encerrar a intenção conforme contrato. `confirmed` guarda recibo validado; falha do refresh posterior não muda esse estado nem oferece repetir pagamento confirmado. Distinguir falha antes do envio de resultado desconhecido depois dele.
- Persistir apenas comandos financeiros mínimos em `sessionStorage` por aba, versão e escopo. Nunca persistir senha, cookie, JWT, grant público, corpo de mensagem com contato ou acesso público. A base pura pode rejeitar campos proibidos; a allowlist de payload pertence à integração da jornada. Recarga na mesma aba recupera pendente; mudança de usuário/salão não o reutiliza. Fechamento de aba não promete recuperação.
- `OperationFeedback` recebe estado discriminado e callbacks de retry/reconciliação; renderiza texto persistente, `aria-live`/alert apropriado, sem toast como única prova. Usa primitives existentes, identidade visual e reduced-motion.

## Ownership e paralelismo

| Fatia | Dono exclusivo | Arquivos |
| --- | --- | --- |
| UI-00.A | root/integrador já designado | `src/features/shared/commands/command-intent.ts` e seu `.test.ts` |
| UI-00.B | executor HTTP/leitura | `src/features/shared/http/**`, `src/features/shared/feedback/**` e testes próprios |
| UI-00.C | integrador UI-I | adapters React em `src/features/shared/commands/**` exceto .A; integração de identidade/logout |
| UI-I | um único integrador por lote | `src/app/page.tsx`, `src/app/profissional/page.tsx`, `src/components/config-drawer.tsx`, `src/hooks/useSession.ts`, wiring dos helpers globais |

Nenhum executor de jornada edita arquivos UI-I em paralelo. Ele entrega componentes/hooks públicos e props nesta pasta da jornada; UI-I compõe depois. `src/components/ui/**`, `useTema`, tokens de tema e navigation compartilhada só mudam por tarefa separada do integrador. Backend continua em `src/modules`; código cliente não importa `index.ts` servidor nem infraestrutura de módulos.

## Subtarefas e aceite

1. **UI-00.A (pronta):** tipos/store puro. Testar key estável em retry, payload congelado, duas intenções iguais legítimas com keys distintas, lanes/escopos isolados, hydrate válido/legado inválido, transições proibidas e clearScope sem apagar outra conta. Não simular atomicidade SQL com esse teste.
2. **UI-00.B (paralela a A):** decoder/transporte e estados de leitura. AC-U00.1: 401/403/500, JSON inválido/offline e resposta fora de ordem nunca viram sucesso vazio; AC-U00.2: refresh falho preserva valor marcado desatualizado e retry recupera.
3. **UI-00.C (após A/B e contrato autenticado):** hooks e limpeza de escopo. AC-U00.3: perder resposta após commit e recarregar preserva comando, payload e key; AC-U00.4: logout/troca de conta elimina acesso aos pendentes privados sem apagar recibo servidor; AC-U00.5: confirmado+refresh falho continua confirmado. E2E-06/07/08 com backend real e SQL, interceptando só a resposta de transporte.
4. **UI-I.1:** manter `useSession` como API de compatibilidade, acrescentando escopo validado e estado de falha explícito. Não apagar o hook legado antes de migrar todos os consumidores.

Validar `test:arch`, Vitest e TypeScript. Componentes novos: teclado, 360px/desktop, zoom 200% e reflow 320 CSS px; testar diálogo com Escape/foco retornando sem limpar intenção incerta. Gates de navegador e PostgreSQL são sequenciais no destino exclusivo verificado.

## Parar, reversão e não escopo

Escalar se for necessário inventar formato de recibo, canal de recuperação, regra de retry do provedor ou identidade do tenant. Não criar endpoint de consulta pública por operationId. Uma reversão pode restaurar consumidores anteriores, mantendo recibos e campos compatíveis; não apagar storage indiscriminadamente nem histórico do servidor. Sem offline outbox, redesign, banco remoto, envio real ou deploy nesta fatia.

## Prompt para executor menor

> Execute somente a fatia UI-00.A/B/C que foi atribuída a você, após ler esta spec e seus arquivos mínimos. Confirme branch/status; há agentes concorrentes, preserve suas mudanças. Trabalhe apenas no write scope da fatia, mantendo tipos explícitos e todos os estados discriminados. Não edite arquivos UI-I nem src/modules/prisma. Implemente os casos de aceite descritos, registre testes reais e limites; interrompa para informar ao integrador se o contrato exigir decisão nova. Não faça commit/merge/push ou toque serviços externos. Entregue paths, contrato exportado, testes e o wiring pendente.

A interface exata da fatia A está em [UI-00.A](UI-00A-COMMAND-INTENT.md). Contratos backend aditivos e novos endpoints estão em [API-CONTRACTS](../API-CONTRACTS.md). A implementação local de A não conclui integração financeira, logout ou AC-02.*.

## v3 (2026-10-29)

A base visual, o kit, as molduras e os dados ao vivo das telas v3 estão em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md) (marco M1). Os contratos de leitura e intenção de comando desta spec continuam valendo. A integração por marco (M?.INT) substitui o integrador único UI-I das telas v2.
