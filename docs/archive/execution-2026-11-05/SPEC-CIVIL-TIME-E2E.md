---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Horários civis, visualização local e E2E

- Data: 2026-10-20.
- Estado: proposta de implementação; correção e suíte E2E ainda não implementadas.
- Base auditada: `ab3fd169f994e9b8fdcf36e4998b9279dbd7792f`.
- Branch desta revisão: `codex/fechou-time-e2e-spec-20261020`.
- Objetivo: corrigir a elegibilidade temporal da comunicação, preservar os contratos REM-001E e comprovar jornadas completas antes de integrar as waves.

> **Integração pós-auditoria:** esta spec permanece canônica para T-01..10 e E2E-01..12; execução e dependências gerais estão no [plano IMP-01..12](PLANO-IMPLEMENTACAO-POS-AUDITORIA.md), especialmente IMP-01 (tempo) e IMP-10 (harness). Propostas de fuso continuam pendentes; nenhum critério foi implementado nesta elaboração documental.

## 1. Evidência e lacunas

| Descoberta | Evidência na base | Risco | Alternativas e recomendação |
| --- | --- | --- | --- |
| Agenda persiste horário civil em componentes UTC | `src/shared/civil-time/agenda-time.ts`, `parseLocalDateTime` | Interpretar esse valor como instante muda o significado do horário | Preservar armazenamento e explicitar a conversão na fronteira; migrar toda agenda para instantes seria outro projeto |
| Comunicação compara agenda civil com relógio real | `src/modules/comunicacao/domain/MessagePolicy.ts`, `hookValidity`; `infrastructure/PrismaComunicacaoRepository.ts`, elegibilidade, claim e lembretes | Confirmações/cancelamentos válidos bloqueados; janela de lembretes e veto promocional incorretos | Recomenda-se contexto temporal por salão e comparações entre valores com a mesma semântica; proibir compensação fixa de três horas |
| Pós-atendimento compara datas UTC dos eventos | `MessagePolicy.ts`, ramo `atendimento.concluido` | Na virada do dia local, mensagem válida pode ser descartada ou histórica aceita | Comparar ambos os instantes pelo dia civil no fuso do salão |
| `Salon` não tem fuso explícito | `prisma/schema.prisma`, modelo `Salon` | Resultado depende de suposição geográfica | Recomenda-se fuso IANA persistido por salão; o default e o tratamento do legado precisam de decisão explícita |
| Entrega anterior fez apenas smoke de UI | `HANDOFF.md`, #012; `STATE.md`, cursor pós-wave | Renderização não comprova login, persistência, financeiro ou gestão pública | Criar suíte E2E de navegador com PostgreSQL real e fixtures próprias |
| Não há suíte E2E versionada encontrada | `package.json`: sem script E2E/dependência Playwright; inventário sem configuração/specs de navegador | Regressões entre UI, API, sessão e banco passam pelos testes atuais | Recomenda-se Playwright Test para execução repetível; `agent-browser` serve para exploração e evidência complementar |

Reprodução determinística do defeito: `now = 2026-10-20T12:00:00Z`, equivalente a 09:00 em `America/Sao_Paulo`; agendamento de 10:00 persistido como `2026-10-20T10:00:00Z`. O ramo de confirmação atual devolve `AGENDAMENTO_HISTORICO_OU_INATIVO`, embora falte uma hora. O predicado atual de lembretes também exclui esse agendamento.

Os 362 testes/61 de integração registrados pela entrega são evidência de outras camadas. Não equivalem a E2E de navegador. Resultados desta revisão devem ser registrados separadamente, inclusive falhas.

## 2. Contrato temporal proposto

