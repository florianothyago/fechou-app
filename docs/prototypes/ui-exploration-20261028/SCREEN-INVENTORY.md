---
title: Fechou — inventário de telas, conteúdo e casos de borda (rodada 2)
created: 2026-10-28
status: proposta para revisão de Thyago
knowledge_kind: design-research
project: Fechou
---

# Inventário de telas, conteúdo e casos de borda

> Proposta de trabalho para o lab de layouts. Base: rotas atuais em `src/app`, regras em [Business-Rules](../../product/Business-Rules.md), specs UI-01..07 e [referências](REFERENCES.md). **Não é decisão aprovada.** Cada item marca a origem: **[existe]** comportamento já no app/regra; **[proposta]** ideia de UX; **[decisão]** precisa de Thyago antes de desenhar a versão final.

## 0. Princípios para todas as telas

1. **Uma tarefa principal por tela**, com a ação primária sempre no mesmo lugar (rodapé no celular, topo/direita no computador).
2. **Dinheiro sempre explicável**: todo valor leva ao atendimento, recibo ou linha de extrato de origem. [existe no backend]
3. **Seis estados com aparência única em todo o app**: carregando, vazio, erro de leitura, dado desatualizado, resultado incerto, confirmado. Erro nunca vira zero. [existe na fundação UI-00; padrão visual é proposta]
4. **Permissão vem do servidor**: botão escondido não é autorização; ação negada mostra motivo. [existe]
5. **Celular para operar o dia, computador para gerir** (seção 4). [proposta]

## 1. Profissional

Navegação atual: Hoje · Histórico · Serviços · Perfil. [existe]
Proposta: **Hoje · Ganhos · Histórico · Perfil** ("Serviços executados" vira parte do Perfil). [proposta]

### P1. Hoje (agenda do dia)

| Conteúdo | Origem |
| --- | --- |
| Próximo atendimento em destaque: horário, cliente, serviço + adicionais, valor reservado, observação | [existe dados BR-PRO-002; destaque proposta] |
| Linha do dia com status (agendado, em atendimento, finalizado, cancelado, não compareceu) e intervalos livres | [existe status BR-AGE-006; intervalos livres proposta] |
| Ações próprias: fechar, cancelar próprio, bloquear horário | [existe DEC-021] |
| Atalho "a receber" (saldo) sem tirar foco da agenda | [existe saldo BR-PRO-003] |
| Trocar dia (ontem/amanhã/calendário) | [existe consulta até 366 dias] |
| Contato rápido com a cliente (WhatsApp `wa.me`) | [proposta; wa.me já usado no CRM] |

Ajuda no dia a dia: saber o que vem agora, quanto tempo falta, quem está atrasada, onde cabe encaixe.

Casos de borda:
- Dia sem atendimentos; dia de folga/salão fechado; dia todo bloqueado.
- Cliente não chegou: profissional pode marcar "não compareceu"? Hoje BR-PRO-005/DEC-021 não concede. **[decisão]**
- Atendimento passou do horário de fim; dois atendimentos sobrepostos (encaixe feito pela gestora).
- Atendimento em que ela é **assistente ou fornecedora**, não executora: aparece na agenda dela? Como? **[decisão]**
- Gestora ou cliente reagenda/cancela enquanto a tela está aberta: mostrar "dado desatualizado" e recarregar, sem ação sobre versão velha. [existe proteção de leitura; aviso proposta]
- Cliente sem telefone; observação longa; muitos adicionais.
- Virada de meia-noite com o app aberto; fuso do aparelho diferente do salão (D-01). **[decisão D-01]**
- Sessão expirada; profissional desativada com sessão aberta (403 claro, sem saldo zero falso). [existe]
- Sem internet: mostrar último dado com horário da leitura, bloquear comandos. [proposta]

### P2. Fechamento (componente compartilhado com a gestora)

Fluxo proposto em etapas curtas: **o que foi feito → gorjeta → forma de pagamento → conferir divisão → confirmar → recibo**. [proposta sobre ClosingFlow existente]

| Conteúdo | Origem |
| --- | --- |
| Serviço e adicionais executados, preço de cada item | [existe] |
| Prévia calculada pelo servidor com divisão (salão, fornecedora, executora, assistente) | [existe FIN-B] |
| Gorjeta com sugestões + valor livre; 100% para executora principal | [regra existe DEC-025; sugestões proposta] |
| Forma de pagamento (uma por fechamento) | [existe BR-FIN-002] |
| Recibo persistente, consultável depois | [existe] |
| Oferecer próximo horário para a cliente | [proposta] |

