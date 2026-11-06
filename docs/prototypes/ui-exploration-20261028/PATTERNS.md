---
title: Fechou — padrões de tela e catálogo de componentes (proposta)
created: 2026-10-28
status: proposta aprovada em conversa como norte; validar no lab antes de virar spec de implementação
knowledge_kind: design-spec-draft
project: Fechou
---

# Padrões de tela e catálogo de componentes

> Norte combinado com Thyago em 2026-10-28 a partir do [painel de referências](references/board.html), do [inventário de telas](SCREEN-INVENTORY.md) e das [referências](REFERENCES.md). **Cores, fonte e identidade atuais do Fechou não mudam** (Poppins, `#907AD6`, `#F28482`, fundo `#FAF9F6`). Este documento define estrutura, hierarquia e componentes. O [lab](lab/index.html) concretiza estes padrões com dados fictícios. Depois da validação no lab, vira spec de implementação ligada aos pacotes UI-0x.FINAL.

## 1. No lugar de cada pessoa

| | Ajuda no dia a dia | Motiva | Dá segurança |
| --- | --- | --- | --- |
| **Profissional** | Saber o que vem agora e quanto tempo falta; fechar o atendimento em poucos toques sem chamar a gestora | Ver o valor do dia crescer a cada fechamento; entender quanto vai receber de cada atendimento (só a parte dela, ver 2.4) | Recibo que não some; saber se o fechamento foi gravado; nada de saldo "zero" por erro |
| **Gestora** | Ver o salão inteiro de uma vez (colunas por profissional); resolver pendências sem procurar | Dia "zerado": nenhuma pendência aberta, caixa conferido | Todo valor explicável até o atendimento; ações perigosas pedem confirmação com alvo e valor |
| **Cliente** | Reservar em 1 minuto sem conta; remarcar sozinha | Confirmação clara com profissional, horário e valor | Link para gerenciar; aviso honesto quando o horário acabou de ser ocupado |

## 2. Padrões decididos

### 2.1 Navegação
- **Celular (decisão de Thyago em 2026-10-29):** barra inferior em pílula com o **botão central = Início** (Hoje), para gestora e profissional; o app **sempre abre no Início**. Gestora: Agenda · Clientes · [Início] · Financeiro · Config. Profissional: Agenda · Ganhos · [Início] · Histórico · Perfil. O botão central fica cheio (coral) no Início e em vidro claro nas outras abas.
- **Sem botão que muda conforme o momento:** descartado por Thyago (difícil de manter coerente). As ações frequentes ficam fixas no Início, logo abaixo da próxima cliente: **Marcar horário · Bloquear horário · Divulgar horário livre** (gestora: Link do salão no lugar de divulgar). O menu antigo do "+" (bloquear/divulgar) saiu.
- **Marcar horário:** uma tela para as duas (cliente: busca nas recentes ou nova com nome e WhatsApp → serviço → mesmo calendário da reserva pública). A gestora escolhe também "Com quem". Horário livre da Agenda abre a tela já com a hora. Profissional só na própria agenda (`BR-AGE-012`).
- **Computador:** barra lateral de ícones à esquerda; ao passar o mouse ou focar pelo teclado, expande sobre o conteúdo mostrando os nomes; ao sair, volta aos ícones. No tablet abre com toque. Não empurra o conteúdo.
- **Detalhe:** abre sobreposto (painel lateral no computador, folha inferior no celular). Sem divisão fixa lista + detalhe.
- **Busca única** no topo do computador (atalho `/`): clientes, atendimentos e pagamentos agrupados.

### 2.2 Agenda
- Faixa de dias no topo + blocos por horário + botão **+** flutuante (gestora: nova reserva; profissional: bloquear horário).
- **Cabeçalho do dia:** profissional = nº de atendimentos + valor do dia; gestora = atendimentos do salão + recebido hoje.
- **Linha do agora** + aviso **"próximo em X min"** na agenda da profissional.
- **Gestora no computador:** colunas por profissional com foto. **Gestora no celular:** uma profissional por vez, seletor no topo.
- Períodos no MVP: dia e semana.

### 2.3 Ações no atendimento
- Menu contextual no bloco (botão `⋯`; toque longo no celular): fechar, reagendar, cancelar, bloquear, não compareceu. Mostra só o permitido para o papel; permissão continua no servidor.

