---
title: ARC-03 - Transações de identidade, catálogo e clientes
status: specified
base: ee09ad4
date: 2026-10-27
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# ARC-03 — Três pacotes independentes de persistência e aplicação

## Prioridade e fronteiras

Completar a separação dos módulos menores sem criar um port universal de CRUD nem exigir idempotência que seus contratos hoje não possuem. Os pacotes **ARC-03.I**, **ARC-03.C** e **ARC-03.L** têm arquivos exclusivos e podem rodar em paralelo entre si depois de congelar o contrato `IUnitOfWork<Tx>` de ARC-00. Para implementar correções urgentes de acesso/onboarding/UX, não esperar a conclusão dos três: o owner integra a correção do seu módulo e a extração em sequência rastreável.

Todos começam na base `ee09ad4`. Status de specs históricas não é prova do runtime: o catálogo já tem 20 operações tipadas, cliente já calcula/ordena retenção na aplicação e identidade já separa sessão/convite. Não refazer esses trabalhos.

## Regras comuns dos três executores

- `IUnitOfWork<Tx>.run` abre uma única transação Serializable e constrói ports vinculados à conexão da tentativa. Callbacks não podem usar cliente global ou gateway. App não importa Prisma/Next/React/infra.
- Ports de escrita são operações específicas; não aceitar `resource`, `method`, `model`, `where`, `include`, `select` ou dicionários genéricos de campos. O adapter apenas mapeia DTOs normalizados e retorna snapshots.
- Manter DTOs/fachadas/rotas atuais. Não adicionar operationId/recibo ou migration aos comandos hoje sem recibo como efeito colateral da refatoração.
- Testes de aplicação comprovam decisão/sequência; PG comprova concorrência, uniqueness e rollback. Dados/segredos reais não entram em fixtures/logs.
- Cada subpacote só edita seu módulo, seus testes focados e sua documentação. Shared, schema, pages e STATE/HANDOFF são do coordenador. Contratos comuns congelados por ARC-00 não são alterados unilateralmente.

## ARC-03.I — Identidade e configuração

### Leitura e baseline

Ler `docs/modules/identidade.md`, `src/modules/identidade/{application,domain,infrastructure/PrismaIdentidadeRepository.ts,index.ts}`, `tests/integration/identity-catalog.test.ts` (casos identidade), `tests/{login,register,criar-acesso,convite-onboarding}.test.ts`. O arquivo de integração misto tem owner único: esta tarefa escreve testes novos em `tests/integration/identity-application.test.ts`, deixando os antigos intactos; o coordenador integra a migração de assertions se necessária.

Hoje registro e aceite de convite fazem uniqueness/criação em tx; configuração mistura normalização, validateHours/Slug, validação de retenção/webhook e updates; onboarding deriva completo de contagens independentes. Hash e assinatura já estão atrás do crypto port. Recuperação real de senha D-03 e regra de prontidão IMP-04 são comportamentos separados.

### Contrato a criar

```ts
// Reusar IdentityUser, IdentityProfessional, SalonSummary e ConfigResult dos DTOs atuais.
export interface RegistrationTx {
 emailTaken(email: string): Promise<boolean>;
 slugTaken(slug: string): Promise<boolean>;
 insertSalon(nome: string, slug: string): Promise<SalonSummary>;
 insertManager(salonId: string, input: {nome: string; email: string; senhaHash: string}): Promise<IdentityUser>;
}
export interface IdentitySalonSnapshot {
 id: string; nome: string; slug: string; horaAbertura: number; horaFechamento: number;
 cicloRetornoPadraoDias: number; cooldownPromoDias: number; reativacaoAuto: boolean;
 webhookUrl: string | null; webhookSecret: string | null;
}
export interface IdentityTx {
 activeProfessional(id: string): Promise<IdentityProfessional | null>;
 emailTaken(email: string): Promise<boolean>;
 professionalHasUser(id: string): Promise<boolean>;
 insertProfessionalUser(input: {profissionalId: string; nome: string; email: string; senhaHash: string}): Promise<IdentityUser>;
 salon(): Promise<IdentitySalonSnapshot | null>;
 slugTakenByOtherSalon(slug: string): Promise<boolean>;
 updateSalon(value: NormalizedSalonChanges): Promise<ConfigResult>;
}
export interface NormalizedSalonChanges {
 nome?: string; slug?: string; horaAbertura?: number; horaFechamento?: number;
 cicloRetornoPadraoDias?: number; cooldownPromoDias?: number; reativacaoAuto?: boolean;
 webhookUrl?: string | null; webhookSecret?: string | null;
}
```

