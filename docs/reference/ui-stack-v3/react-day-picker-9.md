---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../execution/WORK-QUEUE.json).

# Cartão — Calendário: react-day-picker 9 (`ui/calendar`)

Versão instalada: **react-day-picker 9.14.0**, com `date-fns 4.4.0`. Wrapper shadcn em `src/components/ui/calendar.tsx`: **compor e reestilizar, não trocar de biblioteca**. Documentação: https://daypicker.dev. Referências visuais: `cli-06-quando` (semana), `cli-07-quando-mes` (mês), `cli-16-dia-lotado`, `pro-08-agenda`, `desk-10-agenda-semana`; calendário compartilhado do lab em `lab/v3-cal.js` (`View`, `Picker`, `slotsOf`/`freeOf`/`lvOf`/`nextFree`).

## Regras

1. **Disponibilidade vem do servidor**, nunca calculada na tela: `GET /api/agenda/disponibilidade?mes=YYYY-MM` devolve `nivel` por dia (`livre`, `pouco`, `lotado`, `fechado`). O calendário só pinta e habilita.
2. **Modificadores do v9** para os níveis: `modifiers={{ livre, pouco, lotado, fechado }}` + `modifiersClassNames` com tokens (ponto roxo = livre, ponto âmbar = pouco, sem ponto = lotado, apagado = fechado). Cor nunca é a única pista: `aria-label` do dia diz o nível.
3. **Desabilitar** com `disabled` (matchers): antes de hoje + antecedência, depois da janela (`janelaReservaDias`), dias `fechado`. Dia `lotado` fica **clicável só quando há lista de espera** (`listaEsperaAtiva`), abrindo a folha de espera (BR-AGE-016).
4. **Datas civis do salão:** o valor do calendário é `CivilDate` (`YYYY-MM-DD`) no fuso do salão (ver [date-fns-tz](date-fns-tz.md)). Converter `Date` do picker ↔ `CivilDate` num único helper; nunca usar o fuso do navegador para decidir "hoje".
5. **Semana ↔ mês** é estado da tela (segmentado), não dois componentes diferentes: semana = faixa de 7 dias com horários; mês = grade com níveis. "Próximo horário livre" é um atalho que pula para o dia e o horário devolvidos pelo servidor.
6. **v9 mudou nomes** em relação ao v8: `mode="single"` + `selected`/`onSelect`; classes por `classNames` com chaves `day`, `day_button`, `selected`, `today`, `outside`, `disabled`, `weekday`, `month_caption`; `components={{ DayButton }}` para customizar o botão (o wrapper já faz). Localização: `locale={ptBR}` de `react-day-picker/locale` e `weekStartsOn={0}` (domingo, como o lab).
7. **Acessibilidade:** setas navegam dias, PageUp/PageDown trocam o mês (nativo do v9); o mês visível é anunciado; alvos ≥ 44 px no celular.
