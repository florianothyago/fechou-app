---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../execution/README.md).

# Refatoração, jornadas e acesso — inventário e proposta de sequência

Data: 2026-10-28. Base conferida: main `0a972fc` (PR5 integrado); fila 39/61. **Estado: levantamento técnico e proposta para discussão.** Não aprova provedor, mudança de regras, schema, orçamento nem novo desenho visual. Nenhuma autenticação foi migrada nesta análise.

## 1. Recomendação de ordem

Definir os fluxos principais e a estratégia de acesso antes de terminar os formulários afetados; concluir refatoração e integração por jornada; aplicar acabamento visual depois que a jornada estiver validada. Não adiar a validação de uso até o fim dos 61 pacotes. Não redesenhar todas as telas enquanto faltam decisões que mudam seus campos e permissões.

Por jornada: cenário real → esboço de fluxo → decisão necessária → implementação separada em responsabilidades → integração na página → prova navegador/banco → remoção do caminho antigo → acabamento visual. Correções necessárias para segurança e valores financeiros entram no próprio fluxo; questões cosméticas podem aguardar.

## 2. Estado real e resíduos encontrados

A frente ARC-00..05 está registrada como entregue nos seis módulos. As21 verificações arquiteturais passaram nesta consulta; são proteções estáticas, não comprovação de todas as regras, fluxos ou qualidade de uso. Os 584 testes/8 cenários browser são a evidência da última entrega, não foram repetidos para este levantamento documental.

Extrações iniciais de interface existem, mas a busca por importações dos componentes abaixo encontrou apenas definição/testes, sem adoção nos roots atuais:

| Jornada | Implementação separada disponível | Integração ainda pendente |
| --- | --- | --- |
| Identidade | features/identity/components/auth-views.tsx, identity-controller.ts | app/login/page.tsx mantém formulários, estado e transporte próprios |
| Reserva pública | features/booking/components/booking-views.tsx, booking-controller.ts | páginas públicas precisam adotar os componentes/controllers e concluir comandos |
| Agenda gestora | features/agenda/components/agenda-calendar-view.tsx, agenda-read-controller.ts | app/agenda/page.tsx mantém consultas, slots e comandos |
| Profissional | features/professional/components/professional-portal-view.tsx e professional-controller.ts | app/profissional/page.tsx continua montando a operação própria |
| Clientes/CRM | features/crm/components/customer-views.tsx e customers-controller.ts | app/clientes/page.tsx ainda mantém implementação própria |
| Fechamento | features/closing/closing-flow.tsx já usado nos dois roots | decompor apresentação/coordenação onde necessário e completar aceites; matriz base já provada |
| Financeiro | app/financeiro/page.tsx é wrapper e usa FinanceWorkspace | completar despesas, estorno, caixa e aceites conforme UI-06 |

Indícios concretos no checkout (não são metas arbitrárias de tamanho): login286 linhas/2fetch; agenda764/9fetch; profissional505/4fetch; clientes335/2fetch; config-drawer898/12fetch; onboarding-wizard324/3fetch. Tamanho isolado não reprova código; o problema é manter a mesma responsabilidade em implementações distintas e transportes/comandos misturados à apresentação.

### Acesso atual: o que está e não está integrado

- Autenticação própria: senha com bcrypt, token de sessão assinado via jose, cookie HttpOnly e verificação pelo middleware. `next-auth` está no package.json, mas não foram localizados imports ativos em src; instalar uma biblioteca não significa usá-la.
- Fachada atual: `src/modules/identidade/index.ts` instancia `IdentidadeUseCases(repo, crypto)` sem o terceiro argumento opcional `rateLimiter`. `IdentidadeUseCases.enforceRateLimit` retorna imediatamente quando esse argumento está ausente. Portanto o limiter implementado/testado nesse módulo **não protege o caminho atual de login/cadastro por essa composição**. Não foi identificado limiter alternativo nos handlers de auth/middleware pesquisados. É uma lacuna concreta de integração, não uma prova de exploração.
- Recuperação: funções de token e armazenamento em memória existem, mas não foi localizado fluxo completo de solicitação/consumo/troca de senha com persistência e envio real. Não declarar recuperação produtiva entregue por esses testes.
- Revogação após troca de senha continua decisão/implementação pendente D-03. A revalidação de vínculo/atividade existente não substitui uma política de revogação de sessão após reset.
- Convites/cadastro e relação usuario–salon–profissional devem ser preservados numa eventual migração. A cliente pública segue sem conta; autenticação nova não deve alterar essa fronteira por conveniência do provedor.