### 2.4 Fechamento (componente compartilhado)
Decidido em 2026-10-28 (substitui as 5 etapas em telas separadas): **uma tela só** com itens, gorjeta (sem/valores sugeridos/outro) e forma de pagamento, e o botão fixo **"Confirmar R$ X"** no rodapé (padrão da [lab v2](lab/index.html)). Depois de confirmar, entra a **linha de etapas** (ref 4 do [painel visual](references/visual.html)): Comanda fechada → Divisão gravada → Repasse previsto → Recebido. Etapa incerta usa borda tracejada e texto. A gestora vê também fornecedora/assistente/taxa; a profissional não.

**Decisão de Thyago (2026-10-29):** a profissional vê **só a parte dela** ("Você recebe", recibo e etapas com "Sua parte"), nunca a divisão completa nem a parte do salão. Motivo: ver o que fica com o salão pode desmotivar. Encerra a divergência com a lab v2, que mostrava tudo. Registrada como `BR-FIN-010` em [Business-Rules](../../product/Business-Rules.md) (seção 1.4); os percentuais continuam no contrato de parceria (Lei Salão-Parceiro), não na tela do dia a dia.

### 2.5 Dinheiro
- Topo: saldo em destaque + **Pendências** logo abaixo (repasses, fechamentos incertos, atendimentos sem fechamento).
- Extrato: lista com status por linha, sem filtros complexos no MVP. Cada linha abre o recibo de origem.

### 2.6 Clientes
Ficha com telefone e ações rápidas (ligar, WhatsApp, agendar), "cliente desde", "última visita", perfil (aniversário, e-mail, origem) e cuidados com o aceite (ver 2.7.2). Sem fotos/documentos no MVP.

### 2.7 Reserva pública
Página do salão com **Agendar** fixo → profissional (com "Sem preferência") → dia e horário na mesma tela → dados → confirmação com link de gerenciar.

### 2.7.1 Vitrine e conversão (lab v3, 2026-10-29 — salão do MVP: Espaço D'elas)
- **Foco:** cliente nova vinda do link da bio do Instagram (hoje o salão usa SalonSoft).
- **Vitrine:** capa do salão (localização, estacionamento, ar-condicionado, seguidoras), "Hoje ainda tem" com horários, categorias fixas, grade 2 colunas com foto 4:5, preço, duração, "Mais pedido" e próximo horário livre no cartão.
- **Fotos:** a gestora sobe 1 a 3 por serviço (Config → Serviços), com aceite "tenho autorização de quem aparece". Armazenamento: **Supabase Storage antecipado do backlog, sem o login** (decisão de Thyago em 2026-10-29; registrar como decisão formal antes de implementar).
- **Folha do serviço:** galeria + descrição + quem faz + próximo horário → "Escolher". **Adicionais ("Combina com") só aparecem depois de escolher**, com foto, "+ R$ · + min", mesma profissional e mesmo atendimento.
- **Barra fixa** com serviço, adicionais, duração e total → "Escolher horário". Pula "Com quem?" quando só uma profissional faz.
- **Depois de confirmar:** "Aproveite a ida" sugere outra categoria no mesmo dia como **segunda reserva** já preenchida (o MVP não agenda duas profissionais em sequência numa reserva só).

### 2.7.2 Cadastro da cliente em 3 momentos (2026-10-29)
- **Na reserva (obrigatório):** nome e WhatsApp. "Como conheceu?" em chips, opcional.
- **Na confirmação (opcional):** "Complete seu perfil": aniversário (dia/mês, sem ano), e-mail, cuidados (alergias, gestante, química recente, pele/couro cabeludo sensível, texto livre).
- **Cuidados são dado de saúde (LGPD):** salvar só com aceite explícito; registrar data e origem do aceite; cliente pode pedir para apagar.
- **No salão:** a equipe completa a ficha. A ficha da gestora mostra perfil, cuidados e o aceite; o Hoje da profissional mostra "Cuidado: …" no cartão da próxima cliente.
- **Gestora:** "De onde vêm as clientes novas" a partir do campo de origem.
- **Privacidade:** reconhecer cliente que volta pelo WhatsApp digitado **não** pode exibir nome ou dados salvos sem verificação (ex.: código pelo WhatsApp), senão qualquer pessoa consulta dados alheios.
- E-mail depende do Resend (backlog). Campos novos no modelo `Cliente` ainda não decididos no schema.
- Regras registradas em Business-Rules (seção 1.4): `BR-CLI-006` (3 momentos), `BR-CLI-007` (LGPD), `BR-CLI-008` (privacidade por telefone), `BR-CAD-006` (fotos), `BR-AGE-010` (não compareceu).

