---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Datas e fuso do salão: `@date-fns/tz` + `src/shared/civil-time`

Versões: **date-fns 4.4.0**, **@date-fns/tz 1.5.0**. Documentação: https://github.com/date-fns/tz. Regra de produto: **BR-AGE-013** (cada salão tem seu fuso IANA; padrão `America/Sao_Paulo`; salões antigos podem estar sem fuso até a gestora confirmar).

## Regras

1. **Toda conversão de data passa por `src/shared/civil-time`** (servidor e cliente): `toCivilDate`, `toCivilDateTime`, `civilDateTimeToInstant`, `instantToCivilDate(Time)`, `civilDayBounds`, `civilMonthBounds`, `toIanaTimeZone`. Não usar `new Date(y, m, d)`, `getHours()`, `toLocaleDateString()` sem fuso, nem `Date` do navegador para decidir dia.
2. **Dois tipos de tempo:** *civil* (`CivilDate` `YYYY-MM-DD`, `CivilDateTime` `YYYY-MM-DDTHH:mm`) para agenda, caixa e "hoje"; *instante* (ISO UTC) para eventos, leases, expiração e `ocorridoEm`. Durações físicas (lease, 30 min da lista de espera) usam instantes.
3. **Salão sem fuso** (`timeZone` nulo): o servidor mantém a convenção legada (wall-clock em UTC) e a prontidão mostra a pendência `TIME_ZONE`; a tela não "chuta" o fuso do navegador.
4. **Formatação para exibição** com `@date-fns/tz`: `format(new TZDate(instant, tz), "EEE, d 'de' MMM · HH:mm", { locale: ptBR })`. Use `TZDate` só para exibir; o dado trafega como civil ou ISO.
5. **Viradas de horário de verão** existem no histórico brasileiro: cálculo de dia/semana sempre por `civilDayBounds` (semiaberto `[início, fim)`), nunca somando 24 h.
6. **DTOs** devolvem `dataHoraCivil` + `timeZone` quando o cliente precisa exibir; o cliente não reconverte o que já veio civil.
