---
title: Fechou - Acabamento dos contratos e fronteiras da arquitetura
date: 2026-10-26
status: implemented
project: Fechou
knowledge_kind: fact
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Acabamento dos contratos e fronteiras — 2026-10-26

Pedido: retomar o planejamento e a execução da arquitetura documentada, priorizando rapidez. Base conferida: `app`, `main`, `c7b510c`, árvore limpa. Implementação em `codex/architecture-completion-20261026`. Na etapa inicial não houve commit/merge/push; em seguida Thyago autorizou explicitamente a integração e publicação no Git, registradas no cursor atual de STATE/HANDOFF. A autorização atual permite avançar no acabamento arquitetural; não resolve D-01..D-04 nem aceita automaticamente os 12 pacotes de evolução de produto.

## Plano executado

| Ordem | Problema concreto | Entrega | Aceite |
| --- | --- | --- | --- |
| 1 | Ports com `Promise<any>` e entradas abertas | Contratos explícitos nos seis módulos; DTOs independentes de Prisma e HTTP | TypeScript e sentinela estática para todos os arquivos de ports |
| 2 | Catálogo com `resource/method` e `URLSearchParams` | 20 operações nomeadas, DTOs e tradução HTTP nas rotas | Regressões de rotas, aplicação e PostgreSQL |
| 3 | Fachada da agenda exporta consultas de infraestrutura | Oito consultas na aplicação e `IAgendaReadRepository`; Prisma isolado no adaptador | Testes de consulta com port injetado, isolamento público/privado e sentinela de fachada |
| 4 | Política de catálogo e retenção misturada à persistência | Validação pura de catálogo centralizada no domínio; aplicação seleciona/ordena fila de retenção | Regressões sem banco e PostgreSQL |
| 5 | Resultados de recibos tratados como JSON sem contrato de saída | Decodificação explícita dos recibos de agenda, financeiro e comunicação no adaptador | Replays, dinheiro, leases e atomicidade na suíte PostgreSQL existente |
| 6 | Proteção estática insuficiente e cobertura fora dos módulos | Quatro sentinelas/casos novos; coverage inclui `src/modules` e `src/shared` | `test:arch`, suíte completa, tipos, lint, build e E2E existentes |

## Decisões de implementação

- Reutilizar as fronteiras existentes em vez de refazer as waves. A alternativa de reescrever todos os repositórios e telas de uma vez aumenta o risco sobre transações/replay e mistura evolução de produto com estrutura.
- Métodos nomeados e DTOs explícitos substituem o despachante genérico; a opção de apenas restringir strings manteria a dependência do protocolo HTTP no port.
- Leituras de agenda recebem um port de dados e montam o resultado na aplicação. A fachada mantém as funções públicas existentes, convertendo query strings para dados simples. Parâmetros repetidos preservam a primeira ocorrência, como `URLSearchParams.get`.
- O adaptador de agenda mantém tenant, ativo, período e ordenação nas consultas. A projeção do catálogo público preserva seus campos e não expõe os campos internos do modelo de leitura.
- A seleção e classificação da retenção passam pela aplicação/política pura; o repositório carrega os candidatos e seus dados.
- As transações Serializable, autorização do replay, fingerprints, JSON monetário em centavos e gravação atômica de negócio/recibo/evento foram preservados. Os decodificadores também verificam resultados recuperados de recibos.

## Evidências

- Boot: arquitetura 13 PASS sobre a base, antes das alterações.
- Ambiente: dependências reinstaladas pelo lockfile e Prisma Client regenerado, pois o checkout tinha dependências ausentes e cliente gerado incompatível com o schema versionado.
- PostgreSQL: Docker Desktop iniciado e container E2E existente retomado, identidade conferida em `127.0.0.1:55435/fechou_e2e`, PostgreSQL 16.15, container `82b4c29b7f62`. Configuração gerada local já existente recuperada da worktree de E2E para o arquivo ignorado do checkout principal, sem conteúdo no Git. Banco de integração antigo do checkout principal não passou na verificação; não foi usado.
- Suíte após as mudanças de código: **45 arquivos / 375 testes PASS, 0 SKIP**, incluindo os **61 testes PostgreSQL**. São 13 casos adicionais: quatro sentinelas/negativos de arquitetura e nove testes de aplicação.
- Arquitetura: **17 PASS**. TypeScript: **PASS**.
- Lint: **PASS**. Build de produção standalone: **PASS**. Worker-check: **PASS**, entrega externa desligada.
- `npm run test:e2e`: **4 PASS** em Chromium, após build e verificação do destino descartável. Fixtures deste run removidas pelo harness. Nenhuma falha final ou SKIP.
- `git diff --check`: **PASS**. As mudanças permanecem locais sobre `c7b510c`, na branch informada. Logs sanitizados de saída em `/tmp/fechou-architecture-*.log`, fora do Git.

Os testes de aplicação novos verificam validação e autorização antes de persistir, projeção pública, propagação de erro de leitura, cálculo/ordenação de retenção e rejeição de acesso profissional. A suíte PostgreSQL continua sendo a evidência para recibos, dinheiro persistido, transações e concorrência; fakes não substituem essa prova.

## Limites e continuação

Esta entrega fecha os contratos e as fronteiras descritos acima. Não representa conclusão integral de todas as melhorias do produto ou de todo refinamento possível de Clean Architecture.

- Os repositórios de comandos ainda encapsulam orquestração e validações dependentes do snapshot transacional. Uma extração adicional exige desenhar ports de transação específicos, preservando DA-01.A, e provas PostgreSQL equivalentes; os 17 testes estáticos não provam essa separação integral.
- As telas extensas não foram decompostas nesta entrega. A separação da apresentação continua ligada às jornadas de IMP-04..09/11, evitando alterar UI sem critério de aceite definido.
- IMP-01..12 mantêm seus aceites pendentes/parciais; não corrigimos implicitamente fuso, semana financeira, sessão revogada, UX de fechamento, políticas públicas, desempenho ou operação produtiva. D-01..D-04 continuam abertas.
- Os quatro E2E existentes cobrem autenticação/isolamento/acessibilidade localizada; não comprovam toda a jornada comercial.
- Sem schema/migration novos, alteração de serviço remoto ou mensagem externa real. Gateway desligado; o worker-check não inicia processamento recorrente.

A continuação deve usar o estado desta branch, sem repetir a migração dos seis módulos. Priorizar a extração transacional e a separação de apresentação por jornada conforme seus aceites, mantendo as decisões de produto pendentes identificadas.

## Integração autorizada posteriormente

Thyago solicitou commit, merge na main e push, além da revisão de pastas. A [revisão](STRUCTURE-REVIEW-2026-10-26.md) documenta a organização; o Git registra os SHAs efetivos. Os resultados e limites técnicos desta entrega permanecem os mesmos.
