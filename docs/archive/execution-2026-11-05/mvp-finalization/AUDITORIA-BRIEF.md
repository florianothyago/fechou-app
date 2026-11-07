---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# Auditoria da jornada do Fechou — instruções comuns

Pedido de Thyago (2026-11-03): analisar telas e toda a jornada em todos os logins, verificar se a lógica de cada etapa e processo está correta e listar o que modificar conforme critérios de aceite e protótipo, com a máxima fidelidade. Você audita e relata. **Não altere código, testes, docs nem seed. Sem commit.**

## Onde
- Repositório: /Users/thyago/Documents/Projects/Fechou/app (branch codex/v3-stream). Next.js 16: em dúvida de API, node_modules/next/dist/docs/.
- App rodando: http://127.0.0.1:3000 (não suba outro servidor). Só use a porta 3000.
- Banco: Postgres local em 127.0.0.1:55434, credenciais em .env.development.local. SQL só leitura, para conferir dinheiro. **Nunca use o .env nem qualquer Supabase.** Nada de envio externo.
- Contas (senha Demo1234!): demo@fechou.local (gestora), recepcao@fechou.local, bruna@fechou.local, camila@fechou.local, dani@fechou.local (sublocada). Link público: /studio-exemplo/agendar. Mais em docs/prototypes/ui-exploration-20261028/app-shots/ACESSOS-DEMO.md.
- Navegador: Playwright instalado (node_modules/.bin/playwright, chromium). Escreva scripts em o scratchpad da sessão/ e rode com NODE_PATH apontando para node_modules do app. Dirija a tela de verdade: clique, preencha, recarregue, volte. Viewport celular 390x844, computador 1440x900; teste também 320 de largura nas telas de celular. Guarde capturas em /Users/thyago/Documents/Projects/Fechou/auditoria-20261104/capturas/<frente>/.

## Fontes de critério, em ordem
1. docs/specs/mvp-v3/DECISIONS.md e DECISOES-ARVORE.md (decisões já tomadas; **não reabra**, e nada do que está lá como Aceito é achado).
2. docs/product/Business-Rules.md (BR-*, seções 1.x valem sobre o snapshot da seção 3).
3. Critérios de aceite: docs/specs/mvp-v3/ui/UI-0X-*.md (AC e seção v3), API-CONTRACTS.md, TRACEABILITY.md.
4. Lab: docs/prototypes/ui-exploration-20261028/INVENTORY-V3.md, capturas em shots/, código em lab/v3-*.js, padrões em PATTERNS.md. Fidelidade é a regra: a tela segue a captura; nomes e números diferem porque vêm do seed (compare estrutura, textos fixos, elementos e comportamento).

## Fora do escopo
Telas de Mensagens e Campanhas (desk-14…20, gm-05) e envio real de WhatsApp: decisão de Thyago, entram depois com a 360dialog. Mas relate quando algo **dentro** do escopo depender disso e quebrar. Hospedagem, preço, Supabase real.

## O que procurar
- Lógica: cada etapa leva à próxima? Estado muda certo no servidor e nas outras telas (recarregue e confira em outro login)? Becos sem saída, botões sem efeito, dados que não atualizam, mensagens falsas de sucesso.
- Dinheiro: somas conferidas em centavos (SQL), gorjeta 100% da executora, BR-FIN-010 (profissional só vê a parte dela), sublocada, estorno, caixa.
- Permissão: o que cada papel vê e faz, pela tela e pela API direta. Dado de saúde (BR-CLI-007), BR-CLI-008.
- Casos de borda: dia sem dados, erro de rede, repetir ação, voltar no navegador, concorrência óbvia, salão recém-criado.
- Fidelidade: captura do lab × tela real, tela por tela da sua frente.

## Convivência
Outras 3 frentes usam o mesmo banco ao mesmo tempo. Não rode seed, não redefina senhas de terceiros, não altere configurações do salão sem devolver o valor original. Mexa só nos atendimentos da sua frente. Diferença de dado causada por outra frente não é achado: confirme antes.

## Entrega
Escreva em /Users/thyago/Documents/Projects/Fechou/auditoria-20261104/achados-<frente>.md (português simples) e responda só com o caminho e a contagem por gravidade. Cada achado:
```
### <FRENTE>-<n> · <título curto>
- Gravidade: BLOQUEIA (impede o piloto, perde dinheiro/dado, falha de permissão) | LOGICA (regra errada ou fluxo quebrado) | FIDELIDADE (diferente do lab) | ACABAMENTO
- Login e tela: <papel> · <captura do lab>
- Como reproduzir: passos curtos
- Acontece / deveria: o que vê e o que deveria, citando BR-*, AC-* ou captura
- Evidência: captura, arquivo:linha ou SQL
- Critério de aceite da correção: uma frase verificável
- Decisão: "Correção clara" ou "Precisa de Thyago" com a pergunta
```
Só relate o que reproduziu ou comprovou no código; marque como NÃO VERIFICADO o que não conseguiu testar, em lista separada no fim. Antes de terminar, inclua a lista de telas da sua frente com OK ou o achado ligado. Sem elogios nem resumos longos.

> **Custo (2026-11-04):** este brief gerou 4 agentes pesados sem nenhum relatório. Use só depois do script de auditoria e dentro de `DISPATCH.md` § Economia de tokens, regra 12.
