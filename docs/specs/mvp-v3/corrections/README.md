---
title: Pacote de correções e validação do MVP
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: reusable
project: Fechou
---

# Correções e validação do MVP

> **Objetivo deste documento:** separar os achados e as lacunas da auditoria em especificações executáveis, com backend primeiro, integração funcional depois e alinhamento de UI/UX por último.

Origem: pedido de Thyago em 2026-11-06 para separar as specs, atualizá-las e listar seus conteúdos antes dos ajustes. A primeira entrega organizou o trabalho; em seguida Thyago autorizou detalhar e implementar os quatro complementos QA. Isso não aprova decisões de produto ainda pendentes. A [fila](../../../execution/WORK-QUEUE.json) é a única fonte de estados e dependências.

## Ordem e responsabilidade

| Spec | Conteúdo | Origem | Condição para executar |
| --- | --- | --- | --- |
| [COR-01](COR-01-PRONTIDAO-E-HABILITACOES.md) | Prontidão e habilitação profissional/serviço | AUD-02 | Fechar regra de habilitação e alcance da prontidão |
| [COR-02](COR-02-DINHEIRO-E-RECUPERACAO.md) | Cálculos, fechamento, estorno, repasse e recibos | Lacunas monetárias; contrato usado por AUD-04/10/11 | Cobertura pode avançar com regras vigentes |
| [COR-03](COR-03-CALENDARIO-E-DISPONIBILIDADE.md) | Datas, fusos, expediente, ausências e limites | Lacunas de calendário | Cobertura pode avançar; sem redefinir política de agenda |
| [COR-04](COR-04-SESSOES-E-ISOLAMENTO.md) | Revogação, papéis e isolamento entre salões | Lacuna da troca de senha no mesmo segundo | Caracterizar risco e fechar mecanismo de correção |
| [COR-05](COR-05-EVENTOS-E-RECONEXAO.md) | Reconexão, cursor e atualização das consultas | Lacuna de eventos ao vivo | Cobertura do contrato vigente pode avançar |
| [COR-06](COR-06-INTEGRACAO-FUNCIONAL.md) | Remover dados fictícios e ligar ações às APIs | AUD-03/04/05/06/10/11 | Após a validação do backend |
| [COR-07](COR-07-UI-UX-E-ACEITE.md) | Layout, fluxos e comparação com lab | AUD-07/08 e decisões de UX | Após COR-06 e respostas de fluxo |

As cinco primeiras specs pertencem à etapa de backend/contratos. A maioria dos achados observados está no consumo desses contratos pelas telas: não há evidência de que os ganhos fixos ou o preço de fallback tenham sido gravados no banco. COR-06 corrige funcionamento; COR-07 trata apresentação e experiência.

## Regras comuns e evidência

- Preservar [Business-Rules](../../../product/Business-Rules.md), [API-CONTRACTS](../API-CONTRACTS.md), [DECISIONS](../DECISIONS.md) e arquitetura modular. As specs abaixo refinam o trabalho pendente; não substituem contratos inteiros nem reativam waves antigas.
- Recepção vê itens/valores necessários à cobrança, incluindo total/desconto/gorjeta. Gestão financeira só da gestora; profissional mantém seus próprios ganhos. AUD-01/09 continuam esclarecidos; não reabri-los como defeitos.
- Cada cenário recebe ID, regra, entrada, papel/salão, resultado HTTP esperado, efeito esperado no banco, teste e resultado da execução. Caso ainda não executado permanece pendente. Mock não comprova persistência ou concorrência.
- Banco exclusivo local validado pelo runner, dados sintéticos por execução e limpeza por IDs exatos. Sem seed global, banco remoto, mensagens reais, credenciais em logs ou alteração do demo. Sem agentes paralelos neste pacote.
- Primeiro reproduzir/identificar o teste existente; depois corrigir apenas a falha demonstrada no escopo autorizado. Preservar asserções úteis e os oito E2E anteriores. Não mudar expectativa para esconder um achado.
- Por entrega: testes focais pertinentes; arquitetura, Vitest e tipos conforme AGENTS; `npm run check:plan` e `git diff --check`. PostgreSQL real quando houver escrita, concorrência ou reconciliação; Playwright para jornada/tela. Registrar ambiente, commit, comando, resultado e limites.
- `ready` permite detalhar/executar apenas o escopo autorizado. A autorização posterior de Thyago cobre os complementos QAX-01..04 detalhados abaixo; não autoriza inventar decisões pendentes de outras CORs. Decisão pendente bloqueia somente sua parte.

