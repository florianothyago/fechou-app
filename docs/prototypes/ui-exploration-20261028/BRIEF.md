# Fechou — protótipos de experiência, rodada 1

Pedido de Thyago em2026-10-28: usar Claude Code para prototipar alternativas de telas e avaliar UI/UX antes de implementar no aplicativo. Direção de acesso escolhida nesta conversa: Supabase Auth + Resend, sem migração executada nem plano pago contratado. Política de revogação/migração e configuração real permanecem pendentes.

## Escopo desta rodada

Recorte inicial assumido a partir da prioridade declarada para a profissional: agenda do dia e fechamento do próprio atendimento. Pergunta opcional sobre primeiro recorte enviada; coordenador repassa eventual correção. Contextualizar o que a gestora acompanha, mas não desenhar um sistema administrativo inteiro nesta fatia.

Produzir duas alternativas clicáveis de hierarquia/navegação para o MESMO cenário. Não gerar apenas dois temas de cor:
- A: próxima ação/atendimento em destaque; profissional identifica rapidamente o que fazer agora.
- B: linha do dia/agenda cronológica; profissional varre horários e entra em detalhes com poucos passos.

Explorar diferenças de fluxo com equilíbrio: simplificar acesso ao atendimento, entender serviço/adicionais/horário, iniciar fluxo de fechamento, conferir forma de pagamento/gorjeta/resumo e visualizar recibo ou recuperação após interrupção simulada.

Preferência visual anterior registrada: base monocromática; preservar reconhecimento do Fechou e evitar introduzir nova cor dominante. Isso orienta a exploração, não significa que uma destas alternativas já esteja aprovada. Cores de estado devem ser discretas e acompanhadas por texto/ícones. Sem marketing genérico, gráficos decorativos ou dashboard de métricas que esconda a agenda.

## Dados e limites de produto

Dados inteiramente fictícios. Profissional vê a própria agenda e saldo; gestora acompanha operação conforme regras existentes. Cliente pública continua sem criar conta. Login/convite/recuperação serão elaborados em rodada própria se não forem o recorte escolhido.

Não inventar novas permissões de desconto, taxa, fornecedora, cancelamento ou bloqueio. Na interface profissional, recursos de distribuição administrativos não devem aparecer como liberados. Matriz financeira demonstrativa deve usar valores explícitos já comprovados no app ou um cenário simples com produto do salão; sem criar um motor novo de comissão no protótipo.

Separar no material: comportamento já existente no app, proposta de UX e questão pendente. Protótipo não prova persistência, autorização, segurança ou operação real.

## Entregáveis e ownership exclusivo

Escrever somente nesta pasta: `docs/prototypes/ui-exploration-20261028/`.

- `index.html`, CSS e JS locais, sem dependências novas/CDN, duas alternativas selecionáveis.
- Fluxos clicáveis de agenda → atendimento → fechamento → confirmação/recibo; demonstração clara de erro/estado incerto com retomada simulada. Identificação discreta de protótipo/dados fictícios.
- `DESIGN-NOTES.md`: hipótese de cada alternativa, por que difere, caminho da tarefa, trade-offs, decisões a pedir a Thyago, componentes reutilizáveis e correspondência com features atuais. Desenho é proposta, não autorização de implementação.
- Verificação no navegador desktop e mobile360/390, reflow320 sem rolagem horizontal; screenshot sanitizado por alternativa se ferramenta disponível e reporte exato dos estados testados.

Não editar src/, schema, package/lock, .env, autenticação, regras, CI, AGENTS/CLAUDE ou documentos globais. Não fazer commit/merge/push/deploy, instalar pacotes, acessar banco, contas reais, enviar e-mails ou chamar APIs reais do app. Não parar o servidor3101. Coordenador cuida do servidor estático de visualização, da revisão e de qualquer atualização global.

## Leitura mínima

AGENTS.md (já fornecido pelo checkout); topo STATE/HANDOFF; resumo do inventário `docs/archive/execution-2026-11-05/REFACTOR-AND-JOURNEYS-2026-10-28.md` seções2,3,4; spec `docs/specs/mvp-v3/ui/UI-04-PORTAL-PROFISSIONAL.md`; `UI-05-FECHAMENTO-COMPARTILHADO.md`; consultar `src/app/profissional/page.tsx` e `src/features/fechamento/closing-flow.tsx` apenas para comportamento existente. Não carregar o repositório/Brain inteiro nem iniciar agentes adicionais.

## Critérios de comparação para Thyago

1. Identificar próximo atendimento e iniciar a tarefa sem procurar por menus.
2. Entender o que foi reservado/executado e o valor informado.
3. Distinguir confirmação gravada, erro e operação de resultado incerto.
4. Encontrar saldo/histórico sem desviar o foco da agenda.
5. Operar com polegar, texto legível, foco/teclado e ações coerentes.

Perguntas de pesquisa, não metas validadas: qual caminho é mais fácil de explicar e qual exige menos procura? Em que ponto a profissional precisaria chamar a gestora? O que confunde no fechamento? O refinamento visual final segue a alternativa e o fluxo escolhidos.
