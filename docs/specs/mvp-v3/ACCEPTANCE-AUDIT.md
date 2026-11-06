---
title: Contrato da auditoria de aceitação do MVP
updated: 2026-11-06
status: current
lifecycle: reference
knowledge_kind: reusable
project: Fechou
---

# Contrato da auditoria de aceitação do MVP

> **Objetivo:** produzir uma lista reproduzível de falhas antes das correções e do acabamento. Consolida o próximo passo do handoff #056; não marca o MVP como aceito.

## Fonte e limites

Origem: [handoff #056](../../archive/execution-2026-11-05/HANDOFF-001-058.md#handoff-056--2026-11-04--decisões-aplicadas-auditoria-interrompida-por-limite-de-uso-orquestrador). Critérios: [decisões](DECISIONS.md), [árvore de desvios](DECISOES-ARVORE.md), [regras de negócio](../../product/Business-Rules.md), [contratos de API](API-CONTRACTS.md), [especificações de UI](ui/UI-00D-DESIGN-SYSTEM-V3.md) e [lab v3](../../prototypes/ui-exploration-20261028/INVENTORY-V3.md).

Conferir checkout, banco e processos. Usar apenas PostgreSQL local identificado; não acessar Supabase nem enviar mensagens reais. Não rodar seed global ou redefinir acesso de terceiros. As contas demo estão no material local de acesso, não são contas produtivas. Sem agentes paralelos.

## Trabalho e aceite

Construir scripts em `tests/e2e/auditoria-*.spec.ts` e registrar as falhas em `Fechou/auditoria-20261104/falhas.md`, conforme o handoff de origem. Nesta atividade, alterar somente scripts/testes de auditoria e sua massa exclusiva; código de produto e correções de regras/telas esperam a apresentação dos achados.

1. Extrair por script os possíveis achados da tentativa anterior, sem carregar transcrições inteiras no contexto. Fontes locais: diretório `Fechou/auditoria-20261104` e logs apontados pelo handoff histórico. Se uma fonte não existir, registrar a lacuna.
2. Exercitar salão novo até primeira comanda e primeiro repasse, por navegação real; conferir estados após recarregar e usar outros papéis. Preparar dados exclusivos da auditoria no destino local validado, preservando o salão demo.
3. Provar matriz por papel: telas e API direta, isolamento entre salões e ausência de valores financeiros indevidos no JSON. Profissional vê só a própria parte; recepcionista recebe somente valores operacionais necessários à cobrança; divisão, comissões, saldos, repasses e gestão financeira permanecem vedados (BR-AUT-007 esclarecida em 2026-11-06).
4. Conferir fechamento, gorjeta, divisão e repasse em centavos por SQL. Abertura de WhatsApp não comprova envio; testes locais não comprovam operação externa.
5. Comparar desktop e celular com o lab. Conferir estados vazios, erro de rede, repetição, recuperação e navegação. Resultado dos oito E2E existentes não cobre sozinho essa matriz.
6. Entregar falhas com gravidade, papel/tela, reprodução, evidência, critério violado e aceite da correção. Distinguir comprovado de não verificado; apresentar a Thyago antes de corrigir.

## Decisões preservadas

Assistente e telas de Mensagens/Campanhas estão fora da rodada atual. Relatar dependências quebradas dentro do escopo, inclusive lista de espera sem notificação. Não reabrir decisões já aprovadas. Dúvidas de onboarding e ação do Início continuam pendentes na fila; não escolher respostas para conseguir passar o teste.

## Resultado e continuidade — 2026-11-06

Relatório reproduzível: [AUD-01 a AUD-11 e matriz de cobertura](../../archive/AUDIT-MVP-2026-11-06.md). Script: [auditoria-mvp.spec.ts](../../../tests/e2e/auditoria-mvp.spec.ts). Conferência pelo terminal/navegador: [API manual](../../reference/API-MANUAL.md).

`AUD-MVP` encerra a entrega deste relatório, sem converter implementação em aceite nem declarar cobertura exaustiva. Os oito testes anteriores permanecem; dez cenários de auditoria acrescentam leitura por papel, jornadas reais, SQL, concorrência, idempotência, entradas inválidas, escopo e sessão. Detectores de achados permanecem vermelhos até correção; AUD-09 registrou conflito entre BR-AUT-007 e o DTO C de M4. Thyago esclareceu a regra em 2026-11-06: recepção pode ver os valores de cobrança, sem gestão financeira; testes devem refletir essa decisão, preservando a evidência histórica.

Em 2026-11-06, após a apresentação dos backlogs, Thyago pediu separar e atualizar as specs antes dos ajustes. O trabalho está decomposto no [pacote COR-01..07](corrections/README.md), com rastreabilidade dos nove achados e das lacunas. `AUD-FOLLOWUP` passa a ser o aceite conjunto; não despacha correções diretamente por este roteiro de auditoria. A habilitação de serviços continua pendente em COR-01. A decisão da recepção já está registrada em [DECISIONS](DECISIONS.md#atualização-de-2026-11-06--cobrança-pela-recepção).

A matriz registra lacunas: combinações monetárias restantes, calendário, reconexão de eventos, troca de senha no mesmo segundo, estados/modais do lab e integrações externas. As cinco primeiras specs validam backend/contratos; COR-06 integra funcionamento e COR-07 alinha UI/UX. Não marcar todos os casos como cobertos por associação com a jornada principal. As restrições acima descrevem a atividade de auditoria entregue; o escopo das correções futuras é definido na nova spec e pela autorização vigente.
