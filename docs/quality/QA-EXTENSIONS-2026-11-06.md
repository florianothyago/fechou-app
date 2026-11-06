---
title: Implementação dos complementos QA
updated: 2026-11-06
status: current
lifecycle: reference
knowledge_kind: fact
project: Fechou
---

# Complementos QA — 2026-11-06

> **Objetivo deste documento:** registrar o detalhamento e a implementação de QAX-01..04, com evidência por cenário e limites separados do aceite do MVP.

Autorização: Thyago pediu “vamos detalhar eles, atualizar as spec e entao implementar”, após listar os quatro complementos de QA-EXTENSIONS. Fonte: [diagnóstico QA](QA-COVERAGE-2026-11-06.md). Executado sequencialmente na branch `codex/auditoria-mvp-20261106`, sobre `0119150` com alterações locais identificadas. Nenhum schema/migration, nova política de habilitação/sessão ou UI/UX foi implementado.

## Resultado por especificação

| Spec | Teste e cenário | Prova e resultado |
| --- | --- | --- |
| [QAX-01](../specs/mvp-v3/corrections/QAX-01-CONSENTIMENTO-PERSISTIDO.md) | `tests/integration/qa-consentimento.test.ts`, CON-01..06, seis casos | Handlers reais + PostgreSQL: texto/data/origem do aceite; zero efeito sem consentimento ou dado inválido; substituição de cuidado por grant próprio; negação de grant alheio/finalidade errada/clienteId injetado; projeção da recepção, profissional alheia e resumo público; remoção da leitura ativa. PASS, sem fix de produto necessário. |
| [QAX-02](../specs/mvp-v3/corrections/QAX-02-HISTORICO-E-INATIVACAO.md) | `tests/integration/qa-historico-inativacao.test.ts`, HIS-01..04, sete casos | Quatro entidades com histórico, pagamento 22.165 centavos, gorjeta 429 e serviço/adicional 21.736; snapshots duráveis e replay originais preservados. Disputa real com inativação de serviço e profissional admite uma operação e confere recibo/evento/estado final. Acesso alheio negado. PASS. Cliente inativa foi preparada diretamente, pois não existe comando de inativação da cliente; não comprova essa jornada via API. |
| [QAX-03](../specs/mvp-v3/corrections/QAX-03-RECORRENCIAS-E-CSV.md) | `tests/integration/qa-recorrencias-csv.test.ts`, REC-01..03 e CSV-01/02, quatro casos | Dois processadores, repetição, rollback após despesa anterior, retentativa, fevereiro bissexto/dia31, próximo mês e recorrências variável/inativa. CSV real lido por parser independente, todas as células/dias conciliadas com JSON e SQL: serviços34.012, gorjetas1.140, recebimento35.152 centavos. BOM conferido nos bytes, cabeçalhos, papel e isolamento. PASS após fix transacional abaixo. |
| [QAX-04](../specs/mvp-v3/corrections/QAX-04-COBERTURA-E-PROVENIENCIA.md) | `tests/audit-provenance.test.ts`, três casos; fixture real de auditoria e configuração/runner | Helper observou RED por ausência antes da implementação, depois3 PASS. SHA acompanha commit novo; scriptHash acompanha conteúdo; dirty detecta edição/não rastreado sem conteúdo sensível. Nova execução E2E confirmou metadados em seis fixtures. Cobertura src TS/TSX ampliada e medida; integração em55435 guardada e executada. |

São 17 novos casos na pasta de integração e três de proveniência. A execução completa da integração passou **101/101**, em14 arquivos. A pasta também tem casos puros/fakes; a prova real de banco de cada QAX está descrita acima. Não somar contagens de suites como testes únicos.

## Defeito de runtime reproduzido e corrigido

Os quatro novos testes de recorrência/CSV inicialmente falharam. `PrismaDespesasV3.criar` gravava a despesa e chamava `appendEvents` sem criar o registro de operação referenciado pela chave estrangeira da outbox. O PostgreSQL recusava o evento e revertia a transação: não era uma alteração financeira silenciosa nem erro de cálculo.

O adaptador agora grava um reconhecimento interno versionado `{version:1,despesaId}` antes do evento, na mesma transação Serializable, com ator autorizado/sistema e fingerprint SHA-256. Não contém dinheiro no resultado durável e não cria promessa de idempotência HTTP no POST de despesas. REC-01 confere o vínculo operação/evento por SQL e o payload monetário em centavos; REC-02 comprova que despesa, operação e evento são revertidos juntos e que retomar não duplica. Nenhuma alteração na infraestrutura compartilhada da outbox ou no schema foi necessária.

