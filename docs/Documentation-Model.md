---
title: Fechou - Documentation Model & Governance
type: reference
status: current
knowledge_kind: reusable
project: Fechou
area: documentation
created: 2026-07-21
updated: 2026-10-19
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
| **2. Docs Técnicos** | `docs` | Arquitetura (`C4` e `DEC-024`), contratos de API, diretrizes técnicas (`Technical-Guidelines`), estratégia de testes e ADRs técnicas (`Decisions.md`). | **Canônica Técnica** (como o sistema deve ser construído e operado tecnicamente). |
| **3. Vault Brain** | `/Users/thyago/Documents/Brain` (`wiki/projects/Fechou*` e `wiki/decisions*`) | Visão de produto, Regras de Negócio (`Business-Rules`), Roadmap, Backlog e decisões estratégicas/go-live. | **Canônica de Produto, Domínio e Governança**. |
| **4. Raw Context** | `docs/RAW-CONTEXT.md` e `Brain/raw/` | Rascunhos, notas brutas de descoberta e snapshots históricos de migração. | **Não canônica** (evidência histórica ou hipótese não validada). |

---

## 2. Classes Epistemológicas (`knowledge_kind`)

Todo documento em `docs/` declara no frontmatter sua natureza epistemológica para evitar que agentes confundam uma proposta ou arquitetura-alvo com um fato já implementado no runtime:

| `knowledge_kind` | Significado | Linguagem Esperada | Exemplos em `docs/` |
| :--- | :--- | :--- | :--- |
| `fact` | Estado observado e verificável no código atual | *"implementa"*, *"observado em"*, *"retorna"* | `Current-State.md`, `API.md`, `Architecture.md` (seção As-Is) |
| `decision` | Escolha arquitetural ou de negócio aprovada com data e consequências | *"decidido em"*, *"aprovado"*, *"substitui"* | `Decisions.md` (`DEC-001`..`DEC-024`) |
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
   - **Diátaxis:** Separar documentos de referência (`API.md`, `Glossary.md`), explicação (`Architecture.md`), guias práticos (`Technical-Guidelines.md`, `Testing.md`) e registros decisórios (`Decisions.md`).
   - **C4 Model:** Descrever Contexto, Containers e Componentes/Módulos em `Architecture.md`.
   - **ADR (Architecture Decision Records):** Registrar Contexto, Alternativas, Decisão, Status e Consequências em `Decisions.md` e no Vault.
4. **Regras do Vault Brain (`ai-first`):**
   - Notas no Vault (`/Users/thyago/Documents/Brain`) seguem obrigatoriamente `_CLAUDE.md` e `ai-first-rules.md` (incluindo seção `## For future agent`, `ai-first: true`, `[[wikilinks]]` e uso de hífen ASCII ` - ` em vez de travessão Unicode).
