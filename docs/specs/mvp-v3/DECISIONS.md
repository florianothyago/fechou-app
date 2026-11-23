---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Decisões e informações que não serão inventadas

Data 2026-10-27. Pergunta enviada a Thyago nesta rodada sobre salão/operadores, fuso, caixa e condições comerciais. Sem resposta registrada até a redação. Silêncio/tempo decorrido não é aprovação. A execução independente segue; tarefas abaixo permanecem condicionadas somente onde indicado.

| ID | Decisão/informação | Proposta ou regra vigente | Afeta | Independente que segue |
| --- | --- | --- | --- | --- |
| D-01 | Fonte IANA por salão, valor do piloto e tratamento do legado | Proposta America/Sao_Paulo confirmada por operador, não default silencioso; preservar civil e instantes | TMP-B/C, corte financeiro/CRM final, fuso da prontidão | Helpers/regressões explícitos, identidade, UI base, sete dias, extração estrutural |
| D-02 | Caixa simples/expandido, saldo inicial e após corte | Manter resumo legado rotulado até escolher; BR-FIN-009 já vigente | CAX-B/AC-07.2 e novos campos | Repasse, despesa, estorno de linha, corte correto e leitura verdadeira |
| D-03 | Recuperação de senha/canal e revogação após troca | **Escolha parcial de Thyago em2026-10-28:** Supabase Auth + Resend como direção. Configuração real, migração e política de revogação ainda pendentes; não alegar envio real | Recuperação produtiva, tokens/schema/invalidar sessões | Cadastro/login/convite, ator ativo e limiter |
| D-04 | Antecedência/limites de reserva e cancelamento público | Preservar política atual enquanto aberta | Somente eventual mudança de política pública | Grant, resumo público, segurança, disponibilidade e replay |
| PILOT-SALON | Qual salão, decisor/operadores, dados e modo manual/automático de comunicação | Não há cliente/contato confirmado aqui; três pilares permanecem no escopo | Importação/treinamento/aceite real | Specs, build, teste local, ensaio de restore/runbook |
| PRICE-TERMS | Implantação/mensalidade, início, canal de recebimento, suporte | Não há valor acordado nem prova de receita | Oferta final e cobrança pelo responsável | Preparação de oferta/checklist e métricas |
| ENVIRONMENT | Hosting/banco/domínio/owner/janela/orçamento | Reusar ambiente adequado quando informado; sem compra/migração presumida | Staging/deploy/restore real/worker externo | Configuração parametrizada, testes locais guardados |

Registrar resposta literal/data/autor na entrada aplicável e nos contratos afetados. Decisão de produto no Brain segue obsidian-decide com autorização aplicável; não gravar decisão nova no vault só por esta spec. Nenhum pacote pode converter proposta em aprovado, nem usar uma decisão pendente para suspender trabalho sem relação com ela.

## Atualização de2026-10-28 — acesso e protótipos

Thyago respondeu: “certo, entao vamos seguir assim o resend e bem famoso no mercado atualmente tambem”. Contexto imediato: recomendação Supabase Auth + Resend nos planos gratuitos. Isso registra a direção escolhida; não comprova contas/configuração, migração de usuários, envio, custo total zero, compra ou deploy. Política de revogação e detalhes de migração continuam em aberto.

Na mesma mensagem, Thyago priorizou refinamento de UI/UX e pediu usar Claude Code para prototipar alternativas antes da implementação. Exploração isolada em `docs/prototypes/ui-exploration-20261028/`; aprovação de protótipo e implementação nas telas são etapas futuras. Não há escolha de alternativa visual registrada.

**Adiamento explícito:** em2026-10-28 Thyago pediu que a integração fique no backlog para o momento de implementação. Registrada em [CORE-01 — Supabase/Resend backlog](core/CORE-01-SUPABASE-RESEND-BACKLOG.md), vinculada aos pacotes existentes. A tarefa atual continua sendo prototipação, sem integração de autenticação/e-mail.

## Atualização de 2026-10-29 — lab v3, integrações e stack

Respostas de Thyago em 2026-10-29 (registradas em [Business-Rules](../../product/Business-Rules.md) 1.4–1.6):