1. Manter as datas/horas civis existentes e o contrato HTTP da agenda. Nenhum backfill que desloque horários nesta correção.
2. Distinguir tipos/nomes de horário civil, data civil e instante real. Um `Date` contendo componentes civis não pode ser comparado diretamente com `clock.now()`.
3. Usar clock injetável que fornece instantes. Derivar dele o contexto civil do salão com fuso IANA explícito, independente de `TZ` do servidor/navegador.
4. Proposta para fonte do fuso: `Salon.timeZone`, default inicial sugerido `America/Sao_Paulo`, validado como identificador IANA. A inclusão exige migration aditiva, testes e confirmação do default antes de executar qualquer migration. Não atribuir esse default a salões de outras regiões silenciosamente.
5. Converter um horário da agenda para instante somente com o fuso do salão. Para intervalos de duração real, como as próximas 24 horas, comparar instantes; a consulta sobre colunas civis precisa representar a mesma janela. A implementação deve provar que não perde/duplica candidatos em transições de offset.
6. Horários locais inexistentes/ambíguos por mudança de offset devem ser rejeitados na criação/alteração com erro de domínio claro; dados legados ambíguos devem bloquear a mensagem com motivo auditável, sem adivinhar o instante.
7. “Mesmo dia” de pós-atendimento significa dia civil do salão. Calcular esse dia para `occurredAt` e para o instante atual, com o mesmo fuso.
8. Revisar também elegibilidade promocional, retenção e cooldown. Preservar as regras aprovadas de contagem em dias civis e explicitar a conversão entre datas civis e instantes; não mudar duração de cooldown por efeito colateral.
9. `occurredAt`, `createdAt`, lease, timeout, backoff, `nextAttemptAt` e vencimentos de tokens continuam instantes reais. Proibido alterar globalmente `new Date()` ou deslocar o clock da Outbox.
10. Formatação das mensagens preserva a hora civil marcada pelo cliente. Revalidação imediatamente antes do envio continua obrigatória.

Decisão pendente antes da implementação do item 4: confirmar política de fusos por salão e default do legado. Esta spec propõe a solução; não registra uma nova decisão de produto como aprovada.

## 3. Critérios de aceite da correção

| ID | Prova obrigatória |
| --- | --- |
| T-01 | Reprodução acima passa: confirmação de 10:00 é válida às 09:00 locais e inválida no início/apos o horário, conforme a regra atual de limite |
| T-02 | Lembretes cobrem `(agora, agora + 24h]`; testar início exato, 1 ms após, fim exato e 1 ms após o fim |
| T-03 | Cancelamento futuro é elegível; cancelamento passado e evento superado são bloqueados; reagendamento invalida o snapshot anterior |
| T-04 | Pós-atendimento usa o dia local, incluindo 23:30 local com data UTC seguinte, virada de dia/mês/ano e atraso no consumo |
| T-05 | Agendamento futuro bloqueia promoção/reativação; opt-out, inatividade, cooldown e vínculo de tenant continuam aplicados |
| T-06 | Resultados iguais com processo em `TZ=UTC` e `TZ=America/Sao_Paulo`; incluir salão em `America/Manaus` e transição histórica de offset IANA |
| T-07 | Dois salões com fusos diferentes recebem avaliações corretas no mesmo instante; erro de fuso inválido é explícito |
| T-08 | Lease, recuperação após crash, retries e vencimento de tokens mantêm duração real; duas instâncias não duplicam efeitos locais |
| T-09 | Valores civis existentes não mudam; nenhuma alteração acidental no JSON monetário, valores em centavos, recibos, replay ou quantidade de eventos (E-13/E-14) |
| T-10 | Testes PostgreSQL comprovam consultas de lembretes, revalidação no claim e isolamento de tenant com relógio controlado; nenhum SKIP como prova |

## 4. Ambiente seguro para visualização e testes

