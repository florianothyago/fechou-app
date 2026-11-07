---
title: Fechou - Documentation Model & Governance
type: reference
status: current
knowledge_kind: reusable
project: Fechou
area: documentation
created: 2026-07-21
updated: 2026-11-05
source_of_truth: true
tags: [fechou, documentation, governance]
---

# Documentation Model & Governance

> **Objetivo deste documento:** Definir a arquitetura da própria documentação do **Fechou** — estabelecendo qual camada detém autoridade sobre cada tipo de informação (Código vs. `docs/` vs. Vault Brain), as classes epistemológicas obrigatórias e o padrão de formatação de todos os documentos.

---

## 1. Autoridade por Camada

| Camada | Localização | Função Principal | Autoridade Canônica |
| :--- | :--- | :--- | :--- |
| **1. Codebase** | `.` | Código executável, schema Prisma, migrations e testes automatizados. | **Fato implementado** (o que o sistema realmente executa hoje). |
| **2. Docs Técnicos** | `docs` | Arquitetura, APIs, requisitos e regras de produto, diretrizes, testes, ADRs, contratos das waves, estado e handoff versionados junto ao código. | **Canônica Técnica** (como o sistema deve ser construído e operado tecnicamente). |
| **3. Vault Brain** | Vault pessoal do Thyago (opcional para retomar o código) | Memória pessoal e proveniência. O contexto de produto necessário à execução está versionado em `docs/product/`; decisões mantêm sua aprovação e status originais. | **Contexto complementar e proveniência de decisões humanas**. |
| **4. Raw Context** | `docs/RAW-CONTEXT.md` e `Brain/raw/` | Rascunhos, notas brutas de descoberta e snapshots históricos de migração. | **Não canônica** (evidência histórica ou hipótese não validada). |

---

## 2. Classes Epistemológicas (`knowledge_kind`)

Todo documento em `docs/` declara no frontmatter sua natureza epistemológica para evitar que agentes confundam uma proposta ou arquitetura-alvo com um fato já implementado no runtime:

| `knowledge_kind` | Significado | Linguagem Esperada | Exemplos em `docs/` |
| :--- | :--- | :--- | :--- |
| `fact` | Estado observado e verificável no código atual | *"implementa"*, *"observado em"*, *"retorna"* | `execution/STATE.md`, `API.md`, `Architecture.md` (seção As-Is) |
| `decision` | Escolha arquitetural ou de negócio aprovada com data e consequências | *"decidido em"*, *"aprovado"*, *"substitui"* | `adr/README.md` (`DEC-001`..`DEC-030`) |
| `reusable` | Padrão normativo, guia prático, índice ou glossário | *"deve usar"*, *"é proibido"*, *"convenção"* | `Technical-Guidelines.md`, `Testing.md`, `Glossary.md`, `INDEX.md` |
| `hypothesis` | Tese ou proposta sujeita a validação | *"proposta"*, *"candidata"*, *"a validar"* | `Product-Vision-Proposal.md`, `Roadmap.md` |

---

## 3. Padrão Estrutural de Cada Documento

1. **Frontmatter YAML Obrigatório (em `docs/`):**
   ```yaml
   ---
   title: Fechou - Nome do Documento
   type: reference | explanation | how-to | decision-log | map
   status: current | proposed | superseded
   knowledge_kind: fact | decision | reusable | hypothesis
   project: Fechou
   area: architecture | api | domain | quality | documentation | cross-cutting
   created: YYYY-MM-DD
   updated: YYYY-MM-DD
   source_of_truth: true | codebase | false
   tags: [fechou, ...]
   ---
   ```
2. **Bloco de Objetivo Explícito:**
   Logo após o título `# Título`, todo documento deve conter um callout `> **Objetivo deste documento:** ...` declarando em uma frase clara qual problema ele resolve e o que não pertence a ele.
3. **Referências Metodológicas:**
   - **Diátaxis:** Separar documentos de referência (`API.md`, `Glossary.md`), explicação (`Architecture.md`), guias práticos (`Technical-Guidelines.md`, `Testing.md`) e registros decisórios (`adr/README.md`).
   - **C4 Model:** Descrever Contexto, Containers e Componentes/Módulos em `Architecture.md`.
   - **ADR (Architecture Decision Records):** Registrar Contexto, Alternativas, Decisão, Status e Consequências em `adr/` e no Vault.
