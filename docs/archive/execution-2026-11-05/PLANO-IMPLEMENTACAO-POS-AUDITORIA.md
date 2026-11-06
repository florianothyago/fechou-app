---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Plano de implementação pós-auditoria do Fechou

Data: 2026-10-20. Estado: IMP-10/11 parcialmente implementados (harness/autenticação); demais pacotes pendentes. Consolidação local na main autorizada; resultado esperado ainda será alinhado.
Base factual: `ab3fd169f994e9b8fdcf36e4998b9279dbd7792f`.
Branch documental: `codex/fechou-time-e2e-spec-20261020`; worktree `Fechou/worktrees/review-time-e2e-20261020`.

> **Autorização posterior — consolidação:** Thyago pediu commit/merge local de todo trabalho existente, seguido da pergunta sobre resultado esperado e dos quatro passos de conclusão. Esse pedido autoriza a integração atual, não aprova automaticamente decisões de produto, implementação integral, push ou deploy. O [cursor atual](STATE-through-2026-11-05.md#0-cursor-da-consolidação--2026-10-20) prevalece sobre os limites históricos de elaboração abaixo. Código recente `0d2d214`; preservação da origem `4c73c3f`.

## 1. Resultado pretendido e limites

Entregar uma jornada coerente: criar conta → configurar salão → reservar → atender → cobrar/distribuir → conferir caixa/repassar → acompanhar retorno. Gestora administra seu salão; profissional opera apenas seu escopo; cliente administra reserva com autorização pública específica.
O pedido desta etapa autoriza definir e escrever specs. Não é autorização para executar código de implementação, migrations, ativar serviços externos, enviar mensagens, tocar Supabase remoto, fazer commit/push/merge/deploy. As waves anteriores continuam entregues na branch própria; seus PASS históricos não comprovam estes novos aceites.

Este plano cobre os achados da auditoria transversal e as fundações para validar as jornadas. Não significa auditoria exaustiva já concluída, certificação WCAG, pentest ou prontidão produtiva. Novos achados precisam evidência e entrada própria antes de ampliar escopo.

## 2. Evidência e rastreabilidade

| Achado | Evidência na base | Risco | Spec responsável |
| --- | --- | --- | --- |
| F-01: repasse sem chave estável | `src/app/financeiro/page.tsx:handlePagar`; `src/shared/http/operation-id.ts` | Repetição após resposta perdida pode registrar outro repasse parcial | IMP-02 |
| F-02: civil vs instante | `agenda-time.parseLocalDateTime`, `MessagePolicy.hookValidity`, consultas de fila/lembrete | Futuro interpretado como passado | IMP-01/09 |
| F-03: corte UTC no caixa | `PrismaFinanceiroRepository.fecharCaixa` | Movimento no dia local errado | IMP-01/07 |
| F-04: grant descartado pela UI | `src/app/[slug]/agendar/page.tsx:confirmar`; `PrismaAgendaRepository.create` | Reserva sem acesso direto à gestão na confirmação | IMP-05 |
| F-05: cadastro cria sessão e pede login | login/page.tsx; session-response.ts | Confusão/repetição de cadastro | IMP-03 |
| F-06: prontidão por contagens independentes | `PrismaIdentidadeRepository.onboarding` | Fluxo configurado incompleto | IMP-04 |
| F-07: HTTP falho vira zero/vazio | financeiro/page.tsx:fetchSaldos/fetchHistorico | Informação financeira falsa | IMP-08 |
| F-08: capacidades sem UI coerente | page.tsx vs profissional/page.tsx; endpoints despesa/estorno/caixa | Recursos inacessíveis na rotina | IMP-06/07 |
| F-09: semana tem seis dias | PrismaFinanceiroRepository.historico, fim exclusivo menos seis | Série e período divergentes | IMP-08 |
| L-01: matriz E2E completa pendente | Ausente em ab3fd16; harness e quatro testes entregues em 0d2d214 | Jornadas de negócio ainda sem prova completa no navegador | IMP-10 |
| H-01: revogação de sessão já emitida | middleware JWT e owned de agenda; login bloqueia inativa | Possível uso privado após desativação, exige reprodução | IMP-03 |
| H-02: alteração após planejamento de mensagem | planHook vs claimMessage | Possível envio de snapshot superado, exige regressão | IMP-09 |
| L-02: desempenho/acessibilidade sem avaliação integral | consultas sem paginação; nenhuma medição representativa nesta auditoria | Escalabilidade/usabilidade ainda sem evidência | IMP-11/12 |

F = achado por código/reprodução limitada; H = hipótese que precisa regressão; L = lacuna de evidência. Nenhum H deve virar incidente confirmado no handoff.
Reproduções em memória: reserva civil 10h bloqueada às 09h São Paulo/12hZ; ledger às 22h30 locais do dia 20 fora do filtro UTC do dia 20; `[amanhã-6 dias,amanhã)` contém seis dias completos.

## 3. Índice de specs e dependências

| Pacote | Contrato | Dependências para entrega completa | Evidência E2E |
| --- | --- | --- | --- |
| IMP-01 | [Tempo e fusos](specs/01-TEMPO-E-FUSOS.md) | D-01; regressões podem começar antes | E2E-12 |
| IMP-02 | [Comandos e recibos](specs/02-COMANDOS-E-RECIBOS.md) | Base REM-001E já entregue | E2E-06/07/08 |
| IMP-03 | [Identidade e acesso](specs/03-IDENTIDADE-E-ACESSO.md) | D-03 só para recuperação real | E2E-01/02/11 |
| IMP-04 | [Onboarding e catálogo](specs/04-ONBOARDING-E-CATALOGO.md) | IMP-01/03/11 | E2E-02/03/07 |
| IMP-05 | [Agenda e autogestão](specs/05-AGENDA-E-AUTOGESTAO.md) | IMP-01/02/03/11 | E2E-03..06/11/12 |
| IMP-06 | [Fechamento do atendimento](specs/06-FECHAMENTO-DO-ATENDIMENTO.md) | IMP-01/02/03/04/08/11 | E2E-07/11 |
| IMP-07 | [Caixa, repasses e estornos](specs/07-CAIXA-REPASSES-E-ESTORNOS.md) | IMP-01/02/03/06/08; D-02 para conferência expandida | E2E-08 |
| IMP-08 | [Leituras e períodos](specs/08-LEITURAS-E-PERIODOS.md) | IMP-01/11 | E2E-07/08/12 |
| IMP-09 | [CRM e comunicação](specs/09-CRM-E-COMUNICACAO.md) | IMP-01/02/03/08/11 | E2E-09/10/11 |
| IMP-10 | [E2E e evidências](specs/10-E2E-E-EVIDENCIAS.md) | Harness independente; aceite final após jornadas IMP-01..09/11/12 aplicáveis | E2E-01..12 |
| IMP-11 | [Interação e acessibilidade](specs/11-INTERACAO-E-ACESSIBILIDADE.md) | Componentes independentes; validação nas jornadas | E2E-01/04/07/08/12 |
| IMP-12 | [Operação, desempenho e métricas](specs/12-OPERACAO-DESEMPENHO-E-METRICAS.md) | IMP-01/03/07/09; harness IMP-10 | E2E-10/11 + benchmark/restore |

IDs AC-XX.N são estáveis e pertencem à spec correspondente. Cada entrega deve acrescentar ao relatório a matriz AC → arquivo/caso de teste → comando/resultado → limite. Matriz acima indica jornada-alvo, não declara teste implementado.

## 4. Decisões abertas e encaminhamento

| ID | Escolha necessária | Recomendação concreta | O que depende da resposta |
| --- | --- | --- | --- |
| D-01 | Fuso único ou IANA por salão; tratamento do legado | IANA por salão, sugestão São Paulo confirmada pelo usuário; legado exige confirmação/levantamento, sem atribuição silenciosa | Schema/fonte definitiva de tempo e automações; regressões independem |
| D-02 | Conferência simples ou expandida; saldo inicial e ajuste pós-corte | Conferência por forma, esperado/informado/diferença, snapshot imutável; movimentos tardios identificados; revisão só por política explícita | Novos campos/UX de conferência; correção de corte e leitura do legado independem |
| D-03 | Canal/provedor de recuperação de senha e política de revogar sessões | Port de email com fake local, tokens hash/uso único e revogação; selecionar serviço real depois | Recuperação produtiva/envio real; cadastro/login/revogação de profissional independem |
| D-04 | Antecedência/limites de reserva e cancelamento público | Definir a partir da operação do salão; manter regra vigente enquanto não decidido | Apenas eventual mudança de política pública; autogestão e segurança independem |

**Respostas de Thyago em 2026-10-29:** D-01 = fuso por salão, padrão São Paulo (`BR-AGE-013`); D-02 = conferência por forma, esperado/informado/diferença com motivo, registro imutável e movimento tardio no dia seguinte (`BR-FIN-011`); D-04 = reserva até 2 h antes e cancelamento/remarcação pelo link até 24 h antes, configuráveis (`BR-AGE-014`). D-03 continua aberta. Ver [Business-Rules seção 1.5](../../product/Business-Rules.md).

D-01/D-02 foram perguntadas ao Thyago na conversa, ainda sem resposta registrada no momento da elaboração. Não interpretar silêncio como aceite. Os demais itens não impedem implementar correções sem relação com a escolha. BR-FIN-009 já aprova a distinção caixa diário/visão gerencial: D-02 não reabre essa regra, detalha a conferência e tratamento do legado.
Escolha documentada deve registrar texto/resposta e data; atualizar specs afetadas. Não transformar recomendação em ADR aprovada. Não registrar decisões no Brain nesta tarefa.

## 5. Invariantes comuns

- Monolito modular DEC-024/025 e catraca arquitetural preservados; regra de domínio no backend, UI usa DTO/port/fachada.
- DA-01.A: negócio/recibo/evento na mesma transação; gateway depois do commit. Provedor externo não participa da atomicidade local.
- E-13: JSON monetário em centavos BRL; preservar conversões existentes de colunas e HTTP. E-14: recibo em todo sucesso, inclusive no-op, replay autorizado não desfaz estado posterior.
- Tenant e ator verificados em consulta, mutação e replay. Nenhuma chave de operação substitui autenticação/grant. Nenhum gestor global implícito.
- Migrations somente aditivas com revisão de dados/compatibilidade e destino validado; não executar nesta etapa. Não backfillar informação financeira/fuso que não existe por suposição.
- Preservar alterações das worktrees existentes e snapshot da origem. Não incluir .env, senha de demo, cookie, JWT, grant ou dados reais no Git.
- Cobertura deve incluir `src/modules/**`/`src/shared/**` para arquivos alterados, hoje fora do include principal de coverage. Cobertura percentual sozinha não é aceite; não impor meta inventada de 100%.
- A mesma operação confirmada não vira falha porque a tela não recarregou; falha de leitura não vira zero; link/provedor aceito não significa entrega ao cliente.

## 6. Ordem de implementação proposta

1. Preparar harness IMP-10 e componentes essenciais IMP-11; escrever regressões dos riscos altos, sem exigir completar toda suíte antes da primeira correção.
2. IMP-01/02/03: tempo, comandos e autorização. Resolver D-01 antes de mudar schema temporal.
3. IMP-08/04/05: leituras confiáveis, prontidão e reserva pública utilizável.
4. IMP-06/07: fechamento e operações financeiras, conforme D-02; provar reconciliação no PostgreSQL.
5. IMP-09/12: comunicação revalidada, operação do worker e desempenho medido.
6. Concluir toda matriz IMP-10, validar IMP-11 nas jornadas, atualizar documentos e apresentar evidência antes de propor integração/publicação.

São etapas de entrega, não autorização de execução automática nem pedido para despachar subagentes. Componentes/harness são fundações; E2E final verifica as funcionalidades já entregues, evitando dependência circular.

## 7. Critério comum de pronto

1. Regressão demonstra falha do código base quando aplicável; hipóteses primeiro reproduzidas ou explicitamente descartadas por evidência.
2. AC do pacote satisfeitos com testes da camada apropriada; SQL para dinheiro/recibos/constraints e concorrência; navegador para jornada/feedback.
3. Arquitetura, suíte, TypeScript, lint, build, worker-check quando afetado e E2E aplicáveis passam no SHA identificado. Ambiente e versões declarados; testes PostgreSQL exigidos não podem ser SKIP.
4. Mudança de schema tem script/plano revisado, compatibilidade e reversão não destrutiva; serviço externo só com autorização de ambiente/destino.
5. API.md, Testing, STATE/HANDOFF e specs de módulo atualizados ao comportamento entregue; números históricos identificados como históricos.
6. Relatório com achado→mudança→teste→resultado→risco residual; screenshots/trace sanitizados e métricas sem PII. Não prometer resultado comercial a partir de teste sintético.

### Validação documental desta elaboração

Código não mudou. Arquitetura 13 PASS, Node/jsdom 301 PASS com JWT de teste explícito e TypeScript PASS foram rechecados sobre a base de código comum; a worktree documental não tem dependências instaladas. Integração PostgreSQL/E2E não executadas nesta elaboração, pois exigem escrita/provisionamento; os 362/61 PASS de #012 são históricos. Links relativos, IDs e diff-check verificados após redação. Não existe aceite dos novos AC ainda.

## 8. Referências e aplicação

Referências consultadas na auditoria de 2026-10-20; orientam critérios, não substituem regras aprovadas do salão.

- [Nielsen Norman Group — heurísticas](https://www.nngroup.com/articles/ten-usability-heuristics/): estado visível, prevenção/recuperação de erro e linguagem do usuário (IMP-03/04/08/11).
- [OWASP — autorização](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) e [autenticação](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html): permissões por solicitação, menor privilégio e proteção contra abuso (IMP-03/05/10).
- [AWS — Outbox transacional](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html): escrita atômica local, consumidor idempotente e duplicação possível na integração (IMP-02/09/12).
- [Playwright — boas práticas](https://playwright.dev/docs/best-practices): comportamento observável e isolamento de testes (IMP-10).
- [W3C — identificação de erros](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html) e [tamanho mínimo de alvo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html): critérios verificáveis de acesso (IMP-11).
- [Google Research — HEART](https://research.google/pubs/measuring-the-user-experience-on-a-large-scale-user-centered-metrics-for-web-applications/): objetivos, sinais e métricas de uso (IMP-12).

## 9. Prompt de retomada

> Leia AGENTS.md, STATE.md, HANDOFF.md e PLANO-IMPLEMENTACAO-POS-AUDITORIA.md. Confirme worktree/branch/SHA/status e preserve os arquivos concorrentes. O plano contém propostas pós-ab3fd16, não novas autorizações de deploy/banco remoto. Escolha apenas um pacote com dependências satisfeitas, leia seus contratos/módulos e os AC correspondentes. Registre decisões abertas antes de alterar schema/regra dependente; avance nas partes independentes. Quando a implementação for autorizada, escreva regressão, implemente no escopo da spec, prove SQL/E2E apropriados com destino descartável verificado, rode gates e atualize rastreabilidade/estado/handoff. Nunca marcar spec/E2E concluído só por estar documentado; não fabricar PASS ou esconder SKIP/falha inicial. Não fazer commit/push/merge/deploy, tocar Supabase remoto ou enviar comunicação real sem instrução explícita aplicável.
