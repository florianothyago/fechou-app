---
title: Fechou — referências de mercado para telas e fluxos (rodada 2)
created: 2026-10-28
status: pesquisa, não decisão
knowledge_kind: research
project: Fechou
---

# Referências de mercado para telas e fluxos

> Pesquisa pedida por Thyago em 2026-10-28 para ampliar ideias antes do lab de layouts. A rodada 1 (modelos A/B) foi descartada a pedido dele. **Nada aqui é decisão aprovada.** Fontes são majoritariamente páginas de produto, centrais de ajuda e estudos de caso; descrevem o que os fornecedores afirmam, não uso observado. Capturas de tela reais ainda não foram coletadas.

## 1. Quem olhar

| Produto | Por que importa para o Fechou | Fonte |
| --- | --- | --- |
| Fresha (Partner app) | Referência global de agenda + checkout no celular; carrinho único, gorjeta, pagamento dividido | [features](https://www.fresha.com/vi/for-business/features), [scheduling](https://www.fresha.com/for-business/features/scheduling), [tips](https://www.fresha.com/help-center/knowledge-base/sales/352-set-up-and-manage-tips) |
| Booksy Biz | App do celular (dia a dia) separado do Biz Pro (tablet/web, gestão completa) | [App Store](https://apps.apple.com/app/id725335996), [Biz Pro](https://apps.apple.com/app/id1509069011) |
| GlossGenius | Checkout com gorjeta padrão destacada e reagendamento oferecido no fim | [checkout](https://glossgenius.com/get-my-reader) |
| Square Appointments | Gorjeta configurada fora do fluxo; tela de gorjeta após pagamento | [tips](https://square.com/help/us/en/article/5069) |
| Trinks | Líder BR para salões com equipe/comissão; comissão calculada no fim do mês | [GetApp](https://www.getapp.com/all-software/a/trinks/), [Capterra](https://www.capterra.com/p/252863/Trinks/) |
| Avec, Simples Agenda, AppBarber | Concorrência BR por porte (equipe, autônomo, barbearia) | [Capterra BR](https://www.capterra.com.br/blog/2708/programa-salao-beleza), [comparativo](https://agende-me.com/comparacao-sistemas-agendamento/) |
| Shopify Polaris | Princípios de design system para app de gestão: mobile primeiro, consistência entre telas | [design guidelines](https://shopify.dev/docs/apps/design-guidelines) |

## 2. Padrões por jornada

### 2.1 Agenda do dia (profissional e gestora)

- **Bloco de agenda com cliente, serviço e faixa de horário** é o padrão visual do Fresha no celular ([scheduling](https://www.fresha.com/for-business/features/scheduling)).
- **Bloqueio de horário em poucos toques** (intervalo, folga, treinamento) e **tempo extra por serviço** para o bloco refletir a duração real (Fresha).
- **Notas no atendimento** antes, durante e depois (Fresha) — o Fechou já tem observação da cliente.
- **Lista de espera** para preencher cancelamentos (Fresha, Booksy). Fora do MVP do Fechou; registrar como ideia.
- **Divisão por dispositivo:** Booksy separa app de celular (operar o dia) e Biz Pro tablet/web (gerir). Pergunta para o Fechou: a gestora gere pelo celular ou pelo computador?

### 2.2 Fechamento / checkout

- **Carrinho único**: serviços, produtos e pacotes numa só conta; **sugestão de adicional** no checkout (Fresha).
- **Gorjeta com valores sugeridos + valor livre**, com um padrão destacado (Fresha, GlossGenius). Square mostra a gorjeta numa tela após o pagamento e sem opção em dinheiro.
- **Gorjeta depois da visita** por mensagem de agradecimento (Fresha). Ideia futura; depende da comunicação.
- **Pagamento dividido** entre formas (Fresha). Hoje o Fechou registra uma forma por fechamento — verificar antes de prometer.
- **Reagendar antes da cliente sair** no fim do checkout (GlossGenius). Combina com a retenção do Fechou.
- **Estorno e ajuste sem bagunçar relatórios** (Fresha). O Fechou já tem estorno com recibo.

### 2.3 Estado de pagamento e falhas

- **"Voltou do checkout" não é "pago"**: manter estado pendente até confirmação do servidor ([Montonio](https://help.montonio.com/en/articles/181634-how-to-handle-the-pending-payment-status)).
- **Um texto por estado**: "em andamento", "não foi possível", "confirmado" ([Method](https://docs.methodfi.com/guides/payments/lifecycle)). Mensagem tranquilizadora em atraso reduziu chamados no Google Pay Índia (dado do próprio autor) ([caso](https://cheehuat.dunked.com/tag/ux-writing)).
- **Rótulo que não corresponde à realidade gera confusão** ([fórum Concur](https://community.concur.com/t5/ratings/ratingdetailpage/message-uid/109176/rating-system/forum_topic_metoo)).
- O Fechou já implementa recibo persistente e resultado incerto recuperável (UI-00.C/UI-05.B). A referência confirma que vale dar destaque visual a isso.

### 2.4 Reserva pública (cliente)

- Ordem do Fresha: **serviço → profissional (ou "qualquer") → horário**; vários serviços podem ter profissionais diferentes; "qualquer" escolhe quem tem mais tempo livre no dia ([create appointments](https://www.fresha.com/help-center/knowledge-base/calendar/260-create-appointments-1)).
- Estudo de caso: usuárias se confundiram ao escolher profissional antes de ver datas ([Medium](https://medium.com/design-bootcamp/designing-a-salon-booking-application-1d642c145700)). Indica testar "data primeiro" contra "profissional primeiro".
- Confiança: avaliações verificadas pesam na decisão de reservar online ([Medium](https://medium.com/@rukaiyamh0/ux-case-study-elite-beauty-629bb94f6c61)). Fora do MVP.
- Sinal/cartão no cadastro para reduzir faltas (Fresha, Booksy). Fora do MVP; liga com D-04.

### 2.5 Financeiro e comissão

- Trinks calcula comissão/metas no fim do mês ([GetApp](https://www.getapp.com/all-software/a/trinks/)). Booksy paga comissão e gorjeta pelo Biz Pro.
- **Nenhuma fonte encontrada mostra a divisão da Lei do Salão Parceiro (13.352/2016) por atendimento, visível para a profissional.** A lei exige que o salão centralize recebimentos e retenha a cota-parte acordada ([Rotina Fiscal](https://www.rotinafiscal.com.br/tributos-e-declaracoes/atividades-economicas/salao-parceiro)). Possível diferencial do Fechou: recibo de fechamento com a divisão explícita (salão, fornecedora, executora, assistente) — já comprovado no backend.

## 3. Ideias para o lab (para Thyago reagir)

1. Separar **"operar o dia" (celular)** de **"gerir" (computador)** para a gestora, como Booksy.
2. Fechamento como **carrinho em etapas curtas**: o que foi feito → gorjeta com sugestões → forma de pagamento → recibo com divisão.
3. **Recibo com divisão da parceria** como tela de destaque — o que a profissional mais quer ver.
4. **Oferecer próximo horário** ao fim do fechamento (retenção).
5. **Um padrão único de estado** (carregando, vazio, erro, incerto, confirmado) aplicado em todas as telas.
6. Reserva pública: testar ordem **serviço → data → profissional** contra **serviço → profissional → data**.

## 4. Referências visuais fora da área (curadoria, rodada 2)

Thyago observou que os apps de salão se parecem. Estas referências são de outros setores, escolhidas pela qualidade visual e por resolverem problemas parecidos. Seleção do agente a partir de conhecimento público dos produtos; conferir as telas antes de decidir.

| Referência | O que levar para o Fechou |
| --- | --- |
| [Linear](https://linear.app) | Barra lateral densa e recolhível, atalhos de teclado, lista + painel de detalhe, tipografia e cinzas bem controlados |
| [Stripe Dashboard](https://stripe.com) | Como mostrar dinheiro: valor grande + linha do tempo de estados do pagamento + detalhe auditável |
| [Mercury](https://mercury.com) | Financeiro calmo e confiável; transações em tabela com gaveta de detalhe; muito espaço em branco |
| [Notion Calendar](https://www.notion.com/product/calendar) | Agenda de computador: colunas, arrastar, painel lateral, visual limpo |
| [Cal.com](https://cal.com) | Página pública de reserva: escolher dia e horário numa só tela, sem conta; código aberto para estudar |
| [Vercel Geist](https://vercel.com/geist) | Design system monocromático (combina com a preferência por base sem cor dominante); estados e tokens bem definidos |
| [Nubank](https://nubank.com.br) | Linguagem de dinheiro para o público brasileiro: textos simples, saldo e extrato fáceis |
| [Airbnb (app do anfitrião, aba Hoje)](https://www.airbnb.com.br) | Tela "Hoje" operacional: o que acontece agora e o que pede ação |

## 5. Limites desta pesquisa e próximo passo

- Sem capturas reais: centrais de ajuda e páginas de produto descrevem funções, não layout. Próximo passo sugerido: coletar telas reais (App Store/Google Play, vídeos oficiais, Mobbin se houver acesso) do Fresha, Booksy, Trinks e GlossGenius para agenda do dia, checkout e reserva.
- Preços e comparativos BR vêm de blogs de concorrentes, não verificados.
- Funções citadas como "fora do MVP" são ideias, não pedidos de implementação.