4. **Regras do Vault Brain (`ai-first`):**
   - Notas no Vault (`/Users/thyago/Documents/Brain`) seguem obrigatoriamente `_CLAUDE.md` e `ai-first-rules.md` (incluindo seção `## For future agent`, `ai-first: true`, `[[wikilinks]]` e uso de hífen ASCII ` - ` em vez de travessão Unicode).
5. **Princípio da Fonte Canônica Única (Sem Arquivos Ponteiros):**
   - Não criar arquivos markdown de atalho ou ponteiros redundantes (arquivos de poucas linhas cujo único conteúdo é um link para outro arquivo). Referências a decisões, tarefas ou estado factual devem apontar diretamente para as fontes canônicas (`docs/adr/`, `docs/execution/WORK-QUEUE.json`, `docs/execution/STATE.md`).

## Consolidação autorizada em 2026-10-19

Thyago pediu versionar a documentação do projeto e integrar o trabalho na main para retomar por outro canal. `docs/` está na raiz do repositório, junto a `src/`, `prisma/` e `tests/`. Links operacionais são relativos; symlinks externos na máquina de origem mantêm compatibilidade com caminhos antigos e não são necessários em outro checkout.

O PRD técnico em `product/PRD.md` e as regras em `product/Business-Rules.md` são as entradas versionadas para implementação. As quatro outras notas de produto importadas em `product/reference/` preservam contexto e histórico, com hashes das fontes. Em caso de divergência, registrar o conflito e consultar o Thyago; não promover automaticamente proposta histórica a decisão vigente.

O estado de execução de referência é `execution/STATE.md`; logs antigos de handoff preservam o contexto da sua data e não sobrepõem o cursor atual. Segredos e dados pessoais reais ficam fora do Git conforme [Repository-Privacy.md](Repository-Privacy.md).


## Ciclo de vida das especificações e execução

Política adotada na consolidação autorizada por Thyago em 2026-11-05. Desenvolvimento guiado por especificações mantém requisito, contrato, implementação e evidência alinhados durante o trabalho; um plano antigo não é aprovação permanente para executar.

### Lugares e autoridade

- `docs/execution/`: somente README (entrada), STATE (fatos/limites atuais), HANDOFF (última passagem) e WORK-QUEUE.json (pendências). Mantenha uma única fila; não duplicar listas operacionais em outros documentos.
- `docs/specs/`: especificações e critérios de aceite preservados por área. Contratos ainda necessários a manutenção/regressão continuam disponíveis após implementação.
- `docs/reference/`: apoio técnico de consulta; não leitura obrigatória de boot.
- `docs/archive/`: planos encerrados, evidências datadas, filas e handoffs anteriores. Referências históricas não despacham trabalho nem mudam decisões aprovadas.

### Estado documental e estado de entrega são distintos

`lifecycle: active` indica orientação vigente; `reference`, contrato/critério consultável; `historical`, registro sem autoridade de despacho. Esses campos não mudam o status de aprovação de propostas dentro de um documento.

Na fila, `ready` significa sem bloqueio conhecido para a próxima atividade no escopo autorizado; `blocked` exige resolver dependência/decisão/ambiente; `needs_definition` pede fechar escopo/validação; `done` exige evidência explícita. Não confundir conclusão da tarefa com aceite do MVP, prontidão produtiva ou receita. A contagem de tarefas não é percentual de produto.

### Rotina de cada alteração

1. Antes de implementar, conferir a tarefa atual, contrato, aprovação e critérios de aceite. Se houver ambiguidade de negócio ou segurança, registrar a dúvida e pedir decisão; não inventar regra para destravar a fila.
2. Mudou comportamento/contrato? Atualizar a especificação aplicável e testes relevantes no mesmo conjunto de alterações. Preservar IDs de critérios/decisões; uma mudança aprovada declara o que substitui.
3. Ao entregar, registrar evidência e limite (commit, comando/resultado, ambiente, aceite quando houver), atualizar fila e STATE e substituir HANDOFF pela última passagem. Arquivar o handoff anterior quando tiver valor para continuidade; o Git também conserva a história.
4. Ao encerrar/substituir um plano, retirar suas próximas ações da leitura ativa. Preservar critérios ainda válidos em specs e evidências em archive; corrigir todos os links e consumidores antes de mover.
5. Rodar `npm run check:plan` e os gates exigidos pelo AGENTS. O validador impede especificação histórica como base de tarefa, dependências inválidas, conclusão sem evidência e links locais quebrados no conjunto ativo.

Não criar novo arquivo de estado por sessão. Uma reorganização documental não autoriza features, alteração de regra, publicação ou compra de infraestrutura.
