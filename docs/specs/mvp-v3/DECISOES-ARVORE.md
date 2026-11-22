---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Árvore de decisão dos desvios — 2026-11-03

Thyago pediu em 2026-11-03 que as decisões simples fossem resolvidas por uma árvore, deixando para ele só o que depende do critério dele. Tudo aqui é **decisão do orquestrador por regra, revisável por Thyago**, e não muda as decisões humanas já registradas. As mesmas escolhas estão na [página de desvios](https://claude.ai/artifact/5JFj2FT4FAM7XGEHW6XNvo), onde ele pode reverter qualquer item.

**Limite da evidência:** o status vem de busca no código, não da tela rodando. "Resolvido" significa que o elemento existe no código; a auditoria da jornada confirma o comportamento.

## A árvore

Cada item passa pelas perguntas em ordem e para no primeiro "sim".

| # | Pergunta | Resultado |
| --- | --- | --- |
| P1 | Já está igual ao lab no código? | **Resolvido**; a auditoria confirma na tela |
| P2 | Thyago já decidiu (Business-Rules, DECISIONS, PERGUNTAS)? | **Aplica** a decisão |
| P3 | Toca dinheiro, permissão, separação entre salões ou dado de cliente? | Regra escrita cobre: **a regra vence o lab**. Não cobre: **pergunta** |
| P4 | Sem isso alguma jornada trava, sem saída para o usuário? | **Implementa** o caminho mínimo |
| P5 | O lab mostra e o servidor consegue entregar? | **Volta ao lab** |
| P6 | O app faz diferente ou a mais que o lab? | Acessibilidade, proteção contra erro ou exigência do servidor: **aceito**. Só gosto do agente: **volta ao lab** |
| P7 | Sobrou custo recorrente, contrato com terceiro, preço ou posicionamento? | **Pergunta** |

## As 4 decisões abertas: respondidas por Thyago

Thyago respondeu na página de desvios em 2026-11-03, às 21:46–21:48. As respostas dele valem (P2). A árvore tinha indicado outro caminho em três delas, registrado aqui só como histórico.

| Decisão | Resposta de Thyago | A árvore indicava | Efeito |
| --- | --- | --- | --- |
| D-03 Recuperar senha | **A gestora redefine a senha da equipe no MVP**; recuperação sozinha fica para depois | Link por e-mail | Encerra D-03 no MVP |
| Vínculo Assistente | **Fora do MVP**: equipe só com comissionada e sublocada | Terceiro vínculo | A assistência continua no fechamento; desvio do lab aprovado |
| Gestão de adicionais | **Cadastros cria, edita e vincula** | Igual | A-02 |
| Primeiro nome em "Sua reserva" | **Mostrar só o primeiro nome** | Não mostrar | Ajusta o contrato BKG-SUMMARY e o teste dele |

**Lacuna deixada pela D-03:** a resposta cobre a equipe, não a própria gestora. Padrão adotado por P4: a senha da gestora é redefinida manualmente pelo responsável do sistema até existir recuperação sozinha.

## WhatsApp no piloto: respondida por Thyago

Pergunta: como a mensagem chega à cliente no piloto. Thyago escolheu em 2026-11-03: **WhatsApp oficial no piloto**, com envio automático desde o início. Isso muda o adiamento de 2026-11-03 só na parte do envio; as telas de Mensagens e Campanhas (`desk-14…20`, `gm-05`) seguem depois do MVP até nova decisão.

Motivo da pergunta: sem envio, a lista de espera prende o horário por 30 min (`bloqueiosEspera`) sem avisar ninguém; o código do perfil, a confirmação, o lembrete e o agradecimento não chegam (`WhatsAppGatewayMemoria` simula o envio).

**D-05, substituída em 2026-11-22: Evolution API** ([DEC-032](../../adr/DEC-032-WhatsApp-via-Evolution-API.md)); piloto começa com `wa.me`. Registro anterior: ~~respondida por Thyago em 2026-11-03: 360dialog~~ para o piloto, com adaptador trocável. Falta contratar a conta, confirmar a coexistência no Brasil e reconfirmar o preço.

## O que ficou para implementar

| ID | Trabalho | Desvios | Por quê |
| --- | --- | --- | --- |
| A-02 | Criar, editar e vincular adicionais em Cadastros | 045-7 | Thyago |
| A-03 | Gestora redefine a senha da equipe em Cadastros › Equipe; a troca encerra as sessões abertas | D-03 | Thyago |
| A-04 | Remarcar considera os adicionais da reserva (`minha-reserva.tsx:464` envia `adicionais: []`) | 049-3 | P4: horário curto demais volta como conflito |
| A-05 | Link curto em "Sua reserva", quando a cliente entra por ele | 049-2 | P5 |
| A-06 | Confete na confirmação | 048-8 | P5 |
| A-07 | "Aproveite a ida" filtra horários depois do primeiro serviço | 048-9 | P5 |
| A-09 | "Marcar de novo" não pede WhatsApp nem código | 049-7 | P3: BR-CLI-010 |
| A-10 | "Ajuda" do perfil da profissional abre aviso sem função | 046-4 | P4: botão sem saída |
| A-11 | "Ficou com o salão" vem do servidor, sem conta na tela (`aba-mes.tsx:64`) | 051-10 | P3: tela não calcula dinheiro |
| A-12 | Primeiro nome da cliente em "Sua reserva" | 049-2 | Thyago |
| A-13 | Adaptador Evolution API para o envio real (DEC-032); ativação depende da conta | — | Thyago |

**Antes de ir ao ar, sem bloquear o trabalho atual:** salão piloto (PILOT-SALON), hospedagem (ENVIRONMENT), preço (PRICE-TERMS), instância da Evolution API (DEC-032).

## Desvios item a item

Item `051-1` = desvio 1 do HANDOFF #051.

| Item | Pergunta | Resultado | Observação |
| --- | --- | --- | --- |
| 051-1 | P1 | Resolvido | `aba-repasses.tsx:83,95` |
| 051-2 | P1 | Resolvido | `aba-repasses.tsx:117` |
| 051-3 | P6 | Aceito | Sem o link, saldo zero fica sem extrato |
| 051-4 | P1 | Resolvido | "Copiar chave" |
| 051-5 | P6 | Aceito | Exigência do servidor; a mensagem cobre os dois casos |
| 051-6 | P1 | Resolvido | Rota `financeiro/movimentos` existe; auditoria confere o filtro por profissional |
| 051-7 | P3 | Aceito | Critério de aceite da spec vence o lab |
| 051-8 | P1 | Resolvido | Categoria em Despesas |
| 051-9 | P6 | Aceito | Evita lançar duas vezes |
| 051-10 | P3 | A fazer | A-11; o restante está resolvido |
| 051-11 | P6 | Aceito | Igual ao lab, com alternativa acessível |
| 050-1 | P1 | Resolvido | Tabela de pagamentos do dia |
| 050-2 | P1 | Resolvido | Cartão de gorjetas |
| 050-3 | P1 | Resolvido | "Despesas do dia" em todas as formas |
| 050-4 | P1 | Resolvido | Diferença vem do servidor; auditoria confere a digitação |
| 050-5 | P3 | Aceito | O servidor exige as cinco formas |
| 050-6 | P1 | Resolvido | "Fechar agora" no próprio painel |
| 050-7 | P1 | Resolvido | "Lançar" e "Por forma de pagamento" |
| 050-8 | P1 | Resolvido | Abas entregues |
| 049-1 | P1 | Resolvido | "Falar com o salão" |
| 049-2 | P2 + P5 | A fazer | Primeiro nome (A-12); link curto (A-05) |
| 049-3 | P4 | A fazer | A-04 |
| 049-4 | P6 | Aceito | Lista de espera vale para reserva nova |
| 049-5 | P6 | Aceito | Motivo é opcional (BR-AGE-017) |
| 049-6 | P6 | Aceito | Mensagem honesta para estado sem oferta |
| 049-7 | P3 | A fazer | A-09 |
| 048-1 | P1 | Resolvido | `proximoHorario` e especialidade |
| 048-2 | P1 | Resolvido | "agenda até" |
| 048-3 | P2 | Aceito | Instagram fora; endereço completo é exigência de dado |
| 048-4 | P6 | Aceito | Contrato sem preço variável |
| 048-5 | P1 | Resolvido | `grantPerfil` para cliente nova; cliente já cadastrada segue BR-CLI-008 |
| 048-6 | P3 | Aceito | O servidor exige o nome |
| 048-7 | P1 | Resolvido | Confirmação usa `/r/{codigo}`; código com 24 caracteres por segurança |
| 048-8 | P5 | A fazer | A-06 |
| 048-9 | P5 | A fazer | A-07; abrir no próximo horário livre fica aceito |
| 048-10 | P3 | Aceito | Confirmação usa o valor do recibo |
| 047-1 | P1 | Resolvido | "+ Adicionar" |
| 047-2 | P6 | Aceito | Gorjeta livre sem mudar regra |
| 047-3 | P3 | Aceito | O servidor distingue as formas |
| 047-4 | P3 | Aceito | Regras de UI-05 em uso; recepcionista sem divisão |
| 047-5 | P1 | Resolvido | `proximoRepasse` |
| 047-6 | P1 | Resolvido | "Já agendar o retorno" |
| 047-7 | P1 | Resolvido | O lab mostra igual: "Pix · gravada uma vez", sem data |
| 047-8 | P3 | Aceito | Prova do recibo para a gestora |
| 047-9 | P6 | Aceito | O servidor decide se pode |
| 046-1 | P2 | Aceito | Apelido decidido; sem campo não haveria link curto |
| 046-2 | P6 | Aceito | Mês com 29+ dias |
| 046-3 | P6 | Aceito | Proteção para resposta sem o dado |
| 046-4 | P4 | A fazer | A-10; "Horários de trabalho" só informativo fica aceito |
| 045-1 | P2 | Aplicado | Decisão de 2026-10-30 |
| 045-2 | P2 | Aceito | Thyago: Assistente fora do MVP |
| 045-3 | P1 | Resolvido | "Vence todo dia" |
| 045-4 | P6 | Aceito | Sem o campo, a lista não teria o dado |
| 045-5 | P2 | Aceito | Decisão de vencimento de 2026-10-30 |
| 045-6 | P2 | Aceito | Login por e-mail no MVP |
| 045-7 | P4 | A fazer | A-02 |
| 045-8 | P1 | Resolvido | "Reativar" |
| 045-9 | P6 | Aceito | Igual ao lab |
| 045-10 | P6 | Aceito | Limite do servidor |
| 045-11 | P6 | Aceito | Evita duplicar cadastro |
| 044-1 | P2 | Aceito | Fuso saiu de Configurações em 2026-10-30 |
| 044-2 | P2 | Aceito | Login por e-mail no MVP |
| 044-3 | P1 | Resolvido | `convidadoPor` |
| 044-4 | P1 | Resolvido | "Hoje você tem" |
| 044-5 | P6 | Aceito | Retomar sem duplicar |
| 044-6 | P1 | Resolvido | Marca local removida; auditoria confere a volta ao assistente |
| 044-7 | P6 | Aceito | Até o WhatsApp entrar |
| 043-1 | P6 | Aceito | Necessário para hora própria |
| 043-2 | P6 | Aceito | Limite do modelo |
| 043-3 | P6 | Aceito | Contrato sem edição |
| 043-4 | P1 | Resolvido | Não aparece mais no Início; auditoria confirma |
| 042-1 | P1 | Resolvido | `serieSemanal` |
| 042-2 | P1 | Resolvido | Apelido |
| 042-3 | P1 | Resolvido | Especialidade e escala |
| 042-4 | P6 | Aceito | Recuperação continua no Início |
| 042-5 | P2 | Aceito | Lab marca como depois do MVP |
| 042-6 | P6 | Aceito | Acessibilidade |
| 038-1 | P2 | Auditoria | Thyago pediu cores iguais ao lab; conferir o degradê |
| 038-2 | P2 | Auditoria | Thyago pediu cores iguais ao lab; conferir os tokens `action` |
| 038-3 | P1 | Resolvido | "Não confirmou" |
| 038-4 | P1 | Resolvido | WhatsApp e Instagram do salão |
| 038-5 | P1 | Resolvido | Hora própria e "Efeito na agenda online" |