- Preview da base: standalone local em `http://127.0.0.1:3100`, ligado exclusivamente ao PostgreSQL descartável de waves na porta 55434. Verificar identidade com `node scripts/local-postgres.mjs verify` antes de qualquer escrita.
- Preview usa os segredos locais ignorados, nunca `.env` remoto. `APP_URL` deve apontar para a mesma origem usada pelo navegador; cookies de `localhost` e `127.0.0.1` não são intercambiáveis.
- Gateway externo desligado (`FECHOU_WEBHOOK_DELIVERY_ENABLED=false`); worker recorrente não iniciado; não abrir `wa.me` nem configurar webhook real.
- Para a suíte automatizada definitiva, criar projeto/container/banco E2E próprio, porta livre previamente verificada, sem disputar o banco de outra sessão. Incorporar a mesma proteção por URL, labels, binding e identidade SQL do runner atual.
- Fixtures: dois salões, gestores, profissionais, clientes/telefones fictícios, catálogo e réguas determinísticas. Slugs/emails únicos por execução; sem dados reais. Guardar senhas, cookies e grants fora do Git/relatório público.
- Provisionamento de fixtures pode usar helper/API de teste restrito ao ambiente local; teste de autenticação deve entrar pela UI, sem JWT fabricado. Provar persistência por consulta escopada no banco e recarregamento da página.
- Não resetar/destruir volumes existentes. Limpeza remove somente IDs da execução ou depende de autorização para descartar o banco exclusivo.

## 5. Matriz E2E de navegador a implementar

| ID | Jornada | Aceite observável |
| --- | --- | --- |
| E2E-01 | Cadastro, login, logout, credencial inválida | Salão/usuário persistidos, senha hash, sessão real, navegação e bloqueio após logout |
| E2E-02 | Catálogo, profissionais e convite | Criar/configurar serviço e profissional; aceitar convite; papel profissional limitado às próprias entidades |
| E2E-03 | Cliente e agenda interna | Criar cliente, marcar horário, recarregar, editar e cancelar; dados e horário iguais na UI e no banco |
| E2E-04 | Agendamento público | Sessão de navegador separada; abrir slug público, selecionar serviço/profissional/horário e confirmar uma única reserva |
| E2E-05 | Gestão pública e autorização | Usar link/grant obtido pelo fluxo real; reagendar/cancelar; negar grant inválido, expirado, revogado, outro agendamento e outro tenant |
| E2E-06 | Concorrência e repetição | Duas sessões tentam o mesmo horário; só uma reserva válida; replay com mesma chave retorna recibo original sem evento extra; replay B→B/B→C não desfaz C |
| E2E-07 | Atendimento e financeiro | Iniciar/finalizar, adicional, gorjeta, comissão e resumo diário; valores exatos em centavos no banco e formatados corretamente na UI; repetir fechamento sem duplicar ledger |
| E2E-08 | Caixa, pagamento e estorno | Gestor fecha dia/paga saldo/estorna conforme regras; profissional sem permissão é bloqueado; snapshots permanecem coerentes após recarga |
| E2E-09 | CRM e comunicação | Filtrar retenção, alterar opt-out, preparar campanha; filas elegíveis e bloqueadas corretas; inspeção local da mensagem sem envio externo |
| E2E-10 | Outbox e entrega controlada | Consumidor iniciado explicitamente só no teste, provedor HTTP exclusivamente local com allowlist; falha/retry/lease/crash e revalidação não geram duplicata local; documentar que provedor real precisa honrar idempotência |
| E2E-11 | Isolamento completo | Navegadores autenticados em A/B; tentar URLs e IDs cruzados para agenda, financeiro, CRM e catálogo; nenhum dado/recibo/evento de outro tenant exposto |
| E2E-12 | Horário e responsividade | Jornadas de horário T-01/T-04 em navegador UTC e São Paulo; validar hora exibida em desktop e mobile, sem depender do fuso do cliente |

E2E-10 tem configuração de teste separada do preview: entrega só pode ser habilitada para servidor local controlado, jamais herdando configuração remota. Não acionar endpoint manual de processamento contra fixture/destino não verificado.

## 6. Pacotes e sequência