### 2.7.3 Escolha de data e horário (2026-10-29, refeita após feedback)
- **Um componente só:** cartão de calendário em vidro. Abre na **semana** (7 dias, sem rolagem lateral); tocar no nome do mês **expande o mês inteiro no próprio cartão**; escolher um dia recolhe de volta para a semana. Setas trocam semana ou mês, limitadas à janela.
- **Disponibilidade:** ponto sob o número (verde = muitos horários, âmbar = poucos); lotado riscado; fechado e fora da janela esmaecidos e sem toque. Hoje em roxo; dia escolhido em círculo escuro. Legenda e "agenda até …" só no modo mês.
- **Atalho único:** cartão "Próximo horário livre · Hoje, 28 out · 14:15" acima do calendário; um toque escolhe dia e horário.
- **Horários:** título com o dia ("Amanhã, 29 out · 9 horários livres") e grupos Manhã/Tarde.
- **Descartado:** faixa de dias com rolagem lateral, folha separada do mês e filtros (Manhã/Tarde/Sábados): Thyago achou poluído.
- **Janela de agendamento: 60 dias** à frente, configurável pela gestora (Config → Agenda aberta para clientes). Registrada como `BR-AGE-011` em Business-Rules (seção 1.4).

### 2.8 Onboarding
Perguntas por escolhas em chips; retomável, mostra salvo/pendente.

### 2.9 Linguagem visual (lab v3, 2026-10-28)
Direção a partir das [referências visuais](references/visual.html) e concretizada no [kit da lab v3](lab/v3.html).
- **Base clara + 1 destaque por tela.** Chão creme com manchas desfocadas roxo/coral; um único bloco em vidro colorido (gradiente roxo→coral com brilho).
- **Material translúcido (v3.1, pedido de Thyago em 2026-10-28; referência Apple Liquid Glass via `github.com/xenitV1/liquid-glass-skill`).** Cartões em branco 60% + `saturate(180%) blur(28px)` + borda de luz em gradiente (mais clara no canto superior esquerdo) + brilho no topo. Sem blocos cinza e sem caixas bege/vermelhas: separadores de 0,5px, e cor só no indicador de status. Barra inferior, botões redondos, folhas e aviso de desfazer também em vidro. Alternativa opaca para `prefers-reduced-transparency` e navegadores sem `backdrop-filter`. *Divergência registrada: o guia da Apple reserva vidro para a camada de controles (barras, folhas) e pede cartões de conteúdo opacos; aqui os cartões usam material espesso por escolha de Thyago, mantendo contraste do texto.*
- **Cabeçalho compacto:** avatar + data + estado da sincronização numa linha + "Bom dia, Nome" (22/600) + ações à direita. Borda de rolagem desfocada sob a barra de status.
- **Filtros:** controle segmentado com polegar branco que desliza. **Listas:** um cartão agrupado com separador fino depois do ícone.
- **Destaque da profissional:** fixo em "Seus ganhos hoje" (como na v2). A próxima cliente fica num bloco neutro logo abaixo.
- **Destaque da gestora:** muda conforme o dia: "Precisa de você" enquanto houver pendência; "Recebido hoje" com anel completo quando tudo estiver resolvido.
- **Números:** Poppins 300, centavos menores; saudação 32/300. Erro mostra traço + "Tentar de novo", nunca R$ 0.
- **Cartão de indicador:** ícone em círculo com contorno, seta ↗ quando abre algo, número leve e rótulo.
- **Sugestões no MVP (2 tipos, regra simples, sem IA):** "cliente sumida" e "horário livre hoje", cada uma com uma ação (WhatsApp ou divulgar link).
- **Pontos críticos visíveis no Hoje:** atendimento que passou do horário mostra o efeito no resto do dia; cliente atrasada tem Avisar / Não veio / Chegou; sem internet mostra a hora do último dado e bloqueia fechar; fechamento incerto mostra "Verificar".
- **"Não compareceu":** a profissional marca nos próprios atendimentos; a gestora vê em "Precisa de você" e pode desfazer. *Decisão de Thyago em 2026-10-28 registrada só neste lab; precisa virar decisão formal (ADR/Business-Rules) antes da implementação.*

