---
title: Fechou — inventário de telas v3 (lab congelado como referência)
created: 2026-10-29
status: referência para specs e implementação
project: Fechou
---

# Inventário de telas v3

Liga cada tela do [lab v3](lab/v3.html) à captura de referência em [`shots/`](shots/), às regras de negócio ([Business-Rules](../../product/Business-Rules.md) 1.4–1.6 e anteriores), aos padrões ([PATTERNS](PATTERNS.md)) e à spec que vai implementá-la ([`mvp-finalization/ui/`](../../execution/mvp-finalization/ui/)). Regra de fidelidade: a tela implementada segue a captura; só muda para melhor, com desvio declarado ([UI-STACK-V3](../../execution/mvp-finalization/ui/UI-STACK-V3.md) § Fidelidade ao lab). Capturas sem fotos do salão (bloqueadas); dados fictícios.

Lab congelado no commit desta branch (`docs/ux-v3-specs`). Mudança no lab daqui em diante só por pedido de Thyago, registrada aqui.

## Base visual

| Captura | Tela | Padrões | Spec |
| --- | --- | --- | --- |
| `kit-01` | Kit: tokens, vidro, componentes, estados, gráficos, movimento | PATTERNS 2.9, 3; UI-STACK-V3 | UI-00.D (design system v3) |

## Profissional (celular)

| Captura | Tela | Regras | Spec |
| --- | --- | --- | --- |
| `pro-01-inicio` | Início: ganhos de hoje, próxima cliente ("Chegou · começar", cuidado, "Da última vez"), ações rápidas, agenda do dia | BR-FIN-010, BR-AGE-015, BR-CLI-007/009 | UI-04 |
| `pro-02-notificacoes` | Notificações | BR-MSG-007 | UI-04 |
| `pro-03-inicio-em-atendimento` | Em atendimento com Fechar comanda | BR-AGE-015 | UI-04 |
| `pro-04-fechar-comanda`, `pro-05-resultado-fechamento` | Fechamento (só a parte dela, "Para a próxima vez") e resultado em etapas | BR-FIN-002/004/010, BR-CLI-009 | UI-05 |
| `pro-06-marcar-horario` | Marcar horário para cliente dela | BR-AGE-012 | UI-04 (+ componente compartilhado de UI-03) |
| `pro-07-bloquear-horario` | Bloquear horário | DEC-021 | UI-04 |
| `pro-08-agenda` | Agenda dela (encaixar em horário livre) | BR-AGE-010/012 | UI-04 |
| `pro-09-ganhos`, `pro-10-historico`, `pro-11-perfil` | Ganhos, histórico com recibos, perfil e link pessoal | BR-FIN-010, DEC-022 | UI-04 |

## Gestora no celular (operação rápida, BR-AUT-008)

| Captura | Tela | Regras | Spec |
| --- | --- | --- | --- |
| `gm-01-inicio` | Início com destaque dinâmico, pendências, equipe, sugestões | BR-FIN-009 | UI-03 |
| `gm-02-agenda` | Agenda, uma profissional por vez | BR-AGE-006/007/010 | UI-03 |
| `gm-03-clientes`, `gm-04-ficha` | Clientes e ficha (perfil, cuidados com aceite, faltas) | BR-CLI-006/007, BR-AGE-010 | UI-07 |
| `gm-05-mensagens` | Fila de 1 clique ("Aberta no WhatsApp") | BR-CRM-002/003, BR-MSG-003 | UI-07 |
| `gm-06-financeiro` | Financeiro só consulta; caixa fecha no computador | BR-FIN-009/011 | UI-06 |
| `gm-07-configuracoes` | Configurações resumidas, aviso de ajustes no computador | BR-AUT-008 | UI-08 |

## Cliente (conversão)

| Captura | Tela | Regras | Spec |
| --- | --- | --- | --- |
| `cli-01-vitrine` … `cli-04-carrinho` | Vitrine com fotos, folha do serviço, adicionais depois de escolher, barra com total | BR-CAD-006, BR-COM-007 | UI-02 |
| `cli-05-com-quem`, `cli-06-quando`, `cli-07-quando-mes` | Com quem; calendário semana ↔ mês, próximo horário livre | BR-AGE-011/013/014 | UI-02 |
| `cli-08-seus-dados`, `cli-09-confirmada`, `cli-10-completar-perfil` | Cadastro em 3 momentos, confirmação com como chegar, perfil com aceite LGPD | BR-CLI-001/006/007 | UI-02 |
| `cli-11-minha-reserva`, `cli-12-segurar-cancelamento`, `cli-13-remarcar`, `cli-14-menos-de-24h` | Minha reserva pelo link: remarcar, cancelar com oferta de horários, bloqueio < 24 h | BR-AGE-014/017 | UI-02 |
| `cli-15-marcar-de-novo` | Marcar de novo pelo link do agradecimento | BR-CLI-010 | UI-02 |
| `cli-16-dia-lotado`, `cli-17-lista-de-espera` | Dia lotado e entrada na lista de espera | BR-AGE-016 | UI-02 |