## 3. Fluxos prioritários para validar com usuárias

| Pessoa | Cenário a percorrer | Perguntas que mudam a implementação |
| --- | --- | --- |
| Profissional | aceitar convite, definir acesso e recuperar conta | tem acesso ao e-mail usado? quem inicia convite? como retoma sem depender da gestora? |
| Profissional | abrir o dia e encontrar próximo atendimento | qual informação precisa estar na primeira tela? precisa alternar dia rapidamente? |
| Profissional | iniciar/consultar atendimento, serviços e adicionais | quem pode alterar cada item? como desfaz erro antes de cobrar? |
| Profissional | fechar, conferir gorjeta/recebimento e recuperar queda de rede | quais valores pode editar? o que confirma? como sabe que já foi gravado? |
| Profissional | acompanhar saldo/histórico e bloquear/cancelar próprios horários | quais ações são próprias e quais precisam da gestora? |
| Gestora | preparar salão, profissionais, serviços e comissão | sequência mínima para começar a operar, sem preencher cadastro desnecessário |
| Gestora | acompanhar agenda e exceções do dia | atrasos/cancelamentos/horários bloqueados precisam de qual destaque? |
| Gestora | conferir recebimentos, comissões, despesas, estorno e repasse | consegue explicar um valor até atendimento/recibo/linha de histórico? |
| Gestora | fechar dia e acompanhar mês | decisão D-02 e distinção caixa/competência, sem inventar valores históricos |
| Gestora | acompanhar retorno e contato das clientes | operação manual/assistida/automática, opt-out e estados reais de envio |
| Cliente | reservar e gerir reserva pelo link público | disponibilidade, confirmação, alteração/cancelamento e limite D-04, sem conta nova |

Esses cenários são roteiro de validação; não são pesquisa com usuárias já executada. O Brain contextualiza os três pilares e os papéis, mas não comprova que a tela atual seja adequada.

## 4. Organização de componentes e utilidades

| Local/responsabilidade | Deve conter | Não deve concentrar |
| --- | --- | --- |
| app/**/page.tsx | composição da jornada, contexto/escopo e navegação | formulário, transporte e coordenação de todas as operações da área |
| features/<jornada>/components | apresentação por props, acessibilidade, campos e eventos de UI | cálculo de comissão, autorização do negócio ou acesso ao banco |
| features/<jornada>/controllers ou hooks | coordenação de leitura/comando/rascunho, respostas atrasadas, recuperação e erros | persistência servidor ou cópia de regra financeira |
| features/<jornada>/clients | endpoints e decodificação tipada dos dados | estado visual e regra de negócio |
| features/<jornada>/contracts | tipos e validação do contrato cliente | import de Prisma/módulo servidor |
| features/shared | transporte, sessão, feedback e intenção de comando comprovadamente comuns | utilitários específicos de uma única tela despejados em utils genérico |
| components/ui | botões, campos, diálogo e demais elementos visuais básicos | conhecimento de salão, beneficiária ou fechamento |
| modules/<domínio> | regras e casos de uso com autorização/persistência pelas fronteiras aprovadas | dependência de React ou de fornecedor de autenticação nas regras de domínio |

A localização exata controllers/hooks pode seguir o padrão já usado pela jornada; não criar renomeação global apenas para uniformizar nomes. Um container como ClosingFlow pode compor view e controller, mas deve ser explícito que não é a view pura. Estado local de abrir modal/foco/seleção é legítimo na UI; o objetivo não é eliminar todo useState.

