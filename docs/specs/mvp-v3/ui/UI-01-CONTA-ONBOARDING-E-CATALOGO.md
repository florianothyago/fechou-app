---
id: UI-01
status: specified
date: 2026-10-27
baseline: ee09ad4
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-01 — CONTA-ONBOARDING-E-CATALOGO

Resultado: a gestora cria conta, configura um catálogo utilizável e consegue voltar após recarga sem inventar uma régua ou repetir registros. Detalha IMP-03 AC-03.1/03.3, IMP-04 AC-04.1..4 e IMP-11; E2E-01/02/03/07/11/12. A parte de segurança de revogação/limiter continua com backend.

## Baseline e leitura mínima

Ler IMP-03/04/11, `src/app/login/page.tsx`, `src/app/aceitar-convite/page.tsx`, `src/app/onboarding/page.tsx`, `src/app/cadastros/page.tsx`, `src/app/configuracoes/page.tsx`, `src/components/onboarding-wizard.tsx`, `src/components/config-drawer.tsx`, `src/components/servico-form.tsx`, ports de identidade/catálogo e contrato `/api/onboarding/status`.

Verificado no source: cadastro recebe sessão, mas pede login e volta de aba por timer. Há dois onboardings: página e wizard com estado em memória. `onboarding/page.tsx` tenta criar automaticamente régua 20/20/60 para o primeiro serviço, inclusive ao retomar. Cadastros e drawer duplicam formulários; existem alert/confirm e mensagens temporárias. A prontidão no backend usa contagens independentes. Não tratar essas observações por código como prova de teste moderado ou de defeito visual já reproduzido.

## Ownership e contratos

Dono de `src/features/identity/**`, `src/features/onboarding/**`, `src/features/catalog/**`, pages de login/aceite/onboarding/cadastros/configurações e testes desses caminhos. Não editar `src/components/config-drawer.tsx`, `src/components/onboarding-wizard.tsx`, `src/app/page.tsx` ou `useSession`: entregar os novos componentes para UI-I substituir esses wrappers depois. O formulário compartilhado de serviço deve ter uma única implementação; UI-I migra `src/components/servico-form.tsx` para reexport/adaptação após inventariar consumidores.

- `LoginView/RegisterView` recebem valores seguros, erros por campo, estado de envio e callbacks; controller faz transporte e navegação interna permitida.
- `CatalogEntityForm<T>` por entidade recebe `initialValue`, opções, `mode`, `onSubmit`, `onCancel`, estado e erros do servidor. Validação de input orienta usuário; não recodifica comissão/ownership.
- `OnboardingReadiness` vem do endpoint autoritativo e descreve configuração persistida, pendências acionáveis e referências das entidades já salvas. Contrato detalhado deve ser fechado pelo dono de identidade antes de UI-01.C; não inferir prontidão só por arrays locais. Não fabricar campo `completo=true` quando apresentação foi dispensada.
- `ConfigurationDrawer` mantém `open/onOpenChange/tema` para o wrapper existente e recebe callback de logout do integrador. Segredo webhook é write-only; nunca renderizado em input a partir do GET.

## Microtarefas, dependências e aceite

1. **UI-01.A — conta:** separar formulários/controller; navegar ao onboarding autenticado após cadastro e manter confirmação persistente. Depende UI-00.B. AC-U01.1: cadastro sem segundo login, duplicidade/429/rede claros, campos seguros preservados e senha fora de storage; continuar os quatro E2E já existentes.
2. **UI-01.B — formulários catálogo:** extrair por entidade, adaptar cadastros e produzir ConfigurationDrawer sem mexer no wrapper. Pode ocorrer junto de UI-02/03. AC-U01.2: criar/editar profissional, serviço, adicional e régua mantêm contratos/status; erro de vínculo/inativação do servidor fica visível, nenhuma mutação cruzada ou histórico apagado.
3. **UI-01.C — prontidão recuperável:** usar API de prontidão revisada, indicar salvo/parcial/pendente após recarga, remover criação automática de régua na retomada. Dependência backend de prontidão coerente e UI-01.A/B. AC-U01.3: profissional salvo antes de recarga não duplica; serviço comissionado sem régua e régua de serviço inativo não dão pronto; sublocada segue `geraFinanceiro` sem exigir regra indevida.
4. **UI-01.D — configuração temporal:** só depois de D-01 e contrato temporal backend, acrescentar confirmação de fuso e tratamento explícito do legado. A extração visual pode começar antes. AC-U01.4: fuso pendente aparece como pendência e não é preenchido por offset fixo ou navegador.
5. **UI-I — wiring:** integrador único substitui drawer/wizard antigos por adapters dos componentes novos e liga o root; executor entrega imports e props necessários, sem patch concorrente no root.

