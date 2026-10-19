# AGENTS.md

## Escopo

Este repositorio e a fonte canonica tecnica do Fechou.

Repo canonico:

```text
/Users/thyago/Documents/Projects/Fechou/app
```

## BRAIN

O Vault BRAIN guarda memoria, roteamento, estado operacional e contexto do projeto.

Vault:

```text
/Users/thyago/Documents/Brain
```

Projeto Fechou no Vault:

```text
/Users/thyago/Documents/Brain/wiki/projects/Fechou.md
```

Ponto de retomada: o hub `/Users/thyago/Documents/Brain/wiki/projects/Fechou.md`.

## Protocolos

Para consultar ou registrar no Brain, leia `/Users/thyago/Documents/Brain/_CLAUDE.md`, `/Users/thyago/Documents/Brain/AGENTS.md` e `/Users/thyago/Documents/Brain/index.md`. As normas antigas de 00-AI-System e 99-AI-Memory foram aposentadas; o código continua regido pelas normas deste repositório.

## Regras

- Consultar o hub do projeto e o estado técnico deste repositório antes de editar.
- Preservar o worktree sujo: nao reverter, apagar ou sobrescrever mudancas existentes sem autorizacao explicita.
- Tratar codigo e repo como fonte canonica tecnica.
- Tratar o Vault como memoria, roteamento e estado operacional.
- Depois de validar uma alteração, registrar código, testes e decisão técnica específica no próprio repositório, por meio do histórico Git, PR, issue, ADR ou documentação aplicável.
- Atualizar o hub `wiki/projects/Fechou.md` somente se o estado operacional do projeto mudou. Criar Session ou Worklog no Vault apenas quando houver decisão transversal, gate externo, investigação sem repositório único ou contexto que não seja recuperável de forma razoável aqui.
- Quando o Vault registrar esse contexto, apontar para a fonte canônica; não copiar implementação, diffs ou resultados técnicos já recuperáveis no repositório.
- Nao transformar propostas em decisões ou aprovações sem a escolha humana; siga o contrato do Brain para gravar conhecimento.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