Casos de borda:
- Preço ou régua mudou entre abrir e confirmar: aviso "valores mudaram", nova prévia, nada cobrado em silêncio. [existe 409 PREVIEW_SUPERADA]
- Rede cai depois de confirmar: estado **incerto** com "verificar" — nunca "tentar de novo" com outro pedido. [existe recuperação]
- Duas pessoas fecham o mesmo atendimento (profissional e gestora em aparelhos diferentes): um vence, o outro vê o recibo existente. [existe backend; tela proposta]
- Valor zero (cortesia); desconto maior que o total; quem pode dar desconto. **[decisão: permissão de desconto da profissional]**
- Adicional feito mas não reservado, ou reservado e não feito: profissional pode alterar itens? **[decisão]**
- Cliente paga com duas formas (pix + dinheiro): hoje não suportado. Mostrar como limitação ou bloquear? **[decisão]**
- Profissional sublocada: valor aplicável vai para ela, sem rateio. Recibo precisa explicar. [existe BR-COM-006]
- Fechar atendimento de dia anterior (esqueceu). [existe recuperação fora do dia]
- Corrigir fechamento já feito: só estorno pela gestora. Profissional vê "peça à gestora". [existe estorno; texto proposta]
- Fornecedora/assistente/taxa: só gestora escolhe; profissional não vê opção administrativa. [existe]

### P3. Ganhos (novo agrupamento)

| Conteúdo | Origem |
| --- | --- |
| A receber agora (saldo) e último repasse | [existe saldo/repasse] |
| Extrato: créditos por atendimento, gorjetas, repasses, estornos | [existe FIN-E; acesso da profissional a confirmar] |
| Detalhe do crédito: abre o recibo do atendimento com a divisão | [proposta — diferencial Lei Salão Parceiro] |
| Resumo da semana/mês | [proposta; depende D-01 para datas] |

Casos de borda: saldo zero legítimo vs erro de leitura; estorno depois do repasse (saldo pode cair); repasse parcial; mês sem atendimentos; crédito como fornecedora/assistente em atendimento de outra.

### P4. Histórico · P5. Perfil

- Histórico: atendimentos passados com filtro, cada um abre o recibo. [existe parcialmente]
- Perfil: dados, salão, link pessoal de reserva (copiar/compartilhar), serviços que já executou. [existe]
- Borda: link pessoal quando a profissional está desativada; troca de e-mail. **[decisão D-03 para acesso]**

### P6. Acesso (convite, login, recuperação)

Bordas: convite expirado (48h), já aceito, aberto em outro aparelho, e-mail digitado errado pela gestora; profissional desativada tentando entrar; esqueceu senha (backlog Supabase/Resend). [convite existe DEC-023; recuperação **[decisão D-03 / backlog]**]

## 2. Gestora

Navegação atual (celular): Dashboard · Clientes · [Agenda central] · Financeiro · Config. [existe]
Proposta de módulos (mesmos no celular e no computador): **Hoje · Agenda · Clientes · Financeiro · Equipe · Catálogo · Configurações**. [proposta]

### G1. Hoje (painel operacional)

| Conteúdo | Origem |
| --- | --- |
| Agenda do dia por profissional (colunas no computador, lista no celular) | [proposta sobre agenda existente] |
| Exceções que pedem ação: atendimento atrasado sem fechamento, não compareceu, cancelamentos, fechamentos incertos | [proposta] |
| Recebido hoje e a fechar hoje | [existe resumo dia BR-FIN-009] |
| Atalhos: nova reserva, bloquear horário, fechar atendimento | [existe] |

Bordas: salão novo sem dados (levar ao onboarding pendente); profissional sem agenda hoje; muitas profissionais (rolagem horizontal no celular).

### G2. Agenda

Conteúdo: dia/semana, filtro por profissional, criar reserva (cliente existente ou nova), encaixe, bloquear, reagendar, cancelar, marcar não compareceu, abrir fechamento. [existe a maior parte em /agenda]

Bordas:
- Duas pessoas reservam o mesmo horário (gestora no balcão + cliente online): um vence, outro vê conflito real. [existe serializable]
- Serviço + adicionais ultrapassam o expediente.
- Profissional desativada com reservas futuras: o que acontece com elas? **[decisão]**
- Serviço inativado com reservas futuras. **[decisão]**
- Reagendar para outra profissional (hoje regra é mesma profissional, BR-AGE-007). **[decisão]**
- Cliente nova com telefone já cadastrado com outro nome (BR-CLI-003 sem política). **[decisão]**
- Feriado/horário especial (pendente BR-AGE-005). **[decisão D-01]**

### G3. Fechamento (gestora)

Mesmo componente da P2 + escolha de fornecedora, assistente e taxa entre profissionais ativas do salão. [existe]
Bordas extras: lista de profissionais falhou ao carregar (bloqueia novo fechamento, oferece tentar de novo) [existe]; fornecedora = executora (consolida, BR-COM-005) [existe].

### G4. Financeiro

