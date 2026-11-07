---
title: COR-04 - Sessões e isolamento
updated: 2026-11-07
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# COR-04 — Sessões e isolamento

> **Objetivo deste documento:** caracterizar e fechar a lacuna de revogação no mesmo segundo, preservando permissões atuais em leitura, mutação e recuperação de recibos.

Execução: Lote 2, frente de sessões. Caracterização pode avançar durante o lote 1; correção depende da definição abaixo. Integração final de revogação com EVT-05/COR-05 é obrigatória. Modelo das frentes: GPT-6.1 Terra, raciocínio alto. [Responsabilidades e integração](EXECUTION-BATCHES.md).

## Fontes e limite observado

[Regras comuns](README.md), [CORE-01 CID-B/C](../core/CORE-01-IDENTIDADE-E-PRONTIDAO.md), [BE-01](../backend/BE-01-BASE.md), D-03 em [DECISIONS](../DECISIONS.md) e DEC-027. A auditoria separou os segundos de emissão e troca de senha; portanto não provou revogação dentro do mesmo segundo.

No código atual, `src/shared/http/session-revocation.ts` compara segundos inteiros, guarda a consulta por 15 s e retorna `false` sem `iat` ou em falha da leitura. `tests/session-revocation.test.ts` fixa esse comportamento. Isso é observação do auxiliar; não prova acesso indevido em todas as rotas, cujos casos de uso também validam identidade.

## Caracterização e definição da correção

1. Reproduzir com login real, relógio controlado e duas sessões: emitida antes da troca no mesmo segundo e emitida legitimamente depois dela. Não fabricar JWT como prova da jornada.
2. Mapear proxy/guards, consultas e comandos que efetivamente rejeitam ou aceitam cada sessão; incluir leitura de ganhos, fechamento, replay e canal ao vivo.
3. Propor mecanismo que distinga sessões antigas/novas sem expulsar indefinidamente o novo login. Comparar precisão temporal e versão de sessão; avaliar compatibilidade de tokens e múltiplos processos. Não escolher schema/migration por antecipação.
4. Registrar a política para tokens legados sem `iat`, indisponibilidade do banco e prazo de propagação/cache antes de alterar esses comportamentos. Não reduzir a regra vigente de revogar sessões após redefinição.

As políticas abaixo foram aprovadas; implementação técnica delegada, sem schema novo por antecipação. Recuperação operacional da própria gestora pertence a `GESTORA-RECOVERY`.

## Casos e aceite

| ID | Caso | Resultado exigido |
| --- | --- | --- |
| AUT-01 | Troca antes/depois/no mesmo segundo da emissão | Sessão antiga revogada conforme política fechada; novo login válido |
| AUT-02 | Cache aquecido e processos distintos | Janela medida/documentada; nenhum PASS baseado só em cache de um processo |
| AUT-03 | Usuária removida, papel alterado ou profissional inativa | Leitura, comando e replay negados; nenhuma escrita nova |
| AUT-04 | IDs de outro salão/profissional ou escopo forjado | Sem leitura/escrita/recibo alheio; ator público/worker não é bypass privado |
| AUT-05 | Banco indisponível, token legado e reconexão de eventos | Comportamento comprovado por caminho e política explícita; sem afirmar sucesso por omissão |
| AUT-06 | G/C/R com campos monetários | Preservar projeções da recepção e ganhos próprios; não confiar em ocultação na tela |

Testes-base: `tests/session-revocation.test.ts`, `tests/redefinir-senha.test.ts`, `tests/identity-active-session.test.ts`, `tests/financial-active-session.test.ts`, `tests/integration/financial-active-session.test.ts`, `tests/e2e/auth-tenant.spec.ts` e AUD-ESCOPO na auditoria.

Saída: reprodução da borda, decisão técnica registrada, regressões aprovadas no banco real e sessão/recibo sem novo acesso indevido. Não alterar contratos de credenciais ou publicar detalhes sensíveis em evidências.

## Precisão recomendada pela revisão QA

Origem: [diagnóstico independente](../../../quality/QA-COVERAGE-2026-11-06.md), QA-01, QA-09, QA-10 e QA-12. Recomendações desta COR continuam pendentes; complementos QAX têm evidência própria no README.

O teste atual aceita o mesmo segundo e a auditoria separa segundos; caracterizar a jornada real antes da correção. AUT-03/04/06 devem usar atores persistidos, projeções fechadas e estado determinístico, evitando aceitar vários status quando a fixture permite um resultado único. Persistência de consentimento e histórico após inativação são complementos detalhados em QAX-01..03 (ver README); os testes de opt-out não comprovam consentimento de cuidados.

## Snapshot de execução de 2026-11-06

A [caracterização real](../../../quality/COR-LOTE-1-2026-11-06.md#cor-04--caracterização-sem-correção-de-segurança) reproduziu a sessão antiga aceita no mesmo segundo, inclusive após expirar o cache. Proposta de mecanismo/políticas enviada a Thyago, ainda sem resposta. Nenhuma correção de segurança implementada.

## Políticas aprovadas em 2026-11-07

[Registro de aprovação](../DECISIONS.md#aprovação-de-2026-11-07--habilitações-prontidão-e-sessões). Sessões anteriores à redefinição são revogadas mesmo no mesmo segundo; novo login deve funcionar. Tokens antigos incompatíveis exigem novo login. Indisponibilidade de consulta resulta em acesso protegido temporariamente indisponível com retentativa, sem autorização por omissão nem transformar erro de banco em senha inválida. Sem cache intencional de15s entre processos.

Direção técnica: reutilizar marcador sessoesValidasDesde existente como versão vinculada ao token de sessão; emitir a partir do mesmo estado de credencial validado, evitando corrida login/troca. Consultar identidade/versão atual em cada requisição protegida, conferindo salão/papel/vínculo ativo; erro temporário503, sessão antiga401. Canal longo deve revalidar antes de publicar novos dados e encerrar quando revogada/indisponível, inclusive em reconexão; medir/documentar intervalo do canal sem prometer instantaneidade absoluta entre escritas e entrega. Sem migração de autenticação nem enfraquecer validação dos casos de uso.