## Limites

D-03 bloqueia apenas recuperação produtiva de senha/canal escolhido; não bloqueia cadastro/login/convite existentes. Não mostrar “email enviado” sem provedor configurado. Não mudar política de senha, fuso, preço, mix de comissão ou vínculo serviço-profissional sem contrato aprovado. Régua 20/20/60 existente é apenas valor atual do fluxo, não uma regra comercial que a UI deve impor. O backend deve manter rejeição de valores/tenant mesmo se frontend for contornado.

## Gates, reversão e prompt de execução

Aplicar os contratos de [UI-00](UI-00-FUNDACAO-E-CONTRATOS.md). Rodar arquitetura, Vitest e TypeScript; usar backend/Prisma reais no E2E e consultar SQL escopado ao runId quando houver dinheiro, replay ou concorrência. Fakes só validam estado/componente. Em cada superfície alterada, verificar teclado, foco/Escape, 360px e desktop, zoom 200% e reflow 320 CSS px; registrar screenshot sanitizado e resultado por AC, sem concluir conformidade total por axe. Não mudar a identidade visual nem tokens globais nesta tarefa.

Reversão: voltar o consumidor da jornada preservando contratos compatíveis, dados persistidos, recibos e acessos protegidos. Não apagar histórico/catálogo/Outbox nem reduzir assertions para obter verde. Escalar ao integrador se faltar DTO, regra aprovada, endpoint ou autorização; não aumentar o write scope para resolver isso silenciosamente.

> **Prompt para executor menor:** leia AGENTS, esta spec, UI-00 e apenas a read list da fatia atribuída. Confirme branch/status; há trabalho concorrente. Implemente uma única microtarefa, somente nos paths autorizados, com tipos explícitos e teste do comportamento descrito. Não importe infraestrutura/Prisma ou fachada servidor no cliente; não edite arquivos UI-I, src/modules, schema ou rotas HTTP. Preserve o backend como autoridade, resultado incerto e dados sensíveis. Entregue arquivos, interfaces exportadas, ACs demonstrados, comandos/resultados e wiring ainda necessário. Não faça commit/merge/push, deploy, envio real ou alteração de banco remoto.

## v3 — telas do lab (2026-10-29)

Marco **M6**; executor Claude Sonnet 5.5 (esforço alto). Regras comuns em [UI-00.D](UI-00D-DESIGN-SYSTEM-V3.md) § Regras comuns — inclusive a fidelidade ao lab, que substitui qualquer "não mudar identidade visual/tokens" acima. Os contratos v2 desta spec continuam valendo onde a v3 não os altera.

- **Telas de referência:** `onb-01` … `onb-08`, `desk-33-cadastros-servicos` … `desk-38-editar-profissional` ([INVENTORY-V3](../../../prototypes/ui-exploration-20261028/INVENTORY-V3.md)).
- **Depende de:** BE-01 (convites, configurações), BE-03 (fotos e habilitações) e UI-00.D.

1. **M6.UI-CADASTROS:** Cadastros no computador — serviços com fotos (até 3, recorte 4:5, declaração de autorização) e prévia da vitrine, réguas A/B/C, equipe com convite e habilitações. AC: 4ª foto recusada pelo servidor com mensagem; serviço sem foto aparece na vitrine (selo "sem foto", sem chave "Mostrar na vitrine"; Thyago, 2026-10-30); soma A+B+C validada.
2. **M6.UI-ONBOARDING:** primeiro acesso da gestora em 5 passos (salão, horário, serviços com régua, equipe com convite, link e QR) e da profissional/recepcionista (convite, criar senha, convite expirado). AC: retomar no passo certo sem duplicar; convite expirado com ação para pedir outro.

