---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# OPS-04 — Primeiro salão operando e receita verificável

Status: proposta de execução comercial; valores/cliente/compromissos pendentes de Thyago. Fonte: pedido atual prioriza finalizar MVP, integrar ao salão e ganhar dinheiro; três pilares DEC-025. O hub do Brain consultado é histórico (19/10, antigo on-hold), não substitui esta orientação atual. Não houve contato com salão, proposta enviada ou cobrança nesta tarefa.

## Resultado-alvo e medidas

Resultado de produto: gestora/profissional usam reserva→atendimento→fechamento/repasse→caixa e CRM com regras corretas, e conseguem repetir no dia seguinte sem intervenção no banco pelo desenvolvedor. Resultado comercial: pagamento combinado recebido por Thyago e custo de implantação/suporte conhecido. Passar teste local não comprova nenhum desses dois resultados.

Sem preço inventado. Preencher com Thyago: salão/contato autorizado, decisor, operadores, dor/custo atual, escopo aceito, implantação R$[ ], mensalidade R$[ ], início de cobrança, canal de recebimento existente, despesas do fornecedor e limite de suporte. Número de clientes, conversão ou retorno do investimento são hipóteses até observados. Não incluir dados pessoais/financeiros privados no repo; manter ficha identificável no canal privado do responsável e só IDs/status no relatório técnico.

## Fatias comerciais curtas (owner Thyago ou pessoa explicitamente autorizada)

1. **COM-A escolha/entrevista:** confirmar primeiro salão e observar uma rotina de agendamento/fechamento/repasse. Registrar tarefas e problemas sem promessa de economia. Validar quais papéis precisam operar e o que faria a gestora pagar. Não construir rede multi-salão, app nativo ou cobrança automática para fazer esta entrevista.
2. **COM-B oferta revisável:** uma página com problema, escopo dos três pilares e modo de comunicação explícito, implantação assistida, entregas, responsabilidades de dados, suporte, critérios de aceite, preço e início de cobrança ainda preenchidos pelo responsável. Distinguir piloto de serviço recorrente. Não enviar proposta/contrato/mensagem ou realizar cobrança sem instrução de envio e destinatário. O plano técnico não resolve termos comerciais/legais sozinho.
3. **COM-C teste assistido:** usar checklist OPS-03; gestora agenda/fecha/confere e profissional opera seu escopo, com registro de onde pediu ajuda. Comparar resultado com processo anterior. Hipótese comercial está validada somente no nível observado: conclusão da tarefa, disposição/compromisso de pagar ou pagamento são evidências distintas.
4. **COM-D cobrança manual inicial:** usar o canal de recebimento que Thyago escolher e processo manual conferido. Registrar aceite, valor combinado, vencimento, valor/data recebidos e estornos fora do repo público. Não implementar billing/PSP/SaaS subscriptions antes de precisar. Baixa de recebimento é fato conciliado; proposta assinada não é dinheiro em caixa.
5. **COM-E decisão após uso:** comparar receita recebida, custos reais e horas de implantação/suporte. Corrigir falha que impede uso/pagamento antes de adicionar funcionalidade. Só ampliar para próximo salão quando rotina, suporte e reconciliação estiverem sustentáveis na amostra observada; não prometer escala a partir de um piloto.

## Quadro mínimo de acompanhamento (sem metas inventadas)

| Indicador | Definição | Evidência |
| --- | --- | --- |
| Salão ativado | Jornada mínima concluída por operador real e repetida em outro turno/dia | Aceite/datas de execução |
| Tempo até primeira operação | Ativação de acesso→primeiro atendimento fechado com sucesso | Timestamps por tenant sem PII nos logs |
| Uso sem intervenção técnica | Jornadas concluídas sem edição manual no DB / jornadas tentadas | Observação e suporte registrado |
| Caixa recebido do SaaS | Pagamentos recebidos menos devoluções no período | Conciliação financeira privada |
| Custo variável observado | Infra/provedor/meios de pagamento/suporte alocado do período | Faturas e apontamento real |
| Contribuição estimada | Receita do período menos custos atribuídos com critério explícito | Cálculo e hipóteses; não chamar de lucro líquido |

## Aceites e prompt

AC-COM1: cliente/decisor/escopo/condições e preço confirmados, sem placeholders tratados como acordo. AC-COM2: jornada operada por usuárias reais e limites comunicados. AC-COM3: recebimento conciliado e suporte/custo registrados; só então marcar primeira receita. AC-COM4: nenhum serviço comprado ou mensagem enviada pelo agente sem autorização específica já aplicável.

> Prepare a ficha/oferta/checklist atribuídos usando somente fatos conhecidos; marque campos pendentes, hipóteses e evidências. Não invente preço, cliente, case de sucesso ou promessa de retorno. Entregue material revisável para Thyago executar/autorizar o envio; código continua obedecendo os gates do MVP.
