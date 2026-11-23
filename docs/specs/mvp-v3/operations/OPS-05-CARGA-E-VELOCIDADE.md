---
id: OPS-05
status: needs_definition
date: 2026-11-21
lifecycle: active
---

> **Contrato em definição:** os cenários e metas abaixo são proposta até Thyago fechar as decisões pendentes. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# OPS-05: Velocidade e carga antes do piloto

Resultado: saber, com número, se o Fechou aguenta o uso do salão piloto na VPS escolhida, com folga, e qual parte fica lenta primeiro.

Origem: pedido de Thyago em 2026-11-21, testar velocidade e requisições antes de entregar o MVP no salão. Complementa o ensaio de release `REL-A` de [OPS-03](OPS-03-IMPLANTACAO-NO-SALAO.md).

## Limites

- Nunca rodar contra produção com o salão em uso. Alvo: staging na mesma classe de máquina da produção (`REL-A`) ou a produção antes da abertura, com banco descartável criado para o `runId`.
- Somente fixtures sintéticas. Sem dados reais de clientes.
- Sem mensagens reais: `FECHOU_WEBHOOK_DELIVERY_ENABLED=false`.
- Scripts de carga ficam em `scripts/` e não entram no build da aplicação.

## Cenários propostos (a confirmar)

1. **Reserva pública:** abrir a vitrine, consultar disponibilidade e criar reserva, incluindo várias pessoas tentando o mesmo horário ao mesmo tempo.
2. **Operação do dia:** recepção e profissionais navegando agenda e atendimentos, com o canal de eventos ao vivo (SSE) aberto em todos os aparelhos.
3. **Fechamento no pico:** fechamento de comandas e de caixa enquanto a agenda continua recebendo reservas.
4. **Velocidade percebida:** tempo de carregamento das telas principais em celular com rede 4G simulada.

## Decisões pendentes (Thyago)

- Carga-alvo: tamanho da equipe e número de reservas públicas simultâneas no pico real do salão. Proposta inicial: testar 10 vezes esse pico.
- Metas: tempo de resposta da API no p95 e tempo de carregamento aceitável das telas.
- Máquina: provedor e tamanho da VPS (ficha `ENV-A`).
- Ferramenta: proposta `k6` para carga e Playwright para velocidade percebida.

## Aceites

- **AC-OPS5.1:** relatório por commit identificado com cenário, carga aplicada, p50/p95/p99, taxa de erro e consumo de CPU, memória e conexões do PostgreSQL.
- **AC-OPS5.2:** nenhuma reserva duplicada nem divergência de dinheiro sob concorrência.
- **AC-OPS5.3:** principal gargalo nomeado com proposta de correção. Correções entram na fila como tarefa própria; o teste não implementa mudanças de produto.
