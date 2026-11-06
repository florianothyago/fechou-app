---
title: Estado operacional do MVP
updated: 2026-11-06
status: current
lifecycle: active
knowledge_kind: fact
project: Fechou
---

# Estado operacional do MVP

> **Objetivo:** apresentar a base atual, evidências e pendências reais; relatórios detalhados ficam fora da leitura de boot.

## Base e ambiente

- Checkout Git: `Fechou/app`, branch `codex/auditoria-mvp-20261106`. Base inicial do produto `d2eff81`; diagnóstico QA em `0119150`. A implementação QAX subsequente, entregue em b7b7566, alterou o adaptador de despesas e a infraestrutura de testes, conforme relatório abaixo. Sem schema/migrations, merge/push/deploy.
- Limpeza preservada: código/arquivos em9f227c3, remoção autorizada de15 worktrees eme1eb4af e consolidação documental emd2eff81. Branches/backups privados preservados; checkouts app e Orca amphipod. CLAUDE.md não rastreado preexistente preservado.
- Snapshots de outras branches em2026-11-05: codex/v3-stream b2d3071, main local3d9d29f, origin/main0a972fc; conferir antes de integrar.
- Desenvolvimento em3000/PG55434. Testes exclusivos em3101/PG55435, container/banco validados e37 migrations alinhadas. Novo `npm run test:integration:e2e` executa integração em55435 sem aplicar migrations; comando habitual `test:integration` aponta55434. Sem seed global, dados demo, banco remoto ou entrega externa nesta rodada.

## Implementado e verificado

Seis módulos e base v3 com sessão, papéis, fuso, eventos e telas integradas localmente. [Contratos por área](../specs/mvp-v3/README.md). Ainda sem aceite do MVP/piloto.

Thyago autorizou detalhar e implementar os quatro complementos do diagnóstico QA. [QAX-01..04](../specs/mvp-v3/corrections/README.md#complementos-qa-detalhados-e-implementados) concluídas com [evidência por cenário](../quality/QA-EXTENSIONS-2026-11-06.md):17 novos casos na pasta de integração e3 de proveniência. Consentimento persistido/isolamento; histórico pós-inativação e corrida com nova reserva; recorrências/CSV; coverage integral src e SHA/dirty/hash dos testes.

Defeito novo reproduzido: despesas publicavam evento sem operação pai exigida pela FK. Corrigido em PrismaDespesasV3, com reconhecimento interno e evento na mesma transação. Concorrência, rollback e retentativa comprovados; sem nova garantia de replay HTTP. Não equivale a concluir todo Financeiro/COR-02.

Verificação final QAX: arquitetura21 PASS; suíte comum com coverage1.104 PASS/98 SKIP; integração separada101 PASS/0 SKIP em14 arquivos; tipos, lint e build PASS. Os101 incluem98 opt-in e3 já coletados na comum; não somar como testes únicos. Coverage da suíte comum:70,18% linhas e61,02% branches; PG/Playwright não entram nessa métrica. [Baseline por área e limites](../quality/QA-EXTENSIONS-2026-11-06.md#baseline-de-cobertura).

Nova execução E2E: **13 PASS/5 FAIL**, mesmos cenários AUD-TELAS, AUD-RECEPCAO, AUD-DETALHE, AUD-NOVO-SALAO e AUD-VERDADE. Os oito anteriores passaram. Os nove achados permanecem abertos; não ocultar detectores para obter verde. A auditoria original11/7 e a mudança de critério da recepção estão preservadas no [relatório histórico](../archive/AUDIT-MVP-2026-11-06.md).

Evidências privadas QAX em `Fechou/auditoria-20261104/qax-0119150-20261106`; E2E em `execucao-mw5fso13-2aa62cff`. Artefatos registram SHA0119150 + dirty=true durante implementação e hash do script conferido, sem fingir checkout limpo. Revisão final independente: zero Critical/Important; Minor conhecido de filtro de caminho do runner, seleção focal via -t documentada.

## Decisões preservadas e limites

Recepção vê itens/preços/total/desconto/gorjeta necessários à cobrança. Gestão financeira permanece com a gestora; recepção sem divisão/comissões/lucro/saldos/repasses/despesas/caixa/relatórios/total gasto da cliente. Profissional mantém próprios ganhos. [Decisão literal](../specs/mvp-v3/DECISIONS.md#atualização-de-2026-11-06--cobrança-pela-recepção). AUD-01 reclassificado/AUD-09 esclarecido, sem novo bloqueio por data na agenda.

Gestora redefine senha da equipe;360dialog para piloto; assistente fora do MVP; Mensagens/Campanhas depois do MVP. Conta/contratação e envio real não comprovados. Lista de espera pode prender vaga30min sem avisar com entrega externa desligada; não foi escolhida política alternativa.

Cliente inativa foi preparada diretamente nos testes: não existe comando de inativação da cliente. CSV vigente contém resumo/série diária, sem nomes/descrições. QAX não entrega esses fluxos ausentes nem redefine regras.

## Próxima atividade

Verificação da atualização documental dos lotes: arquitetura21 PASS, tipos/check:plan PASS; suíte comum1103 PASS/1 FAIL/98 SKIP. O teste de confirmação de repasse em financeiro-page falhou na suíte completa e passou na reexecução isolada do arquivo (5 PASS). Causa ainda não determinada; conferir estabilidade na COR-02, sem declarar a suíte completa verde. Detalhes no handoff atual.

[Fila vigente](WORK-QUEUE.json): QA-EXTENSIONS/QAX-01..04 concluídas; CORs continuam próprias. Backend/contratos primeiro, integração funcional depois, UI/UX por último.

- COR-01: definir seleção de habilitações e se prontidão exige todos os serviços ou um caminho válido. Não presumir que toda profissional faz todo serviço.
- COR-02/03/05: executar cobertura restante de dinheiro, calendário/gestão pública/lista de espera e eventos conforme precisões QA. A regressão PG de caixa continua necessária; provar despesas não prova todo caixa.
- COR-04: caracterizar revogação no mesmo segundo e fechar mecanismo/políticas de legado/cache/erro. Não alterar regra de segurança por palpite.
- COR-06: AUD-03/04/05/06/10/11; COR-07/UI-POLISH: AUD-07/08, respostas de fluxo e seleção de telas. AUD-02 pertence à COR-01.
- Storage, WhatsApp/n8n, recuperação operacional da própria gestora e piloto permanecem separados. Sem aceite externo por associação a testes locais.

Organização paralela aprovada por Thyago e registrada no [plano de lotes](../specs/mvp-v3/corrections/EXECUTION-BATCHES.md): lote1 COR-02/03/05, lote2 COR-01/04 após definição, lote3 COR-06, lote4 UI-POLISH. Até3 implementadores GPT-6.1 Terra com raciocínio alto e uma coordenação; testes compartilhados serializados. EVT-05/revogação só encerra após COR-04, sem liberar COR-06 antecipadamente. Esta atualização é documental, sem nova correção iniciada; estados e bloqueios mantidos. Não disparar filas históricas. [Verificação manual da API](../reference/API-MANUAL.md).