1. **Contrato:** decidir fonte/default do fuso; consolidar T-01..10 e criar regressões que falham na base, antes da correção.
2. **Correção temporal:** helper puro/port de contexto temporal, resolução no adaptador, consultas e políticas coerentes; migration aditiva somente se aprovada e apenas em destino validado. Preservar DA-01.A: gateway depois do commit.
3. **Harness E2E:** Playwright Test como dependência de desenvolvimento, configuração em `playwright.config.ts`, testes em `tests/e2e/`, scripts `test:e2e` e `test:e2e:ui`; runner valida banco antes de provisionar. Versão deve ser compatível com o projeto e travada no lockfile escolhido pelo repositório.
4. **Jornadas:** implementar E2E-01..12, com contexts separados, espera por estado/response, sem sleeps fixos e sem mockar API/Prisma nas jornadas principais.
5. **Evidência:** relatório HTML, screenshots/trace de falhas, commit testado, versão do banco e comandos. Redigir cookies/tokens/senhas; artefatos privados ficam ignorados, resumo sanitizado versionado.
6. **Aceite:** arquitetura, suíte completa com integração sem SKIP, TypeScript, lint, build, worker-check e E2E passam; atualizar `STATE.md`, `HANDOFF.md` e `Testing.md` com limites e evidências. Falha conhecida não vira PASS por timeout ampliado ou teste ignorado.

Não marcar as waves como validadas em E2E antes das jornadas. A implementação concluída e os gates anteriores continuam fatos históricos; o bloqueio temporal e a falta de E2E são pendências novas de revisão antes do merge. Merge/push/deploy/Supabase remoto/envio real não fazem parte desta spec.

## 7. Prompt para implementação

> Trabalhe em branch/worktree própria a partir da entrega `ab3fd16`, preservando os 17 arquivos do snapshot de origem e qualquer trabalho concorrente. Leia AGENTS.md, STATE.md, HANDOFF.md, REM-001E.md e esta spec. Confirme Git e o destino PostgreSQL antes de escrever. Primeiro resolva a decisão de fuso pendente e implemente regressões T-01..10; depois corrija comunicação sem deslocar dados civis, timestamps técnicos ou JSON monetário. Mantenha DA-01.A, E-13/E-14 e autorização de replay público. Prepare banco E2E exclusivo com guardas de identidade e implemente E2E-01..12 pela UI real com PostgreSQL, dois tenants e provedor estritamente local. Não use JWT sintético como prova de login, nem mocks/SKIP como prova de atomicidade. Execute os gates, registre PASS/FAIL e limites, e atualize estado/handoff com evidências reproduzíveis. Não faça merge/push/deploy, não toque Supabase remoto e não envie mensagens reais.

## 8. Execução exploratória desta revisão

- Base executada: `ab3fd16`; preview standalone local em 3100, PostgreSQL 16.15 na porta 55434 verificado pelo runner. Não houve migration.
- Arquitetura: 13 PASS; TypeScript: PASS. Primeira suíte completa: 361 PASS / 1 FAIL por timeout de 5000 ms em `tests/auth.test.ts`, senha incorreta. Repetição isolada: 24 PASS; repetição completa, sem alterar teste ou timeout: 362 PASS / 0 SKIP, 42 arquivos (incluindo integração PostgreSQL). Não omitir a falha intermitente ao avaliar estabilidade do CI.
- Navegador, sessão separada: cadastro pela UI retornou HTTP 200; login pela UI abriu a área autenticada e o onboarding. Consulta SQL somente de leitura confirmou usuário sem `profissionalId` (papel gestor) vinculado ao salão demonstrativo. Dashboard exibiu os estados vazios e totais zerados após pular onboarding.
- Isso comprova cadastro/login gestor com persistência local, uma parte de E2E-01. Logout, credencial inválida, jornadas de negócio, isolamento entre duas sessões e E2E-02..12 não foram executados nesta revisão. Não existe ainda suíte E2E versionada nem relatório Playwright.
- Conta de demonstração criada a pedido do Thyago somente no banco local. Credenciais foram entregues diretamente na conversa; não são registradas nesta spec. Não representa acesso ao Supabase ou ao ambiente publicado.