### 2.10 Computador · bloco A: Clientes e Mensagens (lab, 2026-10-29 — rascunho para feedback)
Contexto (Thyago, 2026-10-29): no computador a gestora administra tudo e faz o fechamento do dia; ainda sem recepcionista, mas a tela já deve servir a ela. Maior ganho do computador: **automações e envios para as clientes**. Ordem dos blocos: A (comunicação e clientes) → B (operação do dia/balcão) → C (dinheiro) → D (cadastros/config). Cada bloco: lab → feedback → spec → implementação.
- **Moldura:** barra lateral compartilhada (Hoje · Agenda · Clientes · Mensagens · Financeiro · Configurações), com contador em Mensagens. Vidro só na moldura, no painel lateral e no destaque; **tabelas e listas largas opacas** (divergência Apple registrada em 2.9).
- **Clientes:** tabela com busca, filtros por situação de retorno (Todas · Para chamar · Voltam em breve · Aniversário · Novas), colunas última visita, ritmo (ciclo `BR-CRM-001`; "padrão · 60 dias" com menos de 2 visitas), situação, visitas e total gasto. Clique abre a **ficha no painel**: ritmo de visitas em barra, perfil, cuidados com aceite (`BR-CLI-007`), últimas visitas, mensagens recebidas e as ações Mandar mensagem e Marcar horário.
- **Mensagens · Para enviar:** fila do que pede decisão — chamar de volta (`BR-CRM-002/003`), aniversário de hoje e, **sem integração**, as automáticas (lembretes). Cada linha mostra a mensagem pronta; "Abrir" (wa.me) ou "Enviar" (integração). Lote: com integração envia tudo; sem integração abre **envio em sequência** guiado (uma conversa por vez). Seção "Ficaram de fora hoje" mostra quem a trava protegeu e por quê (`BR-CRM-004`).
- **Mensagens · Automáticas:** cartões liga/desliga com quando, prévia e "Editar mensagem" (variáveis nome, serviço, profissional, data, hora, link e prévia em balão de WhatsApp). Lembrete com 2h/1 dia/2 dias (`BR-MSG-001`). "Chamar de volta automaticamente" só liga com WhatsApp conectado (`BR-CRM-003`).
- **Mensagens · Campanhas:** lista com "Marcaram em 7 dias" e painel de nova campanha: público, **quantas recebem depois da trava** com o motivo de cada exclusão, mensagem, canal e quando (`BR-MSG-002`). Sem integração, campanha grande avisa que vira muitos envios de 1 clique.
- **Mensagens · Histórico:** cada envio uma vez, com tipo, canal e situação (Enviada · Falhou · Bloqueada com motivo · Na fila) e Reenviar pelo WhatsApp nas falhas (`BR-MSG-003/004`).
- **Estado do canal** sempre visível no topo: WhatsApp sem integração / conectado / falhando; E-mail "em breve".
- **Decisões abertas antes da spec:** (1) automação de **aniversário** é nova (usa `BR-CLI-006`; precisa de regra: respeita trava? cupom?); (2) **e-mail** não existe no canal de `BR-MSG-003` (só `WEBHOOK`/`WHATSAPP_LINK`) e depende do Resend; (3) **decidido (Thyago, 2026-10-29):** campanhas mostram só "Marcaram em 7 dias" (aproximado: inclui quem viria de qualquer jeito); origem exata por link rastreável ou "veio pela campanha?" ao marcar fica **fora do MVP**; (4) envio manual pelo wa.me não confirma entrega: o lab marca "Enviada" ao abrir — definir se vira status próprio; (5) papel **recepcionista** (novo; `BR-AUT-001` só tem gestora e profissional) e o que ela pode ver de mensagens e clientes.