Registro é a exceção intencional à existência prévia de salonId: `RegistrationTx` só é usado pelo cadastro público para criar um novo salão e sua gestora. A aplicação nunca aceita salonId externo para `insertManager`; usa somente o ID recém-gerado na mesma transação. Não transformar isso em privilégio global para outros casos de uso. Em `IdentityTx`, salonId/ator vêm do contexto autenticado e todos os acessos ao profissional são escopados e ativos.

A aplicação recebe UoWs separados de RegistrationTx/IdentityTx e crypto existente. Normalização é uma função pura `normalizeSalonChanges(current, input)` no domínio: replica as regras atuais de horas/slug/nome/retenção/URL e retorna apenas alterações definidas. A verificação de slug ocupado depende de port; a função não consulta DB nem resolve DNS. `IdentityQueries` mantém me/salon/userByEmail/onboarding; se extrair o cálculo de pronto, preservar o comportamento atual nesta fatia e reservar a correção semântica à IMP-04.

### Fatias e AC

1. **ARC-03.I1:** snapshots/ports/normalizador com testes de atualização parcial (horário ausente usa snapshot; fechar antes de abrir falha; zero cooldown permitido; URL HTTPS sem credenciais/fragmentos).
2. **ARC-03.I2:** aplicação orquestra registro/aceite/configuração e adapter mapeia writes. Hash fora da tx; unicidade/ativo/tenant dentro dela; assinatura de sessão somente após commit.
3. **ARC-03.I3:** remover validações/orquestração duplicadas, integrar fachada e provar PG.

- **AC-03I.1:** registro concorrente de mesmo email/slug e aceite concorrente de profissional têm um vencedor; nenhuma gestora/salão órfão e nenhum segundo vínculo.
- **AC-03I.2:** inativo/cross-tenant não ganha acesso; token de convite continua inválido como sessão; nenhuma senha/hash/token em resposta/log novo.
- **AC-03I.3:** erro após criar salão antes de usuário reverte ambos; hash/sign não acontecem repetidamente dentro de retry transacional; fachada mantém respostas existentes.
- **AC-03I.4:** decisões de configuração vivem no domínio/aplicação; infraestrutura não valida hora/slug/política de retenção/URL. Testes existentes preservados e normalização parcial caracterizada.

Fora: alteração do modelo de revogação de sessão, provedor de email, fuso e critérios novos de onboarding. IMP-03/04 podem corrigi-los, com ACs próprios e pelo mesmo owner. Rollback por composição sem apagar usuários; parar se exigir novo token/schema ou decisão D-03.

## ARC-03.C — Catálogo

### Leitura e baseline

Ler `docs/modules/catalogo.md`, `CatalogPolicy.ts`, `CatalogoUseCases.ts`, `CatalogoContracts.ts`, `PrismaCatalogoRepository.ts`, `infrastructure/actions/*`, `tests/integration/identity-catalog.test.ts` (casos catálogo), `tests/{servicos-crud,reguas-tenant,agendamento-publico-upsells}.test.ts`. Escrever novos testes PG em `tests/integration/catalog-application.test.ts` para não disputar o arquivo misto.

A aplicação já valida entradas. Os actions ainda decidem existência, réguas por tipo, bloqueio de exclusão com agendamento, criação/vínculo de adicional e forma de resposta. Não substituir métodos tipados pelo executor genérico antigo.

### Contrato a criar

DTOs são `ProfissionalDTO/ServicoDTO/AdicionalDTO/ReguaDTO` existentes; `Create*` exige os campos necessários e `Update*` explicita apenas os campos alteráveis, sem Record<string,unknown> de writes.