## Gestora no computador (e recepcionista)

| Captura | Tela | Regras | Spec |
| --- | --- | --- | --- |
| `desk-01-inicio`, `desk-02-notificacoes`, `desk-03-busca` | Início como rotina do dia (abrir/durante/fechar), Na espera, próximas chegadas, oportunidades, amanhã; notificações; busca "/" | BR-AGE-015, BR-MSG-007 | UI-03 |
| `desk-04-detalhe-atendimento`, `desk-05-fechar-comanda` | Detalhe do atendimento (Chegou, faltas) e fechamento com divisão | BR-AGE-010/015, BR-COM-008 | UI-03, UI-05 |
| `desk-06-agenda-dia` … `desk-10-agenda-semana` | Agenda do balcão: colunas, encaixe, chegou sem horário, remarcar (arrastar, troca de profissional), semana com ocupação | BR-AGE-002/003/007/012 | UI-03 |
| `desk-11-clientes` … `desk-13-mandar-mensagem` | Clientes (tabela, ritmo, faltas), ficha no painel, mensagem direta | BR-CRM-001/002/004, BR-CLI-007 | UI-07 |
| `desk-14-mensagens-para-enviar` … `desk-20-historico-mensagens` | Mensagens: para enviar, envio em sequência, automáticas e edição, campanhas, histórico | BR-MSG-001..007, BR-CRM-003/004 | UI-07 |
| `desk-21` … `desk-24` | Financeiro › Visão geral (indicadores, acumulado com previsão e meta, serviços, profissionais, clientes, ocupação, despesas) | BR-FIN-009/013/014 | UI-06 |
| `desk-25-financeiro-dia`, `desk-26-fechar-caixa` | Dia e fechar caixa por forma | BR-FIN-011 | UI-06 |
| `desk-27-repasses` … `desk-29-extrato` | Repasses, pagar (parcial), extrato com estorno | BR-FIN-005..008/012 | UI-06 |
| `desk-30-despesas`, `desk-31-lancar-despesa`, `desk-32-financeiro-mes` | Despesas com recorrentes; resultado do mês e planilha | BR-FIN-013/014 | UI-06 |
| `desk-33` … `desk-38` | Cadastros: serviços com fotos e vitrine, réguas A/B/C, equipe com convite | BR-CAD-001..006, BR-COM-002..010, BR-AUT-006 | UI-01 |
| `desk-39-configuracoes-pend` … `desk-48-configuracoes-hist` | Configurações: o que falta, salão, horários e feriados, escala, agenda online (prévia), mensagens (prévia), dinheiro, acessos, integrações, histórico | BR-AGE-011/013/014, BR-CRM-001/004, BR-AUT-007, BR-MSG-006 | UI-08 |
| `desk-49-recepcionista-inicio` | Início da recepcionista (sem dinheiro) | BR-AUT-007 | UI-03 |

## Primeiro acesso

| Captura | Tela | Regras | Spec |
| --- | --- | --- | --- |
| `onb-01` … `onb-05` | Gestora cria o salão em 5 passos (salão, horário, serviços com régua, equipe com convite, link e QR) | BR-ONB-001, BR-AGE-013 | UI-01 |
| `onb-06-convite-boas-vindas`, `onb-07-criar-senha`, `onb-08-convite-expirado` | Profissional aceita convite e cria senha; convite expirado | BR-AUT-006, DEC-023 | UI-01 |

## Fora das capturas (comportamento, ver lab)

Movimento (polegar do segmentado, folhas, contadores), tooltip dos gráficos, arrastar na agenda, busca com filtro ao digitar, prévia ao vivo das Configurações, troca de papel gestora/recepcionista (avatar da barra). Conferir no lab rodando: `http://127.0.0.1:8791/lab/v3.html`.