### 2.11 Computador · bloco B: balcão (lab, 2026-10-29 — rascunho para feedback)
- **Agenda do salão (Dia):** profissionais em colunas, linha do agora, cabeçalho com "livre agora / atendendo / ocupada". **Espaços livres** aparecem tracejados ("13:00 · 30 min livres"); clicar abre Marcar horário com profissional e hora preenchidas. Atendimentos agendados/confirmados **arrastam para remarcar** (outra hora ou outra coluna), com encaixe de 15 em 15 min.
- **Agenda (Semana):** tabela profissional × dia com ocupação (%), atendimentos e horas livres; clicar no dia abre o Dia. Fechado esmaecido.
- **Marcar horário (painel):** cliente (busca por nome/telefone de quem ligou ou nova com nome e WhatsApp) → com quem → serviço → quando. No encaixe, serviços que **não cabem** até o próximo atendimento ficam desabilitados com o motivo; conflito aparece antes de confirmar (`BR-AGE-002/003`). O atendimento novo surge destacado na agenda.
- **Remarcar (painel):** "De → Para", com quem, quando (mantém o horário arrastado ou abre o calendário), aviso de que a cliente recebe a mensagem de alteração (`BR-MSG-001`) e "Manter como está". Também abre pelo botão Reagendar do detalhe.
- **Chegou sem horário:** quem está livre agora ou fica livre em até 45 min (com a espera), e só os serviços que cabem; um toque abre Marcar já preenchido. Botão no Hoje e na Agenda.
- **Fechar comanda:** o mesmo painel do Hoje, aberto pelo atendimento.
- **Recepcionista (proposta, simulação):** sem Financeiro e Configurações na barra e sem a divisão do valor no fechamento.
- **Decisões abertas antes da spec:** (1) **divergência com `BR-AGE-007`**, que valida reagendamento "para a mesma profissional"; o lab permite trocar de profissional ao remarcar (precisa da decisão de Thyago); (2) janela de 45 min do "Chegou sem horário" é proposta; (3) ocupação = tempo marcado ÷ horário de trabalho é proposta e depende da escala da equipe; (4) papel recepcionista (já listado em 2.10).

### 2.12 Computador · bloco C: Financeiro (lab, 2026-10-29 — rascunho para feedback)
- **Dia:** destaque "Recebido hoje"; dinheiro esperado na gaveta (troco inicial + dinheiro recebido − despesas pagas com a gaveta); despesas do dia; gorjetas (100% das profissionais, `BR-FIN-004`). Tabela das comandas do dia com forma, valor e gorjeta, e a comanda sem fechamento destacada. Lateral: por forma de pagamento, despesas do dia (com "Lançar") e repasse pago hoje (não sai da gaveta).
- **Fechar o caixa (painel):** avisa comanda sem fechamento; **conferência por forma** (Dinheiro contado na gaveta; Pix pelo extrato; Débito/Crédito pela maquininha) com esperado, informado e diferença calculada ao digitar; diferença exige motivo (troco errado, despesa não lançada, pagamento em outra forma, não sei); depois de fechado, **o registro não muda** e correção vira ajuste. Pagamento lançado depois do fechamento aparece identificado e entra no caixa de amanhã.
- **Lançar despesa:** descrição, valor, saiu de onde (dinheiro da gaveta, Pix, cartão) e tipo (fixa ou variável).
- **Repasses:** tabela com vínculo, a pagar, de onde vem, último repasse e regra; sublocada mostra o aluguel ao salão. **Pagar** abre valor (pode ser parcial; saldo nunca negativo, `BR-FIN-007`), chave Pix para copiar e "Registrar repasse" (o Pix é feito no banco). **Extrato** da profissional com cada linha e **estornar** criando linha compensatória (`BR-FIN-008`). Duas telas pagando ao mesmo tempo: a segunda vê "já foi registrado".
- **Mês:** navegação por mês, faturamento bruto (com comparação), ficou com o salão, para profissionais (e quanto falta pagar), lucro; barras de faturamento por dia (neutras, hoje em roxo); tabela por profissional (atendimentos, faturou, ticket médio, parte dela); **resultado do mês** em linhas (faturamento → parte das profissionais → ficou com o salão → aluguel de sublocadas → despesas fixas → variáveis → lucro); "Baixar para o contador" (planilha). Gorjetas fora do faturamento.
- **Decisões abertas antes da spec:** (1) **D-02** continua sem resposta de Thyago; o lab segue a recomendação registrada (conferência por forma, esperado/informado/diferença, registro imutável, movimentos tardios identificados); (2) fechar o caixa com comanda pendente (marcada) é proposta; (3) lista de motivos da diferença é proposta; (4) troco inicial fixo e configurável é proposta; (5) pagamento tardio entra no caixa do dia seguinte é proposta; (6) repasse parcial e regra de repasse por profissional (diário/semanal) são propostas; (7) visão do mês **por data do atendimento** (competência) é proposta; (8) categorias de despesa, cobrança do aluguel de sublocada e planilha para o contador são propostas.