- **D-01 encerrada:** fuso IANA por salão, padrão `America/Sao_Paulo` (`BR-AGE-013`). Dados legados: levantar e confirmar, sem atribuição silenciosa.
- **D-02 encerrada:** conferência do caixa por forma de pagamento, com troco inicial, despesas da gaveta e imutabilidade após fechar (`BR-FIN-011`, `BR-FIN-014`).
- **D-04 encerrada:** reserva pelo link até 2 h antes; cancelar/remarcar pelo link até 24 h antes; janela de 60 dias; tudo configurável (`BR-AGE-011`, `BR-AGE-014`).
- **D-03 segue aberta** (recuperação de senha e revogação). O Resend foi **antecipado só para mensagens** (`BR-MSG-006`, [DEC-029](../../adr/DEC-029-Storage-de-Fotos-e-Email-Resend-Antecipados.md)); não antecipa Supabase Auth.
- **Escopo:** "ja quero tudo no mvp" — todas as telas do lab v3 entram no MVP; PWA depois do MVP. Testes no modo econômico por marco ([DISPATCH](../../archive/execution-2026-11-05/mvp-finalization/DISPATCH.md)).
- **Integrações:** ~~API oficial da Meta com coexistência~~ — provedor substituído pela Evolution API em 2026-11-22 ([DEC-032](../../adr/DEC-032-WhatsApp-via-Evolution-API.md)), sem perder o número do salão; chatbot começa atendendo clientes no WhatsApp; custo em franquia no plano + excedente; "o Fechou decide, o n8n entrega e conversa" ([DEC-026](../../adr/DEC-026-WhatsApp-Oficial-Coexistencia-e-n8n-na-Borda.md)).
- **Telas:** mesmo padrão de UI do lab; só muda se for para melhor ([DEC-028](../../adr/DEC-028-Design-System-v3-e-Fidelidade-ao-Lab.md)).
- **Executores:** telas com Claude Sonnet 5.5 (esforço alto) orquestrado pelo Opus 5.5; backend com Codex GPT Terra 6.1 (esforço alto).

ADRs propostas nesta rodada, aguardando aprovação de Thyago: DEC-026, DEC-027, DEC-028, DEC-029, DEC-030. Proposta não vira decisão por silêncio.

| ID | Decisão/informação | Proposta ou regra vigente | Afeta | Independente que segue |
| --- | --- | --- | --- | --- |
| D-05 | **Fechada: Evolution API ([DEC-032](../../adr/DEC-032-WhatsApp-via-Evolution-API.md)).** Registro original: caminho do WhatsApp: provedor credenciado (360dialog, Twilio, Blip, Zenvia) ou Fechou como Tech Provider da Meta; confirmar coexistência no Brasil com o escolhido | Adaptador trocável; contrato Fechou ↔ n8n não muda | M7 (conexão real, custo da franquia) | Outbox renderizada, rotas de status e ferramentas do robô, fluxos n8n com provedor simulado |
| D-06 | Fotos no Supabase Storage (bucket, retenção de 30 dias) | DEC-029 proposta | Upload real de fotos | Porta e adaptador em memória, vitrine com fundo de categoria |
| D-07 | Aprovação das ADRs DEC-026..030 | Propostas | Status "Vigente" | Specs e fila seguem como proposta rastreável |

**Aprovação de 2026-10-29:** Thyago respondeu "vamos avancar entao. todas decisoes estao de acordo". Ficam **vigentes** DEC-026..030 (D-07 encerrada), o Supabase Storage para fotos da DEC-029 (D-06 encerrada; contas e chaves só no `.env` local colado por ele) e o desvio "Conectar WhatsApp" da UI-08. **D-05 segue aberta:** a escolha entre provedor credenciado e Tech Provider não foi apresentada como opção única; volta a Thyago antes do M7. Despacho do marco M1 autorizado.

## Atualização de 2026-11-03 — respostas de Thyago na página de desvios

