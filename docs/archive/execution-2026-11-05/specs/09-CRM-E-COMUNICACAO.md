---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-09 — CRM acionável e comunicação rastreável

Estado: especificado. Prioridade: alta para regras temporais; média para eficiência. Dependências: IMP-01/02/03/08/11.

## Evidência e escolhas

`CrmWorkspace` oferece fila/campanha/mensagens e avisa que link não comprova envio. Repositório revalida cliente no claim, usa leases e registra resultado incerto. Falta validar ponta a ponta alteração de reserva após planejamento antes de entrega; isso é hipótese de regressão, não incidente observado.
Manter comandos operacionais expostos ou orientar por tarefa: recomenda-se UI de contato com estados compreensíveis, detalhes técnicos recolhidos.

## Contrato

- Explicar elegível/bloqueada por motivo acionável: agendamento futuro, opt-out, cooldown, telefone, ciclo. Dias civis seguem IMP-01. Operacionais preservam exceções aprovadas ao cooldown/opt-out; não ampliar bloqueio sem rever regra vigente.
- Prévia de campanha mostra conteúdo, tamanho da base elegível e excluídos por motivo; confirmação cria lote com chave estável. Preview é informativo; revalidar transacionalmente na preparação e imediatamente antes do envio.
- Mensagem operacional planejada deve ser revalidada contra status/horário/snapshot atual antes de sair; reserva cancelada/reagendada impede confirmação/lembrete antigo. Validar também link manual antes de apresentá-lo como contato atual; links antigos já copiados não têm garantia de revogação no WhatsApp.
- Estados distintos: preparado/link disponível, pendente, em processamento, aceito pelo provedor, bloqueado, falhou, resultado incerto. Aceitação HTTP não comprova entrega/leitura no aparelho; não rotular como tal sem callback verificado.
- Falha de rede ambígua não tem reenvio automático cego. Orientar conferência; retry mantém chave do provedor. Abrir wa.me não muda estado para enviado e não inicia cooldown como envio comprovado.
- Configuração de ciclo/cooldown/automação/webhook visível à gestora; segredo write-only, nunca ecoado. Validar URL/destino no envio, preservando SSRF guard, HMAC e entrega desligada por padrão.
- Preparar/processar não exige iniciar daemon externo. Worker em ambiente real pertence IMP-12 e requer destino autorizado.
- Contato direto não representa consentimento promocional novo; opt-out permanece explícito. Telefone normalizado por contrato comum, sem fusão automática de pessoas por número sem decisão de produto.

## Aceite

- AC-09.1: fila com duas tenants e bordas de tempo retorna elegíveis corretos e motivos; preferência alterada após preview bloqueia envio aplicável.
- AC-09.2: planejar lembrete, reagendar/cancelar antes de claim/envio; mensagem antiga não sai no provedor local e motivo fica auditável.
- AC-09.3: provedor local aceita, falha, dá timeout e repete; nenhuma duplicata local e incerteza visível. Reinício recupera lease sem duplicar efeito local.
- AC-09.4: link manual não vira envio; status não promete entrega/leitura. Segredo/grant/telefone completo não vazam em logs/relatórios.

Read: clientes/comunicacao e DA-01.A; write: políticas/ports/repos do consumidor, CRM e configuração, testes. E2E-09/10/11 e PostgreSQL. Migrations somente se requisito demonstrar metadado ausente, com compatibilidade. Reversão pausa consumidor/envio mantendo Outbox e histórico; não reprocessar todos eventos apagando consumptions.
