---
title: Fechou - Glossary (Ubiquitous Language)
type: reference
status: current
knowledge_kind: reusable
project: Fechou
area: domain
created: 2026-07-21
updated: 2026-10-19
source_of_truth: true
tags: [fechou, glossary, domain, ddd]
---

# Glossary — Linguagem Ubíqua do Fechou

> **Objetivo deste documento:** Padronizar o vocabulário de domínio de negócio e de arquitetura de software (Linguagem Ubíqua do DDD) utilizado no código, nos testes, nas APIs e nas notas do Vault do **Fechou**.

---

## 1. Termos do Domínio de Negócio

| Termo | Definição Canônica no Fechou |
| :--- | :--- |
| **Salão (`Salon` / Tenant)** | Estabelecimento que funciona como raiz de isolamento multi-tenant (`salonId`) para todos os cadastros, agendamentos e registros financeiros. |
| **Gestora (`gestor`)** | Papel administrativo do salão com acesso total às superfícies gerenciais, cadastros, agenda do salão, fechamento de comandas e repasses de saldo. |
| **Profissional (`profissional`)** | Pessoa vinculada ao salão (`comissionada` ou `sublocada`) que executa atendimentos e, quando possui credencial ativa, opera seu próprio escopo no Portal Profissional (`DEC-021`). |
| **Profissional Comissionada** | Vínculo padrão (`tipoVinculo = 'comissionada'`, `geraFinanceiro = true`) cujos atendimentos são divididos pelas Réguas de Comissão (Fatias A, B e C) e geram crédito no `SaldoProfissional`. |
| **Profissional Sublocada** | Vínculo de parceria por aluguel fixo (`tipoVinculo = 'sublocada'`, `aluguelMensal`), cujos atendimentos não sofrem rateio ordinário de comissão do salão (`BR-COM-006`). |
| **Agendamento** | Reserva de horário contendo cliente, profissional, serviço principal, data/hora (em horário civil UTC), duração e adicionais opcionais, com ciclo de status (`agendado`, `finalizado`, `cancelado`, `nao_compareceu`, `bloqueado`). |
| **Atendimento** | Agendamento em execução ou concluído que, ao passar pelo **Fechamento**, gera efeitos financeiros auditáveis. |
| **Adicional / Upsell** | Item complementar opcional vinculado a um serviço principal (`ServicoAdicional`), com preço, duração adicional e modo próprio de comissão (`herda`, `proprio` ou `fixo`). |
| **Bloqueio de Horário** | Reserva administrativa ou pessoal (`status = 'bloqueado'`, `duracaoMinutos`) que ocupa a agenda de uma profissional impedindo agendamentos sobrepostos no intervalo (`DEC-021`). |
| **Fechamento de Comanda** | Operação transacional (`POST /api/atendimentos/fechar`) que finaliza um atendimento `agendado` e persiste atomicamente `Pagamento`, snapshots de `Comissao`/`ComissaoBeneficiario`, `Ledger` e incremento em `SaldoProfissional`. |
| **Régua de Comissão** | Configuração percentual de 3 vias (`percentualA + percentualB + percentualC = 100%`) aplicada ao valor de um serviço ou adicional elegível. |
| **Fatia A (Salão)** | Parcela da comissão destinada ao salão. Quando o próprio salão fornece os insumos (`fornecedorId = null`), a Fatia A absorve também a Fatia B (`BR-COM-004`). |
| **Fatia B (Produto / Insumo)** | Parcela associada ao fornecimento de produto/insumo. Vai para a profissional fornecedora quando informada, ou é absorvida pelo salão quando `fornecedorId = null`. |
| **Fatia C (Execução)** | Parcela destinada à profissional que executou o serviço ou adicional. |
| **Comissão (Snapshot)** | Registro histórico imutável gravado no fechamento (`Comissao` + `ComissaoBeneficiario`) contendo o nome da régua usada, o valor do item e os valores distribuídos a cada beneficiário. |
| **Ledger** | Livro-razão imutável de movimentos financeiros do salão (`receita`, `receita_sublocada`, `comissao_profissional`, `pagamento_profissional`). |
| **Saldo Profissional (`SaldoProfissional`)** | Montante acumulado a pagar (`saldoAPagar >= 0`) a uma profissional dentro de um salão. |
| **Repasse** | Operação exclusiva da gestora (`POST /api/saldos/pagar`) que registra o pagamento à profissional, reduzindo seu `SaldoProfissional` e gravando saída correspondente no `Ledger`. |
| **Link Master vs. Link Pessoal (`DEC-022`)** | Portas de entrada do agendamento público: o Link Master (`/[slug]/agendar`) exibe todo o salão; o Link Pessoal (`/[slug]/agendar?profissional=[id]`) direciona o agendamento para uma profissional específica. |
| **Convite de Profissional (`DEC-023`)** | Fluxo em que a gestora gera um link com token temporário para que a profissional defina sua própria senha no primeiro acesso (`/aceitar-convite`). |

---

## 2. Termos da Arquitetura de Software (`DEC-024`)

| Termo Arquitetural | Significado no Repositório |
| :--- | :--- |
| **Monolito Modular (`DEC-024`)** | Padrão macro-arquitetural em que a aplicação é implantada como um único processo Next.js, mas o código em `src/modules/` é particionado em subdomínios independentes (`identidade`, `catalogo`, `clientes`, `agenda`, `financeiro`). |
| **Camada `domain/`** | Camada interna de cada módulo que contém apenas regras de negócio puras, cálculos e tipos, sem dependência de banco de dados (Prisma) ou framework web (Next.js). |
| **Camada `application/` (`Use Cases` & `Ports`)** | Camada interna do módulo que orquestra casos de uso do sistema e define contratos de saída (`*RepositoryPort`) orientados a agregados. |
| **Camada `infrastructure/` (`Repositories`)** | Camada interna do módulo que implementa os Ports usando o Prisma Client (`db`), garantindo filtro obrigatório por `salonId`, exclusão lógica (`ativo: true`) e isolamento transacional `Serializable`. |
| **Route Handler Fino (`Thin Controller`)** | Arquivo `route.ts` em `src/app/api/**` restrito à adaptação HTTP: lê headers de sessão injetados pelo middleware, valida o payload e delega para `src/modules/<modulo>/index.ts`. |
| **Horário Civil UTC (`DEC-016`)** | Convenção em que o horário de parede do salão (ex.: `09:30`) é armazenado e manipulado nos componentes UTC do objeto `Date`, evitando deslocamentos por timezone do servidor. |
| **Centavos e Basis Points** | Representação inteira no PostgreSQL para valores monetários (`R$ 12,34` = `1234` centavos) e percentuais (`35,5%` = `3550` basis points), convertidos pelo adaptador em `db.ts`. |