```ts
export interface CatalogProfessionalRow extends ProfissionalDTO { salonId: string; ativo: boolean }
export interface CatalogServiceRow extends ServicoDTO { salonId: string; ativo: boolean }
export interface CatalogExtraRow extends AdicionalDTO { salonId: string; ativo: boolean }
export interface ProfessionalWrite { nome: string; tipoVinculo: 'comissionada' | 'sublocada'; geraFinanceiro: boolean; aluguelMensal: number }
export interface ServiceWrite { nome: string; precoBase: number; duracaoMinutos: number }
export interface ExtraWrite { nome: string; preco: number; duracaoMinutos: number; modoComissao: 'herda' | 'proprio' | 'fixo'; valorFixo: number }
export interface RuleWrite { nome: string; percentualA: number; percentualB: number; percentualC: number }
export type RuleTarget = {tipo: 'servico'; id: string} | {tipo: 'adicional'; id: string};
export interface CatalogoTx {
 professional(id: string): Promise<CatalogProfessionalRow | null>;
 service(id: string): Promise<CatalogServiceRow | null>;
 extra(id: string): Promise<CatalogExtraRow | null>;
 rule(target: RuleTarget, id: string): Promise<ReguaDTO | null>;
 pendingByProfessional(id: string): Promise<number>;
 pendingByService(id: string): Promise<number>;
 insertProfessional(value: ProfessionalWrite): Promise<ProfissionalDTO>;
 updateProfessional(id: string, value: Partial<ProfessionalWrite>): Promise<ProfissionalDTO>;
 deactivateProfessional(id: string): Promise<void>;
 insertService(value: ServiceWrite): Promise<ServicoDTO>;
 updateService(id: string, value: Partial<ServiceWrite>): Promise<ServicoDTO>;
 deactivateService(id: string): Promise<void>;
 insertExtra(value: ExtraWrite): Promise<AdicionalDTO>;
 updateExtra(id: string, value: Partial<ExtraWrite>): Promise<AdicionalDTO>;
 deactivateExtra(id: string): Promise<void>;
 insertRule(target: RuleTarget, value: RuleWrite): Promise<ReguaDTO>;
 updateRule(target: RuleTarget, id: string, value: Partial<RuleWrite>): Promise<ReguaDTO>;
 deleteRule(target: RuleTarget, id: string): Promise<void>;
 hasUpsell(servicoId: string, adicionalId: string): Promise<boolean>;
 linkUpsell(servicoId: string, adicionalId: string): Promise<void>;
 unlinkUpsell(servicoId: string, adicionalId: string): Promise<void>;
}
```

Todos vinculados ao tenant/contexto; queries filtram tenant e retornam ativo para que aplicação mantenha decisões equivalentes. `RuleTarget` é uma união fechada de entidades, não nome arbitrário de modelo/delegate. Não há getter genérico nem where/include. Leituras públicas/profissionais existentes continuam em port de leitura; as 20 operações da fachada não mudam.

### Fatias e AC

1. **ARC-03.C1:** ports e stores, caracterizar create/update/delete; política pura prepara ProfessionalWrite/ServiceWrite/ExtraWrite/RuleWrite. Não recalcular histórico com novas réguas.
2. **ARC-03.C2:** aplicação orquestra réguas/upsells: verifica serviço/adicional do tenant, vínculo ativo/duplicado, cria extra e vínculo na mesma tx, monta DTO.
3. **ARC-03.C3:** aplicação orquestra CRUD e decide exclusão com pendências; retirar actions HTTP-named mortos depois de todos consumidores migrarem.

- **AC-03C.1:** vínculo cross-tenant/inativo falha sem vínculo nem extra órfão; rollback real entre insertExtra/linkUpsell preserva atomicidade.
- **AC-03C.2:** soma/limite de percentual, modo de adicional, vínculo profissional e dinheiro/duração são decididos na aplicação/domínio; adapter só persiste.
- **AC-03C.3:** profissional/serviço com agendamento pendente não são inativados; soft-delete esconde das listas e mantém histórico. Para adicional, caracterizar comportamento real: a base não tem a mesma verificação de pendência; eventual divergência com a spec de produto vai à IMP-04, não é corrigida silenciosamente nesta extração.
- **AC-03C.4:** criar/atualizar/remover régua mantém scoping dos pais, status/shape HTTP, basis points no SQL e porcentagens na resposta. Nenhum novo hard-delete financeiro.
- **AC-03C.5:** concorrência vínculo/criação não gera relação órfã ou abre passagem entre tenants; erros existentes mapeados com mesmo significado.

