---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Limpeza e retomada — 2026-11-05

## Base verificada

- Repositório executável: `Fechou/app`. `Fechou/docs` é o atalho para os documentos deste checkout.
- Base da limpeza: `b2d3071`, `codex/v3-stream`. Trabalho desta sessão: `codex/repository-cleanup-20261105`.
- `main` local está em `3d9d29f`, dois commits atrás da stream. Após `git fetch origin`, `origin/main` continua em `0a972fc`, 488 commits atrás da base da stream. Não houve push nem integração nesta sessão.
- Inventário: [17 worktrees e suas alterações](WORKTREE-INVENTORY-2026-11-05.json), incluindo `app` e uma worktree externa do Orca. Das 15 antigas dentro de `Fechou/worktrees`, sete têm ancestralidade integrada e oito têm todos os patches equivalentes já integrados (`git cherry`, marcador `-`). Não confundir hashes diferentes com funcionalidade faltante.
- Alterações preexistentes: `app/CLAUDE.md` não rastreado, contendo `@AGENTS.md`; `ui-gestora-desk/next-env.d.ts` gerado por build. Preservadas. Servidor principal em 3000 e servidor antigo da worktree `ui-gestora-desk` em 3001 encontrados no levantamento.

## O que já está implementado

As waves estruturais estão entregues: seis módulos, camadas de domínio/aplicação/infraestrutura, fachadas, transações e testes arquiteturais. A base v3 integrou fundação de sessão/papéis/fuso/eventos, agenda do balcão e profissional, reserva pública e administração pelo link, fechamento e ganhos, caixa/repasses/despesas/mês, cadastros, clientes, configurações e onboarding. Fonte: Git atual e HANDOFF #036–056; a presença de telas não comprova aceite do produto.

As decisões de 2026-11-03 estão em [DECISIONS](../../specs/mvp-v3/DECISIONS.md): redefinição de senha da equipe pela gestora; 360dialog no piloto; assistente fora do MVP; Mensagens/Campanhas depois do MVP. Não reabrir D-03/D-05 como se não tivessem escolha; distinguir escolha de implementação/configuração.

## Limpeza aplicada

- Arquivados, com conteúdo preservado em [archive/pre-v3](../pre-v3/README.md): SQL de bootstrap divergente, seed TypeScript antigo, componente CRM sem importadores e `result.json` de entrega antiga. Migrations Prisma e `scripts/seed-demo.cjs` são os caminhos executáveis atuais.
- Corrigida a expectativa do teste de convite para incluir `iat`, já retornado pelo código de revogação de sessões.
- Corrigidos os sete erros de lint sem desligar as regras globalmente: imports CommonJS permitidos só em `scripts/**/*.cjs`; mapa de profissionais sem hook condicional; reinicialização de estado ao trocar atendimento; segmentos do gráfico sem acumulador mutável capturado por callback.
- Removidas três diretivas de lint sem uso. Navegação completa após logout preservada e justificada localmente: descarrega caches da sessão encerrada.
- Corrigido teste PostgreSQL que calculava “hoje” em UTC, enquanto o relatório usa o dia civil do salão: falhava após 21h em São Paulo. A expectativa continua conferindo sete dias, extremo exclusivo, isolamento e somas financeiras.
- README, INDEX, STATUS, Current-State e filas de despacho agora indicam explicitamente quais trechos são históricos. A fila JSON continua estruturalmente válida, mas seus 39 concluídos não refletem todas as entregas v3; não usá-la para disparar novamente M1.
- Docker estava desligado; iniciado. Instância local de integração existente iniciada e identidade conferida em `127.0.0.1:55434/fechou_waves`, PostgreSQL 16.15. Nenhum reset de banco nem nova carga demo executados.

## Limpeza física concluída — autorização de Thyago em 2026-11-05

As 15 worktrees antigas dentro de `Fechou/worktrees/` foram desregistradas e removidas por `git worktree remove --force`, após autorização explícita de Thyago. O servidor antigo em 3001 foi encerrado após conferir processo e diretório de execução. O servidor principal em 3000 continua saudável.