Registradas na coleção `respostas` da [página de desvios](https://claude.ai/artifact/5JFj2FT4FAM7XGEHW6XNvo) e em [DECISOES-ARVORE](DECISOES-ARVORE.md):

- **D-03 encerrada no MVP:** a gestora redefine a senha da equipe; recuperação sozinha fica para depois. A senha da própria gestora é redefinida manualmente pelo responsável do sistema (padrão do orquestrador, revisável).
- **Vínculo Assistente fora do MVP:** equipe só com comissionada e sublocada. A assistência continua sendo paga no fechamento.
- **Adicionais:** Cadastros cria, edita e vincula.
- **"Sua reserva"** mostra só o primeiro nome da cliente; ajustar o contrato BKG-SUMMARY.
- **WhatsApp oficial no piloto:** envio automático desde o início. As telas de Mensagens e Campanhas seguem depois do MVP.
- **D-05 encerrada (substituída em 2026-11-22 pela [DEC-032](../../adr/DEC-032-WhatsApp-via-Evolution-API.md): Evolution API):** ~~provedor 360dialog para o piloto~~, com adaptador trocável. Pendências: Thyago contratar a conta, confirmar com a 360dialog a coexistência no Brasil e reconfirmar o preço (cerca de € 49 por número/mês em 2026-10-29).

## Atualização de 2026-11-06 — cobrança pela recepção

Thyago esclareceu: “totais necessarios para cobrar, questao de financeiro fica somente com a gestora. ela ve o que precisa cobrar no dia certo”.

A recepção pode ver os itens e totais necessários à cobrança das comandas dos atendimentos do dia, incluindo desconto/gorjeta na composição do total. Gestão financeira (divisão, comissões, lucro, saldos, repasses, despesas, caixa e relatórios) permanece exclusiva da gestora; o acesso da profissional aos próprios ganhos continua conforme seu contrato. Sem acesso ao total gasto da cliente.

Encerra a divergência AUD-09 entre BR-AUT-007 e o DTO C de M4. Os preços e totais operacionais observados em AUD-01 não são, por si só, vazamento; reclassificar o achado com esta decisão, preservando o relatório original. Isso não autoriza todas as chaves monetárias nem acrescenta relatórios financeiros à recepção. A referência ao dia descreve a cobrança operacional; não cria um bloqueio novo por data nas rotas da agenda.

Contratos e testes passam a distinguir cobrança de gestão financeira. Nenhuma mudança em cálculo, caixa, habilitação de serviços ou outros achados foi decidida por esta resposta.

## Aprovação de 2026-11-07 — habilitações, prontidão e sessões

Thyago aprovou explicitamente as três recomendações para liberar o lote2:

- Gestora seleciona serviços de cada profissional durante a configuração da equipe e pode editar depois. Sem vínculo automático de toda equipe a todos os serviços.
- Reserva pública pode ser liberada com pelo menos um caminho válido serviço+profissional e demais configurações exigidas. Serviços restantes são pendências explícitas e não reserváveis até configuração; lotação temporária não desfaz prontidão.
- Redefinir senha invalida acessos anteriores, inclusive emitidos no mesmo segundo, preservando o novo login. Sessões antigas incompatíveis exigem novo login. Se o banco não puder verificar a sessão, negar temporariamente o acesso protegido com erro e possibilidade de tentar novamente. A implementação técnica foi delegada ao agente; não se mantém janela intencional de15s por cache para revogação. Aplicar também ao canal de eventos antes de nova entrega; medir/documentar a janela operacional do canal.

Não reabre recuperação autônoma/credenciais/canais da D-03, UX posterior nem autoriza implantação. Specs COR-01/COR-04 detalham aceite; autorização de comportamento não equivale a implementação comprovada.

## Aprovação de 2026-11-07 — decisões de UX, card recebido e encerramento de sessão

Thyago aprovou as definições operacionais para o Lote 4 (`UX-DECISIONS`, `UI-POLISH` / `COR-07` e desfecho da auditoria):

1. **Onboarding incompleto e opção de pular (`UX-03`):** mantém o assistente completo de 5 passos quando incompleto, oferecendo a opção "Pular por agora" nos passos 1 a 4. O salto persiste `fechou:onboarding-pulado:${salonId} = '1'` em `sessionStorage`, liberando o acesso ao Início no computador durante a sessão ativa sem criar redirecionamento contínuo, preservando `localStorage` nulo para reabertura em novo acesso até conclusão formal.
2. **Confirmação em duas etapas para fechar comanda no Início Desktop (`UX-04`):** clicar em "Fechar comanda" em `/inicio` abre primeiro o painel `DetalheAtendimento` para conferência dos itens e valor real antes de transicionar ao fluxo de pagamento (`ClosingFlow`), evitando fechamentos acidentais.
3. **Passo 4 do Onboarding (Equipe):** lista todos os profissionais do salão; o papel "assistente" permanece fora do MVP conforme decidido em 2026-11-03, atualizando o texto de orientação para referenciar comissionada ou sublocada em Cadastros › Equipe.
4. **Card "Recebido hoje" na Gestora Mobile (`AUD-08`):** restaurado como primeiro indicador em `GestoraInicio` para o papel `gestor` quando `hoje.dinheiro` estiver presente, exibindo o montante recebido e previsto com link para `/financeiro`. Para a recepção, mantém o card de espera e oculta seções financeiras e cadastrais restritas.
5. **Encerramento de sessão para profissional inativa:** profissional inativada tem a sessão imediatamente revogada no servidor, recebendo status HTTP `401` em requisições protegidas posteriores em vez de permissão vazia.

## Atualização de 2026-11-22 — recuperação manual da gestora

Thyago escolheu a opção 4a para GESTORA-RECOVERY. O responsável pelo sistema executa um script para redefinir a senha da gestora de um salão e revogar todas as sessões dela. O escopo é a operação manual, com simulação de leitura antes da aplicação. O padrão é revisável. O [procedimento e o aceite](core/CORE-01-IDENTIDADE-E-PRONTIDAO.md#gestora-recovery--recuperação-manual-da-gestora) estão na CORE-01.

Pendências da D-03 para revisão futura:

- Reavaliar a autorização de requisições que já passaram pelo controle de sessão quando a recuperação é aplicada.
- Definir uma trilha persistida de auditoria da recuperação. No procedimento manual, o responsável registra o resultado.
