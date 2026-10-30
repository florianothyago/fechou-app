# Perguntas abertas dos executores

Formato: data — pacote — pergunta — o que assumiu / parou.


- 2026-10-30 — M3.BE-STORAGE — D-06 continua aberta; nenhuma conta/chave real usada. Porta injetável e adaptador em memória entregues em `43aafa2`; adaptador Supabase pendente.
- 2026-10-30 — M3.BE-PUBLICO — Detalhes menores decididos: grant de perfil dura 30 min; link pessoal, 30 dias, revogável no banco; códigos duram 10 min, até 5 tentativas e 3 solicitações por número/salão em 10 min. Código só em caixa de saída `PREPARADA_TESTE`, sem envio real (M7). `contatoSalao` é a URL pública do salão, pois o schema não tem telefone de contato do salão. Cuidados enviados substituem os cuidados ativos, com remoção lógica e consentimento registrado.
- 2026-10-30 — FID-02 — Fuso horário e o texto "Como chegar" não aparecem na tela Salão do lab. Tirar da tela (fuso fica só no primeiro acesso; "como chegar" vira o endereço com link de mapa) ou manter em outra seção? — **Respondida por Thyago (2026-10-30): tirar os dois da tela Salão.** Fuso fica só no primeiro acesso; "como chegar" para a cliente vira o endereço com link de mapa.
- 2026-10-30 — Codex B — Caixa: repasse não guarda a forma de saída (gaveta/PIX); como classificar? — aguardando Thyago.
- 2026-10-30 — Codex B — Vencimento do repasse: qual a âncora quinzenal/mensal e a hora padrão quando omitida? Hoje Ganhos devolve erro explícito quando há regra cadastrada. — aguardando Thyago.
- 2026-10-30 — FID-02.BE — Item 2 não define a rota HTTP para confirmação pela cliente. Sugestão enviada: `POST /api/agenda/[id]/confirmar-link`, Bearer do agendamento. Caso de uso público pronto, rota interna G/Rc pronta; aguardando resposta apenas para expor a rota pública. Demais itens seguem. Detalhes menores: evento `agendamento.confirmado` separado para não disparar mensagem de remarcação; avisos manuais de ausência são IDs de agendamentos no JSON `avisados`, deduplicados; datas inicial e final são inclusivas. Migração aditiva criada, sem aplicação em banco nesta sessão.