### 2.13 Computador · bloco D: Cadastros e Configurações (lab, 2026-10-29 — rascunho para feedback)
- **Cadastros** (item próprio na barra, entre Financeiro e Configurações; recepcionista não vê):
  - **Serviços:** tabela agrupada por categoria com miniaturas das fotos, preço, duração, régua (barra A/B/C), quem faz, adicionais e "Aparece na vitrine"; aviso de serviço sem foto. Painel: **prévia do cartão da vitrine**, mostrar na vitrine (exige 1 foto), nome/categoria/preço/duração, até 3 fotos com aceite de autorização (`BR-CAD-006`), quem faz, régua, adicionais com modo (herda, régua própria, valor fixo — `BR-COM-007`), inativar/reativar (`BR-CAD-004`). Mudança vale para os próximos fechamentos (`BR-COM-009`).
  - **Réguas:** cartões com a barra A/B/C e onde são usadas; editor com A · Salão, B · Produto, C · Execução, **soma 100% obrigatória** (`BR-COM-010`), exemplo em reais e as regras de produto do salão e mesma beneficiária (`BR-COM-004/005`).
  - **Equipe:** vínculo (comissionada, sublocada com aluguel, assistente), serviços, repasse e acesso ao app; painel com **Convidar** (link de 48 h, `DEC-023`) e link pessoal de agendamento (`DEC-022`).
- **Configurações:** cartões que salvam sozinhos — Salão (nome, endereço, WhatsApp, destaques da vitrine), Horário de funcionamento por dia (+ dia fechado/feriado), Agenda online (link, janela `BR-AGE-011`, antecedência mínima, cancelar/remarcar pelo link, intervalo dos horários), Clientes e mensagens (ritmo padrão `BR-CRM-001`, intervalo entre promoções `BR-CRM-004`, WhatsApp, e-mail em breve), Dinheiro (troco inicial, formas de pagamento, fuso).
- **Decisões abertas antes da spec:** (1) **D-04** (antecedência e cancelamento pela cliente) continua aberta; as opções no lab são proposta; (2) **D-01** (fuso por salão) aberta; o lab mostra São Paulo, a recomendação registrada; (3) dias fechados/feriados dependem de regra (`BR-AGE-005` diz que horários especiais estão pendentes); (4) vitrine exigir ao menos 1 foto e o limite de 3 são propostas; (5) o convite segue `DEC-023` (48 h), mas a direção de autenticação escolhida (Supabase Auth, adiada) pode mudar esse fluxo; (6) Cadastros fora de Configurações, intervalo de horários e destaques da vitrine são propostas.

### 2.14 Rodada de decisões (Thyago, 2026-10-29)
Registradas em [Business-Rules](../../product/Business-Rules.md) seções 1.4 e 1.5: D-01 fuso por salão (`BR-AGE-013`), D-02 conferência por forma (`BR-FIN-011`), D-04 reserva até 2 h e cancelamento até 24 h (`BR-AGE-014`), remarcar pode trocar de profissional (`BR-AGE-007`), recepcionista sem dinheiro (`BR-AUT-007`), aniversário automático sem cupom (`BR-MSG-005`), **e-mail no MVP com Resend antecipado** (`BR-MSG-006`), status "Aberta no WhatsApp" (`BR-MSG-003`), caixa fecha com comanda pendente, repasse parcial com regra por profissional (`BR-FIN-012`), mês por data do atendimento (`BR-FIN-013`), despesas/troco/aluguel/planilha (`BR-FIN-014`) e confirmação dos trechos propostos de `BR-AGE-010/011/012`, `BR-CLI-007/008`, `BR-CAD-006`.
- **Ainda abertos:** D-03 (recuperação de senha e sessões; ligado ao Supabase Auth adiado); ADR técnica do Supabase Storage para fotos; detalhes de e-mail (remetente, descadastro, falha). Propostas só de interface que seguem como padrão da spec, salvo objeção: janela de 45 min do "Chegou sem horário", ocupação = tempo marcado ÷ horário de trabalho, lista de motivos da diferença do caixa, Cadastros como item próprio, intervalo de horários 15/30 min, destaques da vitrine.
- **Início do computador refeito (2026-10-29):** a grade de horários saiu do Início e ficou só na Agenda. O Início virou **rotina do dia** (Abrir o dia · Durante o dia · Fechar o dia) que se marca sozinha pelo estado do sistema, com botão de cada item levando para onde se resolve; lateral com próximas chegadas (confirmou, primeira vez, cuidado), equipe hoje, oportunidades e prévia de amanhã. Tarefas manuais da gestora ficaram **fora** (decisão de Thyago).

