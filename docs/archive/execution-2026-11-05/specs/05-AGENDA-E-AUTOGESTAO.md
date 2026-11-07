---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-05 — Reserva até cancelamento pela interface

Estado: especificado. Prioridade: alta para acesso público. Dependências: IMP-01/02/03; componentes IMP-11.

## Evidência, risco e escolha

`PrismaAgendaRepository.create` retorna id/accessToken; `src/app/[slug]/agendar/page.tsx` apenas marca sucesso. Página de reagendamento aceita data/hora livres e não apresenta a reserva atual. Risco: reserva sem saída clara para mudança ou correção.
Alternativas: depender da mensagem do consumidor ou entregar acesso também na confirmação. Recomenda-se confirmação com resumo retornado pelo servidor e link de gerenciamento.

## Contrato

- Após reserva, renderizar dados persistidos e ação Gerenciar reserva; não reconstruir confirmação exclusivamente pelo formulário. Disponibilidade é informativa; revalidar dentro da transação.
- Grant com escopo de booking/tenant/finalidade, mantido fora de analytics/logs/referrers. Não usar operationId como credencial. Página de gestão com política no-referrer e sem scripts externos que capturem URL; preferir trocar token por contexto seguro e limpar URL quando tecnicamente viável.
- Leitura do resumo para gestão exige o mesmo grant válido, exposição mínima: serviço/profissional/data/status, sem ficha CRM/telefone completo. Criar endpoint de leitura restrita se ausente, com contrato no API.md e fachada do módulo.
- Gestão apresenta disponibilidade real e resumo antes de confirmar; mudanças concorrentes revalidam. Grant inválido, expirado ou revogado mostra instrução segura de contato, sem revelar reserva.
- Após alteração atualizar resumo; após cancelamento mostrar estado terminal e remover ação inválida. Nenhum efeito local tenta desfazer uma alteração posterior por replay antigo.
- D-04 pendente: limite mínimo/antecedência para reserva e cancelamento público. Até decisão, preservar permissões vigentes; não aplicar bloqueio temporal novo implicitamente ao backoffice ou impedir registro histórico legítimo.
- Cobrir bloqueios, adicionais e duração acumulada; respeitar Link Master/Pessoal e tenant. Cliente sem telefone não ganha promessa de mensagem entregue.
- Corrigir ciclo da chave pública: mesma tentativa usa mesmo payload; seleção alterada após rejeição permite nova intenção com chave nova (IMP-02).

## Aceite

- AC-05.1: reserva pública → gerenciamento obtido pela própria UI → reagendamento → cancelamento; UI e SQL coincidem após recarga.
- AC-05.2: dois browsers disputam slot; um sucesso e um conflito legível, sem duplicar cliente/reserva/evento da operação vencedora.
- AC-05.3: grants cruzados/expirados/revogados não leem nem alteram; token não aparece em log/trace sanitizado.
- AC-05.4: replay de operação antiga não restaura horário/status anterior; conflito não apaga seleção útil nem oferece slot falsamente garantido.

Read: agenda, disponibilidade, public-booking e comunicação (só contrato do link). Write: módulo agenda/fachada/rotas públicas, telas e testes E2E-03..06/11/12. Sem migração por padrão. Reversão preserva autorizações/recibos; se necessário desativar gestão pública mantendo contato seguro, sem liberar por id sozinho.