## Rastreabilidade e conclusão

| Achado aberto | Dono da correção | Apoio |
| --- | --- | --- |
| AUD-02 | COR-01 | COR-03; consumidor mínimo de onboarding na própria COR-01 |
| AUD-03/04/05/06/10/11 | COR-06 | COR-02 para dinheiro/recuperação; COR-04 para acesso |
| AUD-07/08 | COR-07 (`UI-POLISH`) | COR-02 para fonte do recebido do dia |

`AUD-FOLLOWUP` é o aceite conjunto destas entregas, não uma segunda implementação. Só conclui com os nove achados tratados, testes associados aprovados e lacunas selecionadas demonstradas ou explicitamente mantidas abertas. Um bloqueio externo não pode ser chamado de PASS.

## Pendências que continuam separadas

- `STORAGE`: adaptador real de fotos, [BE-03](../backend/BE-03-RESERVA-PUBLICA.md). Não é corrigido por trocar estados visuais.
- `WA-PILOT`: conta/coexistência/preço e envio real, [INT-01](../integration/INT-01-N8N-WHATSAPP-E-CHATBOT.md). Lista de espera sem entrega externa permanece risco operacional.
- `GESTORA-RECOVERY`: procedimento operacional para recuperar a própria gestora, [CORE-01](../core/CORE-01-IDENTIDADE-E-PRONTIDAO.md). COR-04 não entrega esse procedimento.
- `PILOT`: implantação, backup/restore, rollback e aceite de usuárias, [OPS-03](../operations/OPS-03-IMPLANTACAO-NO-SALAO.md). Testes locais não encerram esta tarefa.

Evidência anterior: [auditoria e adendo](../../../archive/AUDIT-MVP-2026-11-06.md). A última execução foi 13 PASS / 5 FAIL; separar specs não altera esse resultado.

## Revisão independente da cobertura — 2026-11-06

Thyago pediu explicitamente um agente QA para avaliar a precisão dos testes por área e jornada. Essa autorização permite um revisor delegado para o diagnóstico; não autoriza implementação paralela nem altera decisões de produto. A restrição geral de agentes acima continua para a execução das correções.

O [diagnóstico de QA](../../../quality/QA-COVERAGE-2026-11-06.md) cruza jornadas, testes, asserções e limites. Recomendações de cobertura não são defeitos automaticamente comprovados nem cenários já implementados. A fila continua única; os critérios adicionais pertinentes ficam vinculados às respectivas CORs.

Prioridade proposta: QA-01..04 reforçam revogação, prontidão e verdade das operações/telas já afetadas pelos achados; QA-05..08/11 aprofundam dinheiro, calendário, espera, eventos e gestão pública pelo link. Cada COR recebeu a precisão pertinente, preservando IDs e dependências. A revisão não aprova o MVP nem encerra achados.

`QA-COVERAGE` registra a entrega do diagnóstico. Após autorização de Thyago, `QA-EXTENSIONS` foi detalhada e implementada nas quatro specs abaixo. O diagnóstico histórico continua preservado; a conclusão destes complementos não encerra os nove achados nem as demais CORs.

## Complementos QA detalhados e implementados

| Spec | Origem | Entrega |
| --- | --- | --- |
| [QAX-01](QAX-01-CONSENTIMENTO-PERSISTIDO.md) | QA-09 | Consentimento e privacidade persistidos; seis casos PG |
| [QAX-02](QAX-02-HISTORICO-E-INATIVACAO.md) | QA-10 | Preservação histórica e disputa de inativação; sete casos PG |
| [QAX-03](QAX-03-RECORRENCIAS-E-CSV.md) | QA-13 | Concorrência, rollback, mês e CSV; quatro casos PG; fix de despesa/evento |
| [QAX-04](QAX-04-COBERTURA-E-PROVENIENCIA.md) | QA-14 | Coverage integral src, SHA/dirty/hash e runner de integração55435 |

[Plano encerrado](QA-EXTENSIONS-IMPLEMENTATION.md) e [evidências/limites](../../../quality/QA-EXTENSIONS-2026-11-06.md). Revisão final delegada somente leitura conforme skills de execução/revisão; não houve implementação paralela.