| Conteúdo | Origem |
| --- | --- |
| Visão do dia e do mês (caixa e competência separados) | [existe BR-FIN-009] |
| Saldos por profissional e repasse com recibo | [existe UI-06.B] |
| Extrato/movimentos, estorno, despesas | [existe backend FIN-E; tela UI-06.D pendente] |
| Fechamento de caixa com diferença | **[decisão D-02]** |
| Gráfico de 7 dias | [existe FIN-A; datas dependem D-01] |

Bordas: repasse maior que o saldo; dois repasses simultâneos; estorno duplo; estorno de atendimento já repassado; virada de mês/ano; dado legado sem forma de pagamento; arredondamento de centavos (BR-COM-011 sem política formal) **[decisão]**.

### G5. Clientes e retorno

Conteúdo: lista e busca, ficha (histórico, gasto, frequência, próxima reserva, preferências de contato), fila de retorno (elegíveis e bloqueadas com motivo), contato individual, campanhas, histórico de mensagens. [existe backend; UI-07.B..D pendente]
Bordas: opt-out; sem telefone; cliente com reserva futura (não entra na fila); cooldown de 15 dias; mensagem com resultado incerto; link `wa.me` não prova envio [existe aviso]; cliente duplicada.

### G6. Equipe · G7. Catálogo · G8. Configurações · G9. Onboarding

- Equipe: profissionais, convite (enviar/reenviar/expirado), tipo de vínculo (comissionada/sublocada), ativar/desativar, link pessoal. [existe]
- Catálogo: serviços, adicionais (herda/própria/fixa), réguas A+B+C = 100%. [existe]
- Configurações: dados do salão, horário, link público, comunicação, fuso **[decisão D-01]**.
- Onboarding: um fluxo só, retomável, mostra salvo/parcial/pendente; sem criar régua automática. [UI-01.C pendente]
Bordas: régua editada com atendimentos futuros (prévia avisa); excluir serviço usado em histórico (só inativa); salão com uma pessoa só (gestora também atende) **[decisão: gestora-profissional]**.

## 3. Cliente (sem conta)

| Tela | Conteúdo | Origem |
| --- | --- | --- |
| C1. Página do salão | nome, serviços com preço e duração, profissionais | [existe /[slug]/agendar] |
| C2. Escolha | serviço (+adicionais) → profissional ou "qualquer" → dia/horário | [existe; ordem e "qualquer" proposta] |
| C3. Dados | nome e telefone/WhatsApp | [existe BR-CLI-001] |
| C4. Confirmação | resumo, valor estimado, link para gerenciar | [UI-02.B pendente] |
| C5. Gerenciar | ver, reagendar, cancelar | [existe /reagendar; UI-02.C pendente] |

Bordas:
- Nenhum horário disponível no período (sugerir outro dia/profissional).
- Horário tomado enquanto preenche os dados: conflito claro + sugestão de horários próximos. [existe conflito]
- Clique duplo / resposta perdida após confirmar: não cria duas reservas. [existe idempotência]
- Telefone já cadastrado com outro nome. **[decisão BR-CLI-003]**
- Link de gerenciamento expirado, revogado ou de reserva já cancelada: não revela dados, mostra estado final. [existe AG-A]
- Cancelar ou reagendar em cima da hora (antecedência mínima). **[decisão D-04]**
- Fuso do celular diferente do salão. **[decisão D-01]**
- Profissional escolhida foi desativada depois da reserva.
- Salão sem nenhum serviço ativo ou link digitado errado.

## 4. Computador versus celular

| | Celular (hoje 100%) | Computador (proposta) |
| --- | --- | --- |
| Navegação | barra inferior | **barra lateral esquerda** com os módulos, recolhível |
| Agenda gestora | um profissional por vez / lista | **colunas por profissional** lado a lado, dia ou semana |
| Detalhe | tela cheia ou gaveta de baixo | **painel lateral à direita** (lista + detalhe na mesma tela) |
| Fechamento | tela cheia em etapas | painel lateral com prévia sempre visível |
| Tabelas (financeiro, clientes) | cartões | tabela com filtros, ordenação e busca |
| Atalhos | — | teclado (nova reserva, buscar cliente) |

Profissional no computador: provavelmente mesma estrutura do celular centralizada. **[decisão]**

## 5. Decisões a pedir a Thyago (consolidado)

1. A gestora opera o dia mais pelo celular ou pelo computador?
2. Profissional pode marcar "não compareceu"? Pode alterar itens ou dar desconto no fechamento?
3. Atendimentos em que a profissional é assistente/fornecedora aparecem na agenda dela?
4. Pagamento com duas formas: bloquear ou planejar?
5. Reservas futuras de profissional/serviço desativados.
6. Gestora que também atende (salão de uma pessoa).
7. Já registradas: D-01 fuso, D-02 caixa, D-03 sessões/recuperação, D-04 antecedência, BR-CLI-003 duplicidade de cliente.