Não eliminar src/lib, src/hooks, aliases ou wrappers apenas pelo nome. Catalogar consumidores, mover a responsabilidade para o dono correto quando necessário, integrar e só então remover duplicação/caminho morto. Helpers (funções reutilizáveis de apoio) específicos ficam na jornada; comuns precisam de uso real, contrato e responsável claro. Valores em BRL/centavos e datas/fuso não podem virar formatadores genéricos que alterem semântica.

### Aceite para considerar uma jornada refatorada

1. Página real usa a implementação extraída, não somente o teste.
2. View pode ser exercitada por props; transporte/comando ficam no dono definido.
3. Uma única implementação ativa por comportamento; legado substituído sem consumidores é retirado.
4. Carregamento, vazio, erro, sessão expirada e dados desatualizados não se confundem.
5. Nova tentativa de escrita não duplica negócio; recibo confirmado resiste a refresh falho.
6. Permissões e escopo seguem comprovados no servidor e nas mutações financeiras.
7. Fluxo real percorre navegador/banco quando altera dinheiro ou agenda; componente mockado não basta.
8. Usuária consegue terminar a tarefa e entender o resultado; teste moderado continua necessário.

## 5. Login, senha e recuperação: alternativas atuais

Consulta documental oficial em 2026-10-28. Há soluções próprias, bibliotecas integradas ao app e serviços gerenciados. Esta consulta não mede participação de mercado nem permite dizer qual é o mais usado por salões.

| Opção | O que oferece/documenta | Trabalho e contrapartidas para o Fechou |
| --- | --- | --- |
| Manter autenticação própria | fluxo atual e baixo deslocamento inicial | assumir persistência dos tokens de recuperação, consumo único/expiração, envio, sessão/revogação, limites de abuso, compatibilidade e manutenção |
| Better Auth | autenticação por e-mail/senha, recuperação, opção de revogar sessões e adaptador Prisma | biblioteca roda na aplicação; escolher envio de e-mail, migrar/mapeiar usuário/sessões/credenciais e testar convites/isolamento. Integração Prisma não prova migração sem esforço |
| Supabase Auth | serviço de identidade, senha e recuperação, sessões e integração servidor | mapear identidade externa ao usuário/salão/profissional, adaptar sessão e configurar e-mail de produção. Não confundir uso de banco Supabase com já usar Supabase Auth |
| Clerk | autenticação gerenciada, componentes/fluxos de login e recuperação customizáveis | integrar identidade/convites, avaliar personalização, termos/custo e dependência do fornecedor; nossa autorização continua necessária |

**Recomendação proposta:** priorizar uma solução madura (biblioteca ou serviço) em vez de expandir recuperação caseira por padrão. Comparar Better Auth e serviço gerenciado com uma prova local delimitada da alternativa escolhida; Clerk é referência adicional se componentes prontos forem prioridade. Não migrar agora somente por uma tabela, nem implementar reset próprio completo para depois decidir trocar tudo.

Fluxo candidato para validar: gestora cadastra salão; profissional recebe convite individual e define o próprio acesso; e-mail/senha com recuperação por e-mail como base inicial. Link de acesso/código sem senha e outros métodos entram na comparação conforme hábito e acesso real das usuárias. E-mail não foi escolhido como decisão D-03 nesta análise. Não adicionar login para cliente pública.

Antes de escolher fornecedor: confirmar base de usuários/dados a preservar, compatibilidade com senhas bcrypt existentes, convites, troca/expiração de sessão e escopo do salão, entrega/retorno de e-mail e URLs no iPhone/Safari, exportação/migração, ambiente e custo total. Uma demonstração com conta nova não comprova migração de uma conta existente.

**Critérios mínimos de recuperação:** resposta que não revele se conta existe, proteção contra abuso, token imprevisível/expirável/de uso único quando usado esse mecanismo, troca de senha segura, política explícita de sessões anteriores e mensagem de conclusão clara. Validar também link/código expirado/reutilizado, múltiplas solicitações e e-mail não entregue.