### 2.15 Fechamento do lab: lacunas e refinamentos por usuário (2026-10-29)
- **Decisões refletidas:** e-mail ativo (canal, campanhas, automáticas, Configurações); envio pelo link do WhatsApp registrado como "Aberta no WhatsApp"; recepcionista (troca pelo avatar da barra no lab) sem Financeiro, Cadastros, Configurações, total gasto, campanhas e automáticas, mas vê cuidados.
- **Cliente (conversão):** "Minha reserva" pelo link (reserva, como chegar, pôr na agenda, remarcar, cancelar); **segurar o cancelamento** com 3 horários próximos antes de cancelar (`BR-AGE-017`); bloqueio com menos de 24 h levando ao WhatsApp do salão (`BR-AGE-014`); **"Marcar de novo"** pelo link do agradecimento, já com último serviço, profissional e identidade (`BR-CLI-010`); **lista de espera** no dia lotado (`BR-AGE-016`; o calendário da cliente deixa tocar no dia lotado, o interno não); **como chegar** na confirmação.
- **Profissional:** cartão "A seguir" com **Chegou · começar** (`BR-AGE-015`) e depois Fechar comanda; **anotação técnica** "Para a próxima vez" no fechamento, exibida como "Da última vez" na próxima visita (`BR-CLI-009`); **notificações** no sino (`BR-MSG-007`).
- **Gestora no computador:** sino de notificações; **Na espera** (quem chegou, há quanto tempo, profissional livre ou não, Começar) e "Chegou" nas próximas chegadas e no detalhe; faltas na tabela, na ficha e no detalhe do atendimento; rotina da recepcionista sem caixa e repasse.
- **Gestora no celular (`BR-AUT-008`):** barra Agenda · Clientes · [Início] · Mensagens · Financeiro; Mensagens só com a fila de 1 clique; Financeiro só consulta (caixa fecha no computador); Configurações pelo cabeçalho, com aviso de ajustes completos no computador; faltas na ficha.
- **Primeiro acesso (nova visão do lab):** gestora cria o salão em 5 passos (salão, horário, serviços a partir de modelos com régua padrão, equipe com convite, link pronto com QR para o balcão), cada passo com "Fazer depois"; profissional aceita o convite (o que vai ver, cria a própria senha, ativa avisos, link pessoal) e convite expirado (48 h).
- **Estados padrão:** peça única (carregando com formato do conteúdo, vazio que orienta, erro com tentar de novo, desatualizado com horário), no Kit e aplicada em Clientes (salão novo, erro) e Agenda (carregando, erro) do computador.

### 2.16 Configurações e Visão geral do Financeiro (lab, 2026-10-29)
- **Ícones da barra** revistos: Configurações com engrenagem real, Financeiro com cédula, Cadastros com prancheta e lista.
- **Configurações:** seções na lateral com busca por palavra ("férias", "lembrete", "troco"); abre em **O que falta** (anel de progresso e pendências com "Resolver" levando ao ajuste); seções Salão, Horários e feriados (feriados sugeridos com Abrir / Horário especial / Fechar e quantas clientes já estão marcadas), **Escala da equipe** (grade profissional × dia, toque alterna trabalho/folga; folgas e férias), Agenda online e Mensagens com **prévia de como a cliente vê** atualizada ao mudar, Dinheiro (meta do mês, troco, repasse padrão, formas, categorias), Acessos (papéis e desativar), Integrações (WhatsApp em 3 passos com teste; e-mail com domínio e teste) e **Histórico** (quem mudou o quê, antes e depois). Toda mudança salva sozinha e entra no histórico.
- **Financeiro › Visão geral** (abre primeiro): mês atual ou 12 meses; faturamento como número principal e 4 indicadores com variação e minigráfico; faturamento acumulado com setembro, previsão e meta; previsão e meta com barra e "faltam R$ X" + divulgar horários livres; despesas fixas cobertas; serviços por receita ou lucro do salão; adicionais; profissionais (faturou, ticket, ocupação, clientes que voltam); clientes recorrentes e novas por mês; origem das novas; perdas com faltas e cancelamentos; mapa de calor de ocupação dia × hora com sugestão de campanha; despesas por categoria. Todos os gráficos têm tooltip e há "Ver como tabela".
- **Gráficos (guia de visualização):** uma série = uma cor; no máximo duas cores por gráfico (roxo `#7A62C7` e coral `#E5605E`, validados para daltonismo); escala só de roxo no mapa de calor; grade fina; legenda com 2+ séries; nunca dois eixos.
- **Despesas (aba própria no Financeiro):** lista do mês com filtro por categoria, "Lançar despesa" (descrição, valor, saiu de onde, categoria, tipo e "Repetir todo mês") e **recorrentes** (lançadas sozinhas no dia; conta de valor variável só lembra). Gasto do dia pago com a gaveta continua em Financeiro › Dia. Categorias em Configurações › Dinheiro. Cartão do faturamento refeito: valor, variação calculada contra setembro no mesmo dia, meta e previsão lado a lado e barra realizado/previsão.
- **Decisões abertas:** meta mensal e previsão são regras novas (previsão = agenda marcada + média de encaixes); escala da equipe precisa de modelo no banco (hoje não existe); feriados sugeridos precisam de fonte (lista nacional e municipal); histórico de alterações é auditoria nova.

