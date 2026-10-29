// Fechou · lab v3 — calendário compartilhado (semana ↔ mês) e modelo de datas/horários de exemplo.
// Usado pela reserva da cliente (v3-cli) e por "Marcar horário" da profissional e da gestora (v3-novo).
// Cada tela passa o próprio estado ({ day, wk, cv, cm, slot, gone, anim }) e um prefixo de ação.
(() => {
  const { S, ic, toast, render, ACTS } = window.F3;
  // datas: c.day é o deslocamento em dias a partir de hoje (0 = qua 28 out 2026). A agenda fica aberta por JANELA dias,
  // valor que a gestora define em Configurações (BR-AGE-011).
  const JANELA = 60;
  const dOf = o => new Date(2026, 9, 28 + o);
  const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MESL = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const wdOf = o => o === 0 ? "Hoje" : o === 1 ? "Amanhã" : WD[dOf(o).getDay()];
  const dayLbl = o => `${wdOf(o)}, ${dOf(o).getDate()} ${MES[dOf(o).getMonth()]}`;
  // horários livres de exemplo: os primeiros dias são fixos; o resto é gerado com mais vagas quanto mais longe
  const FIX = { 0: [["Tarde", ["14:15", "16:15", "16:30", "17:00"]]], 1: [["Manhã", ["09:00", "09:45", "10:30", "11:15"]], ["Tarde", ["13:30", "14:15", "15:00", "16:30", "17:15"]]], 2: [["Manhã", ["10:30", "11:15"]], ["Tarde", ["15:45", "16:30"]]], 3: [["Manhã", ["09:00", "10:00"]]] };
  const MAN = ["09:00", "09:45", "10:30", "11:15"], TAR = ["13:30", "14:15", "15:00", "15:45", "16:30", "17:15"];
  const rnd = (o, k) => ((Math.sin(o * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const SLOTS = Array.from({ length: JANELA }, (_, o) => {
    if (FIX[o]) return FIX[o];
    const w = dOf(o).getDay();
    if (w === 0 || w === 1) return null; // fechado domingo e segunda (Ter a Sáb · 9h às 19h)
    if (o < 30 && rnd(o, 99) < .14) return []; // lotado
    const busy = Math.max(.2, .78 - o * .012);
    return [["Manhã", MAN], ["Tarde", w === 6 ? TAR.slice(0, 2) : TAR]].map(([g, l], j) => [g, l.filter((h, k) => rnd(o, k + j * 10) > busy)]).filter(([, l]) => l.length);
  });
  const slotsOf = o => SLOTS[o] ?? null; // null = fechado
  const freeOf = (o, gone = []) => (slotsOf(o) || []).reduce((t, [, l]) => t + l.filter(h => !gone.includes(o + h)).length, 0);
  // off = fechado · full = lotado · few = até 3 livres · many = 4 ou mais
  const lvOf = (o, gone) => !SLOTS[o] ? "off" : !freeOf(o, gone) ? "full" : freeOf(o, gone) <= 3 ? "few" : "many";
  const nextFree = (gone = []) => { const o = SLOTS.findIndex((_, i) => freeOf(i, gone) > 0); return o < 0 ? null : [o, slotsOf(o).flatMap(([, l]) => l).find(h => !gone.includes(o + h))]; };
  const wkOf = o => o - dOf(o).getDay();
  const mOff = o => { const d = dOf(o), t = dOf(0); return (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth(); };
  const st0 = (day = 1) => ({ day, wk: wkOf(day), cv: "week", cm: 0, slot: null, gone: [], anim: null });

  // ações do calendário com prefixo próprio: <p>-day, <p>-cv, <p>-nav, <p>-slot, <p>-next-free
  const acts = (p, get) => {
    ACTS[`${p}-day`] = (t, { v }) => { const c = get(); c.day = +v; c.slot = null; c.wk = wkOf(c.day); if (c.cv === "month") { c.cv = "week"; c.anim = "fade"; } render(); };
    // tocar no nome do mês expande o mês inteiro no próprio cartão
    ACTS[`${p}-cv`] = () => { const c = get(); c.cv = c.cv === "month" ? "week" : "month"; c.cm = mOff(c.cv === "month" ? c.day : 0); c.anim = "fade"; render(); };
    ACTS[`${p}-nav`] = (t, { v }) => { const c = get(), d = +v;
      if (c.cv === "month") c.cm = Math.max(0, Math.min(mOff(JANELA - 1), c.cm + d));
      else c.wk = Math.max(wkOf(0), Math.min(wkOf(JANELA - 1), c.wk + d * 7));
      c.anim = d > 0 ? "left" : "right"; render(); };
    ACTS[`${p}-slot`] = (t, { v }) => { get().slot = v; render(); };
    ACTS[`${p}-next-free`] = () => { const c = get(), n = nextFree(c.gone); if (!n) { toast("Nenhum horário livre na agenda aberta"); return; }
      [c.day, c.slot] = n; c.wk = wkOf(c.day); c.cv = "week"; render(); };
  };

  const LV = { many: "muitos horários", few: "poucos horários", full: "lotado", off: "fechado" };
  const chev = r => ic("chevR", 18, 2.2).replace("<svg", `<svg style="transform:rotate(${r}deg)"`);
  const View = (c, p, opt = {}) => {
    const month = c.cv === "month", anim = c.anim, t = dOf(0), fim = dOf(JANELA - 1);
    c.anim = null;
    let cells, label, prev, next;
    if (month) {
      const first = new Date(t.getFullYear(), t.getMonth() + c.cm, 1), o0 = Math.round((first - t) / 864e5), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: n }, (_, i) => o0 + i)];
      label = `${MESL[first.getMonth()]} ${first.getFullYear()}`; prev = c.cm > 0; next = c.cm < mOff(JANELA - 1);
    } else {
      cells = Array.from({ length: 7 }, (_, i) => c.wk + i);
      const m = dOf(c.wk + 3); label = `${MESL[m.getMonth()]} ${m.getFullYear()}`; prev = c.wk > wkOf(0); next = c.wk < wkOf(JANELA - 1);
    }
    const cell = o => { if (o === null) return "<span></span>";
      const out = o < 0 || o >= JANELA, lv = out ? "out" : lvOf(o, c.gone), d = dOf(o);
      return `<button class="cd3 l-${lv} ${o === 0 ? "today" : ""}" data-act="${p}-day" data-v="${o}" aria-pressed="${c.day === o}" ${out || lv === "off" || (lv === "full" && !opt.wait) ? "disabled" : ""} aria-label="${d.getDate()} de ${MESL[d.getMonth()].toLowerCase()}, ${out ? "fora da agenda aberta" : LV[lv]}"><b>${d.getDate()}</b><i></i></button>`; };
    return `<div class="tile calx">
      <div class="calx-h"><button class="calx-m" data-act="${p}-cv" aria-expanded="${month}">${label}${chev(month ? -90 : 90)}</button>
        <div class="calx-nav"><button data-act="${p}-nav" data-v="-1" aria-label="${month ? "Mês anterior" : "Semana anterior"}" ${prev ? "" : "disabled"}>${chev(180)}</button><button data-act="${p}-nav" data-v="1" aria-label="${month ? "Próximo mês" : "Próxima semana"}" ${next ? "" : "disabled"}>${chev(0)}</button></div></div>
      <div class="calx-wk">${["D", "S", "T", "Q", "Q", "S", "S"].map(x => `<span>${x}</span>`).join("")}</div>
      <div class="calx-g ${anim ? "a-" + anim : ""}">${cells.map(cell).join("")}</div>
      ${month ? `<div class="calx-f"><span><i class="l-many"></i>muitos horários</span><span><i class="l-few"></i>poucos</span><span class="end">agenda até ${fim.getDate()} ${MES[fim.getMonth()]}</span></div>` : ""}
    </div>`;
  };
  // atalho "Próximo horário livre" + calendário + horários do dia, igual em todas as telas que marcam horário
  const Picker = (c, p, extra = [], opt = {}) => {
    const lv = lvOf(c.day, c.gone), nf = nextFree(c.gone), n = freeOf(c.day, c.gone);
    let groups = (slotsOf(c.day) || []).map(([g, l]) => [g, [...l]]);
    // encaixe aberto pela agenda: horário fora da grade de exemplo entra no grupo certo
    for (const h of extra) { const g = +h.slice(0, 2) < 12 ? "Manhã" : "Tarde"; let row = groups.find(([x]) => x === g); if (!row) groups.push(row = [g, []]); if (!row[1].includes(h)) row[1] = [...row[1], h].sort(); }
    groups = groups.sort((a, b) => a[0] === "Manhã" ? -1 : b[0] === "Manhã" ? 1 : 0);
    return `${nf ? `<button class="tile nxt3" data-act="${p}-next-free" aria-pressed="${c.day === nf[0] && c.slot === nf[1]}"><span class="bi">${ic("bolt", 16, 2.2)}</span><span class="grow"><small>Próximo horário livre</small><b>${dayLbl(nf[0])} · ${nf[1]}</b></span>${ic("chevR", 16, 2)}</button>` : ""}
      ${View(c, p, opt)}
      <div class="sh3d"><b>${dayLbl(c.day)}</b><span>${n ? `${n} horário${n > 1 ? "s" : ""} livre${n > 1 ? "s" : ""}` : ""}</span></div>
      ${groups.length ? groups.map(([g, list]) => `<div class="dayh">${g}</div><div class="slots3">${list.map(h => `<button class="tile ${c.gone.includes(c.day + h) ? "gone" : ""}" data-act="${p}-slot" data-v="${h}" aria-pressed="${c.slot === h}">${h}</button>`).join("")}</div>`).join("")
        : `<div class="tile empty3" style="margin-top:12px"><b>${lv === "off" ? "Fechado neste dia" : "Dia lotado"}</b><span>Escolha outro dia no calendário.</span>${lv === "full" && opt.wait ? ((c.waits || []).includes(c.day) ? `<span class="tag ok" style="margin-top:8px">${ic("check", 12, 2.2)}Você está na lista de espera deste dia</span>` : `<button class="pbtn sm purple" style="margin-top:10px" data-act="${p}-wait">${ic("bell", 15, 2)}Me avise se abrir vaga</button>`) : ""}</div>`}`;
  };
  F3.cal = { JANELA, dOf, WD, MES, MESL, wdOf, dayLbl, slotsOf, freeOf, lvOf, nextFree, wkOf, st0, acts, View, Picker };
})();
