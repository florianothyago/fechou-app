---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-11 — Interações consistentes e acessíveis

Estado: especificado; defeitos visuais ainda exigem inspeção em navegador. Prioridade: transversal.
Dependências: nenhuma para componentes; validar em IMP-03..09.

## Base e escolha

Código tem `alert/confirm`, mensagens temporárias, formulários duplicados e componentes recentes com `role=alert/status`. Isso orienta avaliação, mas não comprova sozinho violação WCAG/contraste ou falha de teclado.
Alternativas: redesenho integral ou correção dos componentes usados nas jornadas. Recomendação: intervenções localizadas com evidência de uso, preservando identidade visual.

## Contrato

- Estados de formulário: rascunho, validação, enviando, sucesso, erro, resultado incerto. Erros financeiros têm texto persistente; toast pode complementar, não ser única evidência.
- Labels programáticos, descrição de erro associada ao campo, resumo/foco no primeiro inválido, `aria-live` adequado e texto além de cor. Ícones acionáveis têm nome acessível.
- Dialogs gerenciam foco, Escape e retorno ao acionador; saída de operação incerta não apaga comando pendente. Teclado percorre ordem lógica sem armadilha. Tabs com papéis/teclas e estado coerentes.
- Ações irreversíveis indicam alvo/valor/consequência antes de confirmar. Repasses mostram beneficiário, saldo anterior, valor e restante. Cancelar/voltar preserva rascunho seguro.
- Tratar vazio com próxima ação possível, indisponibilidade com retry e ausência de permissão com explicação. Cadastros/configuração devem ser encontráveis na navegação, sem exigir URL conhecida.
- Critério alvo WCAG 2.2 AA nas superfícies alteradas: foco visível/não encoberto, contraste aplicável, zoom/reflow, tamanho mínimo de alvos 24 CSS px ou espaçamento/exceção prevista. Adotar 44px como preferência de toque para ações principais, sem confundir com obrigação geral AA.
- Validar 360px e desktop, zoom de 200% e reflow equivalente a 320 CSS px; bottom nav/dialog não cobre confirmação, erro ou campo focado. Respeitar reduced-motion nas animações alteradas.
- Reusar componentes e schemas de inputs; moeda pt-BR aceita representação documentada e mostra erro em valor ambíguo; não alterar regra do domínio para satisfazer máscara.

## Aceite

- AC-11.1: cadastro, reserva, fechamento e repasse concluídos por teclado; foco e feedback corretos em sucesso/erro.
- AC-11.2: inspeção automatizada sem violações críticas/sérias nas telas críticas + verificação manual de foco/leitura/contraste/reflow. Automação não comprova conformidade total.
- AC-11.3: principal ação, mensagens e valor final visíveis em mobile/zoom; nenhum sucesso dependente só de aviso de dois segundos.
- AC-11.4: teste moderado proposto com gestora/profissional representativas mede conclusão sem auxílio, tempo e erros; até realizá-lo, benefício de usabilidade permanece hipótese.

Read: telas/componentes da jornada e Technical-Guidelines. Write: componentes compartilhados, formulários e estilos locais, testes de comportamento/E2E. Sem redesign global/token de marca novo por esta spec. Reversão por componente, preservando labels/segurança; snapshots visuais são complemento, não único aceite.