Os erros de ordenação por `id` inexistente na fixture de histórico e a expectativa de BOM após `Response.text()` foram corrigidos nos testes, sem classificação como defeitos do produto. A tabela de operações usa chave composta; o decoder remove BOM, que deve ser conferido nos bytes.

## Baseline de cobertura

Comando: `npm run test:coverage -- --maxWorkers=2`. **1.104 PASS / 98 SKIP**, 174 arquivos aprovados/12 ignorados,48,72s. Os98 opt-in foram executados na integração separada. Inclui todo `src/**/*.ts`/`tsx`, excluindo testes e declarações; não inclui scripts nem navegador na instrumentação.

| Métrica global | Cobertura | Fração |
| --- | --- | --- |
| Statements | 66,04% | 11.355/17.193 |
| Branches | 61,02% | 9.167/15.021 |
| Funções | 62,65% | 3.327/5.310 |
| Linhas | 70,18% | 9.310/13.264 |

| Área | Arquivos medidos | Linhas | Branches |
| --- | --- | --- | --- |
| features | 171 | 80,75% | 68,98% |
| modules | 149 | 65,20% | 55,05% |
| shared | 19 | 93,00% | 84,64% |
| API | 121 | 35,26% | 14,52% |
| páginas/layouts restantes de app | 23 | 0,00% | 0,00% |
| proxy | 1 | 75,55% | 59,37% |

Frações extraídas do JSON Istanbul gerado. As linhas são cobertura da suíte comum: integração PG e Playwright não participam desta medição. Zero nas páginas/layouts não significa ausência de testes de navegador. Baixa cobertura de API orienta investigar handlers ainda não exercitados diretamente; não demonstra por si só falha de autorização. Não foi fixado threshold ou criado gate de coverage no CI; baseline é referência para as próximas alterações, não percentual de qualidade do MVP.

## Verificações e revisão

- Arquitetura21 PASS; tipos e lint PASS. Build PASS no runner E2E.
- `npm run test:integration:e2e`:101 PASS/0 SKIP,20,17s, PostgreSQL160015 em55435 validado,37 migrations alinhadas. Este comando novo verifica status sem aplicar migrations; usa ambiente E2E e não o demo55434.
- `npm run test:e2e`: **13 PASS / 5 FAIL**,58,5s. Mesmos cenários conhecidos: AUD-TELAS, AUD-RECEPCAO, AUD-DETALHE, AUD-NOVO-SALAO e AUD-VERDADE. Os oito E2E anteriores passaram. Nenhum dos nove achados foi encerrado por completar estes complementos.
- Metadados de seis fixtures E2E conferidos: sourceCommit real `0119150...`, workingTreeDirty=true durante implementação e scriptHash correspondente ao arquivo executado. Não confundir SHA da base mais dirty com checkout limpo. Histórico de evidências anteriores preservado.
- Revisão independente somente leitura: zero Critical/Important; um Minor mantido: filtro fixo da pasta faz caminhos adicionais selecionarem por união. Seleção focal suportada/documentada nesta entrega: `npm run test:integration:e2e -- -t 'CON-'` (ou HIS-/REC-/CSV-). Não prometer que um caminho adicional restringe a execução a esse arquivo.

Evidências privadas: `Fechou/auditoria-20261104/qax-0119150-20261106`, logs, manifest/hashes, JSON da cobertura, patch de alterações rastreadas e revisão. Navegador em `execucao-mw5fso13-2aa62cff`; capturas/traces permanecem privados. O log intermediário de recorrência conserva falha da expectativa de BOM; a prova final aprovada é o log de integração completa. Não usar esse intermediário como resultado final.

## Limites e continuação

COR-01/04 continuam com decisões próprias; COR-02/03/05 não foram integralmente executadas por associação com QAXs. COR-06 e UI/UX continuam pendentes. Storage, mensagens externas, recuperação operacional da gestora e piloto permanecem separados. Sem mensagens reais, banco remoto, seed global, merge, push ou deploy; CLAUDE.md preexistente preservado.

O padrão de publicação de evento do caixa merece a regressão PostgreSQL já prevista em COR-02 FIN-08; esta entrega provou/corrigiu despesas, sem alegar aceite do fechamento de caixa inteiro. Testes novos não autorizam inventar regras para concluir as demais specs.
