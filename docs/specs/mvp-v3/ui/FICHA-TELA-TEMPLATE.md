---
lifecycle: reference
---

# Ficha de tela — modelo

> **Objetivo deste documento:** definir o que precisa estar decidido e comprovado para uma tela estar pronta ([DEC-031](../../../adr/DEC-031-Metodo-de-Telas-Catraca-Ficha-e-Prova.md)). Copie para `fichas/<id-da-tela>.md`.

```markdown
---
id: <desk-21-financeiro-visao-geral>
rota: </financeiro>
arquivos: [<src/features/...>]
lifecycle: active
status: rascunho | pronta | aceita
---

# <Nome da tela>

## Referência
- Captura do lab: `docs/prototypes/ui-exploration-20261028/shots/<id>.jpg` (390 px celular / 1180 px computador)
- Regras: <BR-..., RF-...>  Contrato: <API-CONTRACTS § ...>

## Papéis
| Papel | Vê | Não vê |
| --- | --- | --- |

## Estados (marcar os que existem nesta tela)
| Estado | Texto/ação | Prova (teste ou captura) |
| --- | --- | --- |
| carregando | | |
| vazio | | |
| erro de leitura + tentar de novo | | |
| desatualizado | | |
| enviando / resultado incerto | | |
| sucesso | | |

## Desvios do lab (aprovação obrigatória)
| O que muda | Por quê (melhor em quê) | Antes/depois | Aprovado por/data |
| --- | --- | --- | --- |

## Pronta quando
- [ ] `npm run test:ui` sem aumento; arquivos da tela ≤ 400 linhas ou divisão registrada
- [ ] Só tokens da escala/cores/raios, exceto desvios aprovados acima
- [ ] Teste de componente dos estados marcados
- [ ] Captura 320/390/1180 comparada ao lab; axe sem crítico/sério
- [ ] Teclado: ordem, foco visível, Esc fecha folha/painel e devolve foco
```
