---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-01 — Tempo e fusos coerentes

Estado: especificado; política D-01 pendente. Prioridade: alta.
Dependências: nenhuma para regressões; D-01 para schema e implementação definitiva.

## Evidência, risco e escolha

`src/shared/civil-time/agenda-time.ts:parseLocalDateTime` codifica hora civil em componentes UTC. `MessagePolicy.hookValidity`, consultas de lembretes e `PrismaClientesRepository.queue` comparam com instantes reais. `PrismaFinanceiroRepository.fecharCaixa` filtra `createdAt` por limites civis UTC.
Às 09h de São Paulo/12hZ, a reserva civil das 10h é bloqueada. Um lançamento às 22h30 locais fica no dia UTC seguinte. Riscos: comunicação incorreta e divergência diária.
Alternativas: fuso único ou IANA por salão. Recomendação D-01: IANA por salão, com confirmação explícita para novos e legados. Não compensar três horas fixas.

## Contrato e escopo

- A [spec temporal existente](../SPEC-CIVIL-TIME-E2E.md), T-01..10, é parte obrigatória deste pacote; não duplicar implementação.
- Distinguir `CivilDate`, `CivilDateTime` e `Instant` nas fronteiras tipadas. Clock real injetável; servidor/navegador não escolhem o fuso implicitamente.
- Preservar agenda civil existente. Converter para instante apenas com fuso conhecido; datas de ledger/pagamento, eventos, leases e tokens continuam instantes.
- Resolver dia local para dashboard, portal profissional, CRM, lembretes, financeiro e worker; inventariar todos os usos de `new Date`, `toISOString().slice` e filtros de datas desses fluxos.
- Janela de lembrete `(now, now+24h]` medida em tempo real. Cooldown preserva dias civis aprovados. Rejeitar entradas ambíguas/inexistentes por transição de offset, sem deslocar silenciosamente.
- Se D-01 escolher IANA por salão: migration aditiva para campo validado, exposição no cadastro/configurações e plano explícito de confirmação do legado. Não assumir fuso de salões existentes; pendência deve ficar visível e bloquear automação dependente com motivo claro.
- Enquanto houver fuso pendente, leitura histórica continua acessível identificando a limitação; não habilitar fechamento diário novo ou automação com um fuso adivinhado.
- Fora: migrar todo o armazenamento da agenda para instantes ou alterar valores monetários.

## Aceite

- AC-01.1: todos T-01..10 passam, em dois fusos de salão e com processos UTC/São Paulo.
- AC-01.2: lançamento `2026-10-21T01:30Z` pertence ao dia 20 em São Paulo; intervalos são `[início,fim)`, com fim no próximo dia local.
- AC-01.3: relógio igual produz dia correto no portal, dashboard, fila e worker; não há dependência do fuso do navegador.
- AC-01.4: SQL antes/depois comprova que horários civis existentes e JSON monetário não foram deslocados/converteram novamente.

## Testes, entrega e reversão

Regressões puras primeiro; PostgreSQL para seleção de candidatos e filtros de caixa; E2E-12 para exibição. Reusar clock de teste sem endpoint público de controle de tempo. Evidenciar transição histórica IANA, virada de mês/ano e candidatos em bordas.
Read context: shared, agenda, clientes, comunicacao, financeiro; write scope futuro: helper temporal compartilhado, ports/adaptadores desses módulos, configuração de salão e testes. Schema só após D-01 e destino validado. Reversão mantém dados aditivos, desliga automação dependente e usa versão compatível; não executar down migration destrutiva.