Fora: nova regra de disponibilidade por serviço, nova precedência de régua, fuso, redesenho e migration. Rollback preserva IDs/histórico e troca a composição por operação; parar se a extração exigir decidir semântica de atualização parcial não documentada. A correção IMP-04 deve ser explícita, testada e sequenciada no mesmo owner.

## ARC-03.L — Clientes

### Leitura, contrato e fatias

Ler `docs/modules/clientes.md`, `ClientesUseCases.ts`, `PrismaClientesRepository.ts`, DTOs atuais, PhoneNormalizer/RetentionPolicy e `tests/integration/clientes.test.ts`. Ownership exclusivo `src/modules/clientes/**` e seus testes; não modificar comunicação, que consome a política pela fachada.

A fila já é classificada/ordenada na aplicação. A extração restante trata save e projeção/estatísticas do histórico; não deslocar a política de volta ao DB nem introduzir port transacional para leituras puras.

```ts
export interface CustomerWrite { nome: string; telefone?: string; optOutComunicacao?: boolean }
export interface ClienteTx {
 activeCustomer(id: string): Promise<{id: string} | null>;
 insertCustomer(value: CustomerWrite): Promise<SaveResult>;
 updateCustomer(id: string, value: CustomerWrite): Promise<SaveResult>;
}
// IUnitOfWork<ClienteTx> vinculado ao ctx; SaveResult é o DTO atual.
export interface CustomerHistorySnapshot {
 customer: { id: string; nome: string; telefone: string };
 appointments: {
  id: string; dataHora: Date; status: string;
  profissional: { nome: string };
  servico: { nome: string; precoBase: number };
  adicionais: { adicional: { nome: string; preco: number } }[];
  pagamentos: { valorTotal: number; formaPagamento: string }[];
 }[];
}
export interface ICustomerHistoryRead {
 historyData(ctx: TenantRequestContext, id: string): Promise<CustomerHistorySnapshot | null>;
}
```

- **ARC-03.L1:** aplicação faz validação/normalização já existente e orquestra verificação/insert/update no UoW; adapter não decide criar/alterar pela presença de id.
- **ARC-03.L2:** se mover estatísticas de history, implementar `ICustomerHistoryRead.historyData` acima: cliente ativo e visitas/pagamentos do tenant, agendamentos em dataHora desc e no máximo o mesmo primeiro pagamento por reserva que a base carrega. Cálculo total/finalizados/última visita e formatação do DTO passam para aplicação. Não mudar ordenação/forma de pagamento/período ou paginação nesta fatia; não expor Prisma GetPayload. A fachada `history(ctx,id)` continua devolvendo HistoryResult atual.

**AC-03L.1:** cliente cross-tenant/inativo não pode ser alterado; normalização/opt-out/telefone preservados; entrada inválida falha antes do write. **AC-03L.2:** update sem telefone/opt-out não zera esses campos; save falho faz rollback e não cria outra ficha. **AC-03L.3:** fila/histórico do tenant A não retornam dados B; todas as estatísticas e ordenação permanecem equivalentes sobre fixtures existentes. **AC-03L.4:** comunicação ainda importa RetentionPolicy pela fachada; não há segunda implementação nem tabela nova.

Fora: merge de clientes por telefone, migração/carga de dados reais, paginação e novo cálculo de retenção. Rollback por composição preservando dados; parar ao encontrar ambiguidade de identidade de cliente ou dados legados que demandem regra de deduplicação.

## Gates e prompt comum

Cada subpacote entrega teste focado, arquitetura e TypeScript; final exige suíte completa e PG na janela reservada. Os arquivos mistos de integração não podem ser editados em paralelo: novos arquivos exclusivos primeiro, integração central depois. Sem banco remoto ou envio real.

> Execute somente ARC-03.I, C ou L e a fatia indicada. Seu ownership é o módulo e testes exclusivos listados; você não está sozinho e não deve reverter trabalho alheio. Leia o contexto mínimo daquele subpacote e ARC-00; use UoW/ports tipados, sem Prisma na aplicação ou executor genérico. Preserve respostas/regras e não faça nova decisão de produto. Documente AC→arquivo→teste→resultado e divergências reais. Não altere shared/schema/UI ou o arquivo misto de integração sem handoff do coordenador.
