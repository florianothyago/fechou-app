---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# CORE-04 — Reserva administrável e contato atual

Base ee09ad4. Fontes IMP-05/09, E2E-03..06/09..12 e T-01..10. Dois donos independentes: **AG** em `src/modules/agenda/**`+seus testes, **CRM** em `src/modules/{clientes,comunicacao}/**`+seus testes. Rotas/schema/helpers globais são do integrador. Não concorrer com ARC-02/ARC-04 nas mesmas pastas.

## AG-A — Resumo de reserva autorizado (BKG-SUMMARY)

Ler bookingActor/public-booking, IAgendaReadRepository, PrismaAgendaRepository.owned, endpoints públicos e UI-02. Fonte atual tem link de gerenciamento, mas não leitura pública mínima da reserva. Contrato proposto fechado: `POST /api/agenda/[id]/resumo-publico`, header `Authorization: Bearer <bookingGrant>`, sem body de dados de negócio. Não aceitar publicActor cookie sozinho nem operationId como credencial. HTTP adapter valida grant/bookingActor e chama fachada de agenda; read port recebe actor e bookingId, consulta `id+salonId+publicActorId` atuais. Revogação/vínculos são checados na consulta; nenhuma consulta global por ID.

DTO: `{id,status,dataHoraCivil:string,duracaoMinutos:number,profissional:{id,nome},servico:{id,nome}}`; dataHoraCivil preserva a representação civil atual, com fuso apenas após TMP-C. Não retornar telefone/email/cliente/financeiro/grant novo. Resposta privada `Cache-Control:no-store`; não colocar grant em log/artefato ou gerar URL externa. Atualizar authz allowlist pelo integrador para o novo caminho/método, sem liberar mutações privadas. `401` grant ausente/expirado/inválido; `403/404` acesso inválido conforme padrão consistente contra enumeração. UI-02 depende deste contrato, não deve inventá-lo.

AC-AG-A1: link obtido pela reserva real permite ver resumo e administrar; grant de outra reserva/tenant, revogado ou expirado nega sem dados. AC-AG-A2: os mesmos dados civis exibidos/armazenados, payload mínimo e sem cache público. Sem migration prevista.

## AG-B — Operação e autorização

Reproduzir e fechar gaps IMP-05: botão/início/status suportados, adicionais respeitam colisão/duração, profissional opera somente escopo aprovado DEC-021, imutabilidade após finalizado. CID-B autoriza ator ativo também em replay transacional. Preservar aliases HTTP já usados. UI-02/03/04 integram grant e intenção estável; backend fornece resultado e valida disponibilidade de verdade. Não alterar antecedência/limites públicos D-04: manter regra vigente.

Aceite: AC-05.* pertinentes e E2E-03..06/11; duas sessões no último slot, só uma reserva válida, nenhum evento extra/reversão por replay. UTC/São Paulo sem erro após TMP-C. Sem criar vínculo profissional-serviço obrigatório por histórico.

## CRM-A — Mensagem planejada pode ficar desatualizada

Ler `PrismaComunicacaoRepository.planHook/claimMessage/completeMessage`, MessagePolicy, RetentionPolicy, DA-01.A e testes de comunicação. Antes da correção, escrever regressão: planejar confirmação/lembrete, reagendar/cancelar e só depois claim/envio com provider local. Declarar H-02 reproduzida ou descartada com prova.

Contrato: imediatamente antes do envio, revalidar agendamento atual, status, horário, tenant, cliente/destino, opt-out/cooldown aplicáveis e snapshot/evento de origem. Mensagem antiga vira bloqueada/superada auditável; não sai no provider local. Se o registro não contém metadado para provar validade, propor campo aditivo e migração ao dono DB antes de usar suposição. Não reescrever/apagar Outbox/consumptions. Fencing/lease em instante real; gateway depois do commit e idempotency key estável; resultado incerto não dispara reenvio cego.

## CRM-B — Fila e modos de contato

Integrar TMP-C para ciclo/futuro/cooldown local; conservar exceções operacionais aprovadas. Expor preview elegíveis/bloqueados por motivo e estados preparados/link/pendente/aceito/falha/incerto sem alegar entrega/leitura. Manual wa.me não marca enviado nem inicia cooldown comprovado. URLs/segredo continuam validados no adapter, secret write-only. Paginação/lotes pertencem OPS-02; UI-07 usa DTO explícito.

AC-CRM1: AC-09.1..4 com duas tenants, preferências alteradas depois de preview, evento superado e provider local que aceita/falha/timeout. AC-CRM2: concorrência/crash mantém uma intenção local e fencing; delivery externa desligada por padrão. AC-CRM3: link não promete envio, logs sem telefone completo/grant/conteúdo. E2E-09/10/11 após implementação.

## Prompt e reversão

> Execute só AG-A/B ou CRM-A/B no módulo/paths atribuídos. Não edite outro módulo/frontend/rotas globais em paralelo. Feche os contratos propostos antes do consumidor; use banco real e provider exclusivamente local onde exigido. Escale somente decisão/metadado ausente. Reversão pausa consumidor e preserva recibos/eventos/ledger; não apague histórico para reprocessar tudo.
