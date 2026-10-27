# Evidência de retomada — 2026-10-27

## Estado preservado

- Base publicada: `main`/`origin/main` em `ee09ad4`; Actions [40441869660](https://github.com/florianothyago/fechou-app/actions/runs/40441869660) confirmado success na retomada. Essa evidência é da base, não da nova branch.
- Branch atual: `codex/mvp-specs-20261027`. Specs e novo helper ainda locais, sem commit/push desta rodada no momento da retomada.
- Plano escrito: 23 specs (6 ARC, 4 CORE, 9 UI contando a microfatia UI-00.A, 4 OPS), contratos API/DTO, decisões, rastreabilidade, contrato de despacho e fila de 61 tarefas/pacotes. A fila não significa 61 funcionalidades novas nem 61 agentes: pacotes são despachados por microfatia.
- Implementação nova: somente **UI-00.A**, helper puro `src/features/shared/commands/command-intent.ts` e testes. O executor menor entregou 16 testes focais passando após revisão de casos de protótipo, payload JSON inválido, storage, recuperação, stale keys e limpeza por escopo.
- Ainda não implementados nesta rodada: UI-00.B/C, CID-A, FIN-A, demais CORE/ARC/UI/OPS; os novos endpoints de API-CONTRACTS são contratos propostos, não rotas existentes.

## Limites

UI-00.A ainda não é consumido por repasse, fechamento ou logout. Seus testes não provam AC-02 integral, dinheiro persistido, concorrência SQL, recuperação por UI ou produção. A base publicada já possui recibos/Outbox/Serializable, seis módulos, contratos tipados e quatro E2E iniciais; isso não será reconstruído por estes pacotes.

As revisões finais dos especialistas sobre o master foram interrompidas por limite de uso, depois de entregarem suas specs. O coordenador retomou a revisão estrutural, correções de referências e validação; não declarar revisão independente final concluída. Decisões de fuso/legado, caixa expandido, recuperação produtiva, identificação do salão e termos comerciais permanecem abertas.

## Registro por execução

A retomada executa novamente testes focais, arquitetura, TypeScript, validação do plano e gate completo quando o destino PostgreSQL for conferido. Resultados devem ser atualizados abaixo com seus limites, sem reutilizar PASS da base para aprovar a branch.

## Resultado da retomada

- Testes focais reexecutados: UI-00.A **16 PASS**, arquitetura **17 PASS**; TypeScript **PASS**.
- Suíte completa reexecutada: **46 arquivos / 391 PASS / 0 SKIP**, incluindo **61 PostgreSQL** após confirmação do destino E2E 55435.
- Validador de plano implementado e executado: 61 tarefas, 1 concluída localmente, DAG/referências/lote inicial válidos.
- UI-00.A permanece sem wiring em telas; nenhuma outra spec da nova rodada recebeu implementação de runtime.
- Specs/helper/validador continuam locais na branch; sem novo commit/push. Ver [STATUS](STATUS.md) para resumo por spec.