## 3. Catálogo de componentes

Base técnica: `src/components/ui` (shadcn) para primitivos. Componentes do Fechou ficam em `features/shared/ui` ou na jornada dona, conforme [inventário](../../archive/execution-2026-11-05/REFACTOR-AND-JOURNEYS-2026-10-28.md#4-organização-de-componentes-e-utilidades).

| Componente | Uso | Regras |
| --- | --- | --- |
| `AppShell` | Moldura: barra inferior (celular) ou lateral (computador) | Lateral expande no hover/foco, sem empurrar conteúdo |
| `PageHeader` | Título + resumo do contexto (ex.: "6 atendimentos · R$ 640") | Máx. 2 números; sem gráfico |
| `DayStrip` | Faixa de dias com hoje marcado | Rola horizontal; botão "Hoje" quando fora do dia |
| `NextUp` | "Próximo em X min" com cliente e serviço | Some quando não há próximo no dia |
| `TimeGrid` | Agenda por horário; `TimeGridColumns` para várias profissionais | Linha do agora; intervalos e bloqueios visíveis |
| `AppointmentBlock` | Bloco: horário, cliente, serviço, valor, status | Status com texto + ícone, nunca só cor; `⋯` abre ações |
| `ActionMenu` | Ações contextuais | Folha inferior no celular, popover no computador; ação destrutiva por último e com confirmação |
| `StatusPill` | Agendado, Confirmado, Em atendimento, Finalizado, Cancelado, Não compareceu, Bloqueado | Texto sempre presente |
| `DetailPanel` | Detalhe sobreposto | Fecha com Esc/fora; foco volta ao item |
| `ClosingFlow` | Fechamento em uma tela + linha de etapas depois de confirmar | Já existe; reorganizar sem duplicar cálculo |
| `StepFooter` | Botão principal fixo + voltar | Valor do passo visível no botão ("Cobrar R$ 230,00") |
| `MoneyHero` | Valor grande (saldo, total) | BRL com centavos; rótulo do que o valor significa |
| `PendingList` | Pendências que pedem ação | Cada item leva à ação; vazio = "Nada pendente" |
| `LedgerRow` | Linha de extrato | Data, origem, valor, status; abre recibo |
| `SplitReceipt` | Divisão do atendimento (só gestora) | Salão / fornecedora / executora / assistente / gorjeta somam o total |
| `StateBlock` | Carregando, vazio, erro, desatualizado, incerto, confirmado | Mesmo visual no app inteiro; erro nunca vira zero |
| `SearchCommand` | Busca única | Resultados agrupados por tipo |
| `ChoiceChips` | Escolhas do onboarding e filtros simples | Seleção visível por texto/borda |
| `StatTile` | Cartão de indicador do mosaico | Ícone em círculo, ↗ se abre algo; variantes neutra, cinza e vidro |
| `GlassHighlight` | O único destaque da tela | Um por tela; regra de qual bloco recebe em 2.9 |
| `SuggestionCard` | Sugestão com ação | Só "cliente sumida" e "horário livre" no MVP |
| `StepTimeline` | Etapas depois do fechamento | Feito, atual, pendente e incerto (tracejado) |
| `SyncChip` | Atualizado / salvando / sem internet | Sempre com texto; "Tentar" quando sem internet |
| `UndoToast` | Ação reversível com Desfazer por 5 s | Substitui confirmação prévia quando dá para voltar atrás |
| `ProPicker` / `SlotPicker` | Reserva pública | "Sem preferência" primeiro; horários indisponíveis não aparecem |

## 4. O que o lab precisa provar

1. Profissional encontra o próximo atendimento e fecha sem procurar.
2. Gestora entende o dia do salão em uma olhada no computador e resolve pendências.
3. Cliente reserva até a confirmação sem dúvida.
4. Os mesmos componentes aparecem iguais nas três visões.
5. Estados incerto/erro/confirmado são distinguíveis sem cor.

Fora do lab: integração real, permissões, persistência, Supabase/Resend, decisões D-01..04.