Fontes oficiais verificadas:
- [Next.js: autenticação e recomendação de biblioteca](https://nextjs.org/docs/app/guides/authentication).
- [Better Auth: e-mail/senha e reset](https://better-auth.com/docs/authentication/email-password); [adaptador Prisma](https://better-auth.com/docs/adapters/prisma). A revogação das outras sessões no reset é configurável e não ocorre por padrão; envio deve ser implementado/configurado pelo app.
- [Supabase: senha e recuperação](https://supabase.com/docs/guides/auth/passwords); [SMTP de produção](https://supabase.com/docs/guides/auth/auth-smtp). O servidor de e-mail padrão é para uso não produtivo; planejar envio adequado.
- [Clerk: recuperação customizada](https://clerk.com/docs/guides/development/custom-flows/authentication/forgot-password).
- [OWASP: recuperação de senha](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
- [Supabase changelog](https://supabase.com/changelog), índice consultado: alteração de TLS anunciada para novembro de 2026, sem mudança local aplicada. Não foi feita integração para inferir compatibilidade do projeto.

## 6. Inventário completo dos 22 pacotes ainda não encerrados

Gerado da fila atual. `todo` com campo progress pode já ter fatias implementadas; não significa pacote vazio. Não criei novos IDs nem alterei o total 61.

| Pacote existente | Pendência registrada | Decisão explícita / dependência |
| --- | --- | --- |
| TMP-B | fonte de fuso e legado: mudança DB pelo integrador | D-01 |
| FIN-D | corte financeiro local e competência/caixa sem inventar legado | Dependências na fila; partes independentes podem avançar |
| AG-TIME | TMP-C somente integração no módulo agenda | Dependências na fila; partes independentes podem avançar |
| CRM-B | TMP-C clientes/comunicação: fila, cooldown, estados por fatias | Dependências na fila; partes independentes podem avançar |
| CID-D | prontidão coerente completa com fuso confirmado | Dependências na fila; partes independentes podem avançar |
| API-I | integrar rotas/authz/API.md e guardas de leitura; nenhum módulo concorrente | Dependências na fila; partes independentes podem avançar |
| UI-01.FINAL | demais microfatias sequenciais e integração com contratos reais | Dependências na fila; partes independentes podem avançar |
| UI-02.FINAL | demais microfatias sequenciais e integração com contratos reais | Dependências na fila; partes independentes podem avançar |
| UI-03.FINAL | demais microfatias sequenciais e integração com contratos reais | Dependências na fila; partes independentes podem avançar |
| UI-04.FINAL | demais microfatias sequenciais e integração com contratos reais | Dependências na fila; partes independentes podem avançar |
| UI-05.FINAL | demais microfatias sequenciais e integração com contratos reais | Dependências na fila; partes independentes podem avançar |
| UI-06.FINAL | demais microfatias sequenciais e integração com contratos reais | Dependências na fila; partes independentes podem avançar |
| UI-07.FINAL | demais microfatias sequenciais e integração com contratos reais | Dependências na fila; partes independentes podem avançar |
| UI-I | wiring das jornadas em roots/wrappers/pages, um integrador por lote | Dependências na fila; partes independentes podem avançar |
| QA-B | executar matriz completa PG/browser em fila por ambiente | Dependências na fila; partes independentes podem avançar |
| OPS-B | paginação/lotes por módulo em subtarefas exclusivas, sem mudar DTO isolado | Dependências na fila; partes independentes podem avançar |
| OPS-C | baseline volume/latência/queries com ambiente e limites | Dependências na fila; partes independentes podem avançar |
| REL-A | release staging autorizado, aceitar E2E/restore e rollback | Dependências na fila; partes independentes podem avançar |
| PIL-A | implantação assistida, dados reconciliados e aceite de usuárias | PILOT-SALON |
| CAX-B | somente conferência expandida/revisões após D02; desenho DB aditivo | D-02 |
| RECOVERY | recuperação e revogação após troca; provedor/ambiente selecionados | D-03 |
| COM-D | cobrança manual por responsável e recebimento conciliado, sem envio pelo agente | PRICE-TERMS |

### Lacunas da consulta vinculadas aos pacotes, sem ampliar a fila

- UI-01.FINAL / RECOVERY / CID-C: conectar proteção de tentativas já escrita ao caminho real; escolher estratégia de autenticação e concluir recuperação/revogação. Registrar que CID-C tem fundação/testes entregues, mas a proteção não está injetada na fachada atual.
- UI-01..04/07.FINAL + UI-I: substituir consumidores antigos pelas extrações existentes, evitando uma terceira implementação. Config-drawer/onboarding requerem decomposição orientada ao fluxo aprovado.
- UI-05.FINAL: matriz base comprovada; desconto/zero/modos de adicionais/sublocada/prévia409/concorrência no browser e demais aceites ainda faltam.
- UI-06.FINAL + API-I: comandos/leituras reais de despesas/estorno/movimentos e extração remanescente; caixa expandido somente após D-02.
- TMP-B/FIN-D/AG-TIME/CRM-B/CID-D: fuso/legado D-01 tem efeito em agenda, resumo financeiro, prontidão e comunicação; organizar/adotar contratos independentes sem presumir aprovação.
- QA-B/OPS-B/OPS-C/REL-A/PIL-A/COM-D: provas completas, volume/operação, ambiente/implantação e primeiro recebimento não se resolvem com componentes visuais.
- Documentação: STATE/STATUS/HANDOFF ainda descrevem a publicação do marco8 como em curso embora PR5 já esteja integrado (`0a972fc`); TRACEABILITY contém números históricos de quatro E2E e ausência de restore já superados por EVIDENCE/WORK-QUEUE. Reconciliar esses textos no próximo fechamento documental, sem apagar histórico.

## 7. Sequência proposta, sem prazo inventado

1. **Decisões que mudam o fluxo:** validar acesso/convite/recuperação, rotina da profissional e acompanhamento da gestora; levantar os ajustes observados por Thyago como hipóteses/casos concretos, não editar visual às cegas.
2. **Acesso/segurança em paralelo à preparação de UI:** fechar escolha de biblioteca/serviço e política D-03; ligar proteção de tentativas independente; manter migração de usuário e sessão sob um owner.
3. **Ciclo principal da profissional:** agenda própria → atendimento/adicionais → fechamento/recibo → saldo; reutilizar as extrações existentes e completar as provas do fechamento no mesmo contexto. A ordem dentro do ciclo segue contratos prontos.
4. **Ciclo da gestora:** configuração mínima → agenda e exceções → recebimento/comissão → despesas/repasse/estorno → visão dia/mês; D-01/D-02 bloqueiam só partes dependentes.
5. **Cliente e recorrência:** integrar reserva/gestão pública e CRM/comunicação sem retirar o terceiro pilar; fluxos podem avançar em paralelo quando arquivos/contratos forem independentes.
6. **Acabamento e aceite:** consistência visual, acessibilidade/uso real, QA consolidado e pacote de operação/implantação.

Cada tarefa deve dizer quem usa, o que consegue concluir, arquivos exclusivos, contrato, teste e legado que será retirado. Testes focais durante a fatia; gate completo por marco. Não gerar novos pacotes só para renomear as 61 tarefas. As mudanças de dependência/global integrações devem ser revisadas na fila antes de despacho; não usar API-I global para impedir uma jornada cujo contrato local já está pronto.

## 8. Proveniência e limites

Código/repositório são a fonte factual atual. Leitura estática, busca de imports e21 testes de arquitetura nesta consulta; sem nova pesquisa com usuárias, sem teste de fornecedor integrado e sem benchmark de adoção/custo.

Contexto de papéis/limites consultado no Brain (histórico, não usado para afirmar estado de código atual):
- [Hub Fechou](/Users/thyago/Documents/Brain/wiki/projects/Fechou.md).
- [Visão de produto e três pilares](</Users/thyago/Documents/Brain/wiki/projects/Fechou/Product/Fechou - Product-Vision-Proposal.md>).

O hub contém snapshots antigos e caminhos históricos; foi usado apenas para propósito/papéis. Notas do Brain não foram alteradas, decisões D-01..04 não foram aprovadas por esta análise, não houve compra, migração de autenticação, deploy nem envio de mensagens reais.
