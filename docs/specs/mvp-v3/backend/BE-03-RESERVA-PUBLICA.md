---
id: BE-03
status: specified
date: 2026-10-29
marco: M3
executor: codex-gpt-terra-6.1-alto
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# BE-03 — Vitrine, reserva pública e "minha reserva"

Resultado: a cliente reserva pela vitrine com fotos, vê o mês com disponibilidade, completa o perfil com consentimento, gere a reserva pelo link (remarcar, segurar cancelamento, limite de 24 h), entra na lista de espera e usa o link "marcar de novo". Regras comuns em [_COMUM](_COMUM.md).

## Pacote de contexto
[catalogo](../../../modules/catalogo.md), [clientes](../../../modules/clientes.md) e [agenda](../../../modules/agenda.md) § Extensão v3; [DEC-029](../../../adr/DEC-029-Storage-de-Fotos-e-Email-Resend-Antecipados.md); [Business-Rules](../../../product/Business-Rules.md) `BR-CAD-006`, `BR-CLI-006..008/010`, `BR-AGE-011/014/016/017`; [API-CONTRACTS](../API-CONTRACTS.md) § Reserva pública e BKG-SUMMARY; rotas públicas atuais em `src/app/api/agendar/`.

## Tarefas e aceite

1. **M3.BE-VITRINE — fotos, habilitações e vitrine:** `ServicoFoto`, `ProfissionalServico`, `categoria`; porta `ArmazenamentoDeFotos` com adaptador em memória; `/api/servicos/[id]/fotos`, `/api/profissionais/[id]/servicos`, `/api/vitrine/[slug]`, `disponibilidade?mes=`. AC: 4ª foto recusada; serviço sem foto aparece na vitrine com a cor da categoria (Thyago, 2026-10-30); "Com quem" lista só habilitadas; mês respeita janela, antecedência, feriados e fuso.
2. **M3.BE-STORAGE — adaptador Supabase Storage** (`requiresDecisions: D-06`, ambiente local de teste do Thyago). AC: `DEC-029` § 2.1; chave só no servidor.
3. **M3.BE-PUBLICO — verificação, perfil e minha reserva:** `/verificacao`, `/perfil` (cuidados exigem consentimento), `resumo-publico` ampliado, `ofertas-cancelamento`, `cancelar-link`, `/api/marcar-de-novo/[token]`. AC: sem verificação nenhum dado salvo aparece; cancelamento < 24 h `409 FORA_DO_PRAZO_LINK`; até 3 ofertas com a mesma profissional; link pessoal alheio/expirado recusado; rate limit no código (`DEC-006`).
4. **M3.BE-ESPERA — lista de espera:** `ListaEspera`, entrada pela reserva, `ProcessarVagaListaEsperaUseCase` reagindo a cancelamento/remarcação, prazo de 30 min, evento `lista-espera.vaga`. AC: ordem preservada; prazo vencido passa à próxima; respeita janela e antecedência.

## Testes focais
Casos de uso de `catalogo`, `clientes` e `agenda` novos; rotas públicas com grant inválido/expirado/de outro salão.

## Não escopo
Envio da mensagem de vaga e do código de verificação por WhatsApp real (M7; até lá, outbox + `wa.me`/e-mail de teste).