Os arquivos de recuperação foram reconferidos contra o conteúdo atual antes de qualquer remoção. Arquivos locais, credenciais, alterações não commitadas e evidências foram preservados em `/Users/thyago/Documents/Projects/Fechou-recovery/2026-11-05/`; só `node_modules` e `.next` ficaram fora dos arquivos compactados. O manifesto privado registra branch, HEAD e SHA-256 de cada arquivo compactado; `removal-result.json` registra a conclusão. Todas as referências de branches mantêm exatamente os mesmos commits de antes da remoção.

Restam dois checkouts registrados: `Fechou/app` e `/Users/thyago/orca/workspaces/app/amphipod` (externo, preservado). O inventário JSON deste diagnóstico é o snapshot anterior à remoção, conservado como evidência histórica. O diretório `worktrees/assets`, que não é uma worktree Git, foi preservado.

Após a remoção: arquitetura 21/21 PASS, Vitest 1.093 PASS/81 SKIP (integração não selecionada nesta execução), TypeScript PASS. A integração 84/84 e as oito jornadas de navegador aprovadas acima pertencem à validação anterior da mesma base de código; não foram repetidas nesta remoção de pastas.

`bun.lock` é anterior à stack atual; CI usa `package-lock.json`/`npm ci`. Preservado, pois Bun ainda executa scripts de operação. Wrappers em `src/lib` e `src/domain` com consumidores, inclusive testes, também foram preservados. Componentes do kit UI sem uso não foram removidos por simples ausência de importação.

## Ordem para terminar o MVP

1. Reconciliar o estado da fila v3 com evidências por pacote; a limpeza física já foi concluída e não reautoriza execução de features antigas.
2. Retomar a auditoria do HANDOFF #056: extrair achados da tentativa anterior por script; salão novo até primeira comanda/repasse; permissões de tela/API por papel, conferindo dinheiro no JSON; valores em centavos por SQL; comparação com o lab. Mostrar as falhas a Thyago antes de corrigir, conforme a orientação registrada naquele handoff. A suíte existente não substitui essa auditoria.
3. Resolver as três perguntas de fluxo restantes: retomada de onboarding incompleto, ação “Fechar comanda” do Início e lista de equipe no passo 4. Acabamento das telas escolhidas por Thyago após a auditoria.
4. Implementar o adaptador de fotos do Storage aprovado. A escolha está feita; upload real não está comprovado.
5. Conectar WhatsApp do piloto após conta/coexistência/configuração da 360dialog, construir e validar fluxos n8n. A lista de espera reserva horário por 30 minutos sem notificação real enquanto o envio está desligado; confirmação/lembrete/códigos dependem dessa conexão. Mensagens/Campanhas e assistente não entram automaticamente no trabalho atual.
6. Ferramenta operacional para recuperar a senha da própria gestora; ambiente de teste/piloto identificado, migrations, backup/restore e rollback; validação das usuárias reais; termos e salão piloto. Evidência local não comprova prontidão produtiva nem receita.

## Validação desta sessão

- Arquitetura: 21/21 PASS.
- Suíte Vitest com `--maxWorkers=2`: 1.093 PASS, 81 SKIP de integração. Os SKIP foram cobertos pela execução separada abaixo; a contagem não deve ser somada como total único, pois as seleções se sobrepõem.
- PostgreSQL local 55434: 84/84 PASS em 11 arquivos, após a correção da expectativa civil.
- Navegador E2E local 55435: 8/8 PASS, incluindo autenticação, isolamento, fechamento recuperável e repasse recuperável.
- TypeScript `--noEmit --incremental false`: PASS. Lint: zero erros/avisos. Build standalone: PASS (também refeito pelo runner E2E).
- `check:plan`: estrutura válida de 126 pacotes, estados antigos explicitamente identificados como históricos; não comprova conclusão v3.
- `git diff --check`: PASS. Health do servidor 3000: `status: ok`, `database: ok`.
- Tentativas simultâneas tiveram timeouts de bcrypt; execução posterior com dois workers passou sem alterar timeout nem custo da senha. O teste PostgreSQL com data UTC inicialmente falhou; corrigido para o dia civil. Isso não é falha financeira comprovada do produto.

Logs locais ficam em `/tmp/fechou-cleanup-*.log`. As verificações existentes continuam sem substituir a auditoria completa pedida no HANDOFF #056 nem demonstrar produção pronta.
