// Fechou · lab v3 — bloco B no computador (balcão): Agenda do salão em colunas (dia) e ocupação (semana), marcar e
// encaixar pelo painel, remarcar arrastando o atendimento, "Chegou sem horário" e visão de recepcionista (proposta).
// Regras: BR-AGE-002/003 (disponibilidade e conflito), BR-AGE-007 (reagendar), BR-MSG-001 (aviso de alteração). Só o dia 28 tem dados.
(() => {
  const { D, S, ic, av, brl, hm, first, A, pro, Tag, toast, render, Segc, SCREENS, ACTS, INFO, SIMS, RESETS } = window.F3;
  const { dayLbl, st0, acts, Picker } = F3.cal;
  const COLOR = { agendado: "#B9B6AF", confirmado: "var(--purple)", atendimento: "var(--coral)", finalizado: "var(--green)", cancelado: "#B9B6AF", falta: "var(--amber)", bloqueio: "#B9B6AF" };
  const H0 = 8, H1 = 19, PX = 64, OPEN = 9 * 60, CLOSE = 19 * 60;
  const SNAP = JSON.stringify(D.appts);
  const init = () => ({ view: "dia", day: 0, panel: null });
  S.op = init();
  RESETS.push(() => { S.op = init(); D.appts.splice(0, D.appts.length, ...JSON.parse(SNAP)); });
  SIMS["desk:agenda"] = [
    ["ok", "Dia normal", 620, "Agenda do salão no balcão: arraste um atendimento para remarcar, clique num espaço livre para encaixar, ou use <b>Chegou sem horário</b>. Troque para recepcionista pelo avatar da barra."],
    ["loading", "Carregando", 620, "Enquanto carrega, a grade mostra o formato das colunas, nunca uma agenda vazia."],
    ["error", "Não carregou", 620, "Sem conexão: a agenda avisa e oferece tentar de novo. Nada some e nenhum horário aparece como livre por engano."]
  ];
  INFO["desk:agenda"] = "Balcão: ver o salão inteiro, marcar quando a cliente liga ou chama no WhatsApp, encaixar quem chegou, remarcar arrastando e fechar a comanda na saída.";
  const recep = () => F3.isRecep();

  const busy = a => !["cancelado", "falta"].includes(a.status);
  const listOf = p => D.appts.filter(a => a.pro === p && busy(a)).sort((a, b) => a.start - b.start);
  // espaços livres da profissional no dia (mínimo 30 min) a partir de "from"
  const gapsOf = (p, from = OPEN) => { const g = []; let cur = from;
    for (const a of listOf(p)) { if (a.end <= cur) continue; if (a.start - cur >= 30) g.push([cur, a.start]); cur = Math.max(cur, a.end); }
    if (CLOSE - cur >= 30) g.push([cur, CLOSE]); return g; };
  const conflict = (p, s, e, skip) => listOf(p).find(a => a.id !== skip && a.start < e && a.end > s);
  const r15 = m => Math.ceil(m / 15) * 15;
  const toMin = h => +h.slice(0, 2) * 60 + +h.slice(3);
  const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`;
  const svcs = p => F3.SV[p];

  // ---------- painel: marcar · remarcar · chegou sem horário ----------
  const keep = () => { const n = document.getElementById("opname"); if (n && S.op.panel) { S.op.panel.name = n.value; S.op.panel.tel = document.getElementById("optel").value; } };
  const close = () => { S.op.panel = null; render(); };
  ACTS["op-x"] = close;
  ACTS["op-new"] = (t, d = {}) => { S.dk.panel = null;
    const p = d.p || "bruna", tm = d.t || null;
    S.op.panel = { k: "novo", pro: p, cli: null, newc: false, name: "", tel: "", svc: d.s != null ? +d.s : null, at: tm, st: { ...st0(tm ? 0 : 1), extra: tm ? [tm] : [] }, pick: !tm };
    if (tm) S.op.panel.st.slot = tm; render(); };
  acts("op", () => S.op.panel.st);
  ACTS["op-cli"] = (t, { v }) => { keep(); Object.assign(S.op.panel, { cli: v, newc: false }); render(); };
  ACTS["op-newc"] = () => { Object.assign(S.op.panel, { cli: null, newc: true }); render(); setTimeout(() => document.getElementById("opname")?.focus(), 40); };
  ACTS["op-swap"] = () => { keep(); Object.assign(S.op.panel, { cli: null, newc: false }); render(); };
  ACTS["op-pro"] = (t, { v }) => { keep(); Object.assign(S.op.panel, { pro: v, svc: null }); render(); };
  ACTS["op-svc"] = (t, { v }) => { keep(); S.op.panel.svc = +v; render(); };
  ACTS["op-pick"] = () => { keep(); S.op.panel.pick = true; render(); };
  F3.opFind = q => { const k = q.trim().toLowerCase(); document.querySelectorAll("[data-oprow]").forEach((r, i) => { r.style.display = (k ? r.dataset.oprow.includes(k) : i < 4) ? "" : "none"; }); };
  const cliName = p => p.cli || p.name.trim();
  ACTS["op-ok"] = () => {
    keep(); const p = S.op.panel, st = p.st, s = p.svc != null ? svcs(p.pro)[p.svc] : null;
    if (!(p.cli || (p.name.trim() && p.tel.replace(/\D/g, "").length >= 10))) return toast(p.newc ? "Preencha nome e WhatsApp com DDD" : "Escolha a cliente");
    if (!s) return toast("Escolha o serviço"); if (!st.slot) return toast("Escolha o horário");
    if (st.day === 0) {
      const a0 = toMin(st.slot), c = conflict(p.pro, a0, a0 + s[2]);
      if (c) return toast(`Conflita com ${first(c.client)} (${hm(c.start)}–${hm(c.end)}). Escolha outro horário.`);
      D.appts.push({ id: "n" + D.appts.length, pro: p.pro, start: a0, end: a0 + s[2], client: cliName(p), items: [[s[0], s[1]]], status: "agendado", fresh: true });
    }
    S.op.panel = null; render(); toast(`${first(cliName(p))} marcada · ${dayLbl(st.day)}, ${st.slot} com ${pro(p.pro).name} · a confirmação sai pelo WhatsApp`);
  };
  // remarcar: arrastando na agenda (já vem com profissional e hora) ou pelo detalhe do atendimento (escolhe no calendário)
  ACTS["op-move"] = (t, { id }) => { const a = A(id); S.dk.panel = null; S.op.panel = { k: "move", id, pro: a.pro, at: null, st: { ...st0(0), extra: [] }, pick: true }; render(); };
  F3.opDrag = (e, id) => { const r = e.target.getBoundingClientRect(); e.dataTransfer.setData("text/plain", id); e.dataTransfer.effectAllowed = "move"; S.op.grab = e.clientY - r.top; e.target.classList.add("dragging"); };
  F3.opOver = e => { e.preventDefault(); e.currentTarget.classList.add("over"); };
  F3.opLeave = e => e.currentTarget.classList.remove("over");
  F3.opDrop = (e, p) => { e.preventDefault(); e.currentTarget.classList.remove("over");
    const id = e.dataTransfer.getData("text/plain"), a = A(id); if (!a) return;
    const r = e.currentTarget.getBoundingClientRect(), m = Math.round((H0 * 60 + (e.clientY - r.top - (S.op.grab || 0)) / PX * 60) / 15) * 15;
    const start = Math.max(OPEN, Math.min(CLOSE - (a.end - a.start), m));
    if (start === a.start && p === a.pro) { render(); return; }
    S.op.panel = { k: "move", id, pro: p, at: hm(start), st: { ...st0(0), slot: hm(start), extra: [hm(start)] }, pick: false }; render(); };
  ACTS["op-move-pro"] = (t, { v }) => { S.op.panel.pro = v; render(); };
  ACTS["op-move-ok"] = () => { const p = S.op.panel, a = A(p.id), len = a.end - a.start, st = p.st;
    if (!st.slot) return toast("Escolha o novo horário");
    const was = `${hm(a.start)} com ${pro(a.pro).name}`;
    if (st.day === 0) { const s0 = toMin(st.slot), c = conflict(p.pro, s0, s0 + len, a.id); if (c) return toast(`Conflita com ${first(c.client)} (${hm(c.start)}–${hm(c.end)})`); Object.assign(a, { pro: p.pro, start: s0, end: s0 + len, moved: was }); }
    S.op.panel = null; render(); toast(`${first(a.client)} remarcada para ${dayLbl(st.day)}, ${st.slot} com ${pro(p.pro).name} · ela recebe o aviso no WhatsApp`); };
  ACTS["op-walk"] = () => { S.dk.panel = null; S.op.panel = { k: "walk" }; render(); };

  const head = (t, s) => `<div class="bar3" style="margin-bottom:12px"><div class="grow" style="text-align:left"><b>${t}</b>${s ? `<span class="s">${s}</span>` : ""}</div><button class="cbtn" data-act="op-x" aria-label="Fechar">${ic("x", 18)}</button></div>`;
  const prosChips = (cur, act) => `<div class="pros3">${D.pros.map(p => `<button class="tile" data-act="${act}" data-v="${p.id}" aria-pressed="${cur === p.id}">${av(p.name, 26)}${p.name}</button>`).join("")}</div>`;
  const whenBlock = (p, len) => {
    if (!p.pick && p.st.slot) { const s0 = toMin(p.st.slot), c = len && p.st.day === 0 ? conflict(p.pro, s0, s0 + len, p.id) : null;
      return `<div class="tile when3"><span class="bi">${ic("cal", 17, 2)}</span><div class="grow"><b>${dayLbl(p.st.day)} · ${p.st.slot}${len ? `–${hm(s0 + len)}` : ""}</b><span class="s">com ${pro(p.pro).name}${c ? ` · <em style="color:var(--red);font-style:normal">conflita com ${first(c.client)} ${hm(c.start)}–${hm(c.end)}</em>` : ""}</span></div><button class="linkbtn3" style="margin:0" data-act="op-pick">Outro dia ou horário</button></div>`; }
    return Picker(p.st, "op", p.st.day === 0 ? p.st.extra : []);
  };
  function Novo() {
    const p = S.op.panel, list = svcs(p.pro), s = p.svc != null ? list[p.svc] : null;
    // encaixe em espaço livre de hoje: só cabe o que termina antes do próximo atendimento da profissional
    const room = !p.pick && p.st.day === 0 && p.st.slot ? (listOf(p.pro).find(a => a.start >= toMin(p.st.slot))?.start ?? CLOSE) - toMin(p.st.slot) : null;
    const tel = ["(47) 99812-4410", "(47) 98877-1203", "(47) 99135-6672", "(47) 98450-9921", "(47) 99601-3348", "(47) 99277-5540"];
    const cli = p.cli ? `<div class="tile grp"><div class="gr">${av(p.cli, 38)}<div class="grow"><b>${p.cli}</b><span class="s">${D.clients.find(x => x.n === p.cli)?.visits || 0} visitas · última ${D.clients.find(x => x.n === p.cli)?.last || "—"}</span></div><button class="pbtn sm soft" data-act="op-swap">Trocar</button></div></div>`
      : p.newc ? `<label class="field3" style="margin-top:0"><span>Nome</span><input id="opname" autocomplete="off" placeholder="Nome da cliente" value="${p.name}"></label>
          <label class="field3"><span>WhatsApp</span><input id="optel" inputmode="tel" autocomplete="off" placeholder="(47) 90000-0000" value="${p.tel}"><small>Ela recebe a confirmação por aqui.</small></label><button class="linkbtn3" data-act="op-swap">Buscar cliente cadastrada</button>`
      : `<label class="tile search3" style="margin-top:0"><span>${ic("search", 17, 2)}</span><input type="search" placeholder="Nome ou telefone de quem ligou" oninput="F3.opFind(this.value)" aria-label="Buscar cliente" autofocus></label>
          <div class="tile grp" style="margin-top:8px">${D.clients.map((x, i) => `<div class="gr" data-oprow="${x.n.toLowerCase()} ${tel[i].replace(/\D/g, "")}" data-act="op-cli" data-v="${x.n}" role="button" tabindex="0" style="cursor:pointer;${i < 4 ? "" : "display:none"}">${av(x.n, 32)}<div class="grow"><b>${x.n}</b><span class="s">${tel[i]} · ${x.visits} visitas</span></div></div>`).join("")}
          <div class="gr" data-act="op-newc" role="button" tabindex="0" style="cursor:pointer"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("plus", 16, 2.2)}</span><div class="grow"><b style="color:var(--purple-d)">Nova cliente</b><span class="s">só nome e WhatsApp</span></div></div></div>`;
    return `${head("Marcar horário", p.at ? `encaixe às ${p.at}` : "cliente ligou ou chamou no WhatsApp")}
      <div class="t-l" style="margin:0 2px 8px">Cliente</div>${cli}
      <div class="t-l" style="margin:16px 2px 8px">Com quem</div>${prosChips(p.pro, "op-pro")}
      <div class="t-l" style="margin:16px 2px 8px">Serviço</div>
      <div class="chips3">${list.map(([n, v, m], i) => { const no = room != null && m > room; return `<button class="tile" data-act="op-svc" data-v="${i}" aria-pressed="${p.svc === i}" ${no ? `disabled title="Não cabe: só ${dur(room)} até o próximo atendimento"` : ""}>${n} · ${dur(m)}${no ? " · não cabe" : ""}</button>`; }).join("")}</div>
      <div class="t-l" style="margin:16px 2px 8px">Quando</div>${whenBlock(p, s ? s[2] : 0)}
      <div class="foot3"><div class="tot"><small>${s ? s[0] : "Total"}</small><span class="amt" style="font-size:20px">${s ? brl(s[1]) : "—"}</span></div><button class="pbtn purple" data-act="op-ok">${p.st.slot ? `Marcar · ${p.st.slot}` : "Marcar"}</button></div>`;
  }
  function Move() {
    const p = S.op.panel, a = A(p.id), len = a.end - a.start;
    return `${head("Remarcar", `${a.client} · ${a.items.map(i => i[0]).join(" + ")}`)}
      <div class="tile mv3"><div><span class="t-s">De</span><b>${hm(a.start)}–${hm(a.end)}</b><span class="t-s">hoje com ${pro(a.pro).name}</span></div>${ic("arrowR", 20, 2)}<div><span class="t-s">Para</span><b>${p.st.slot ? `${p.st.slot}–${hm(toMin(p.st.slot) + len)}` : "—"}</b><span class="t-s">${p.st.slot ? `${dayLbl(p.st.day).toLowerCase()} com ${pro(p.pro).name}` : "escolha abaixo"}</span></div></div>
      <div class="t-l" style="margin:16px 2px 8px">Com quem</div>${prosChips(p.pro, "op-move-pro")}
      <div class="t-l" style="margin:16px 2px 8px">Quando</div>${whenBlock(p, len)}
      <div class="ban" style="margin-top:14px"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("wa", 17, 2)}</span><div class="grow"><b>${first(a.client)} recebe o aviso da mudança</b><span class="s">Mensagem de remarcação com o novo dia, hora e profissional.</span></div></div>
      <div class="foot3 two3"><button class="pbtn soft" data-act="op-x">Manter como está</button><button class="pbtn purple" data-act="op-move-ok">${ic("move", 17, 2)}Remarcar</button></div>`;
  }
  function Walk() {
    const n = F3.NOW(), from = r15(n);
    const rows = D.pros.map(p => { const g = gapsOf(p.id, from).find(([s]) => s <= from + 45); return g ? { p, s: g[0], e: g[1] } : null; }).filter(Boolean).sort((a, b) => a.s - b.s);
    return `${head("Chegou sem horário", `agora são ${hm(n)} · quem pode atender`)}
      ${rows.length ? rows.map(({ p, s, e }) => { const fit = svcs(p.id).map((x, i) => [x, i]).filter(([x]) => x[2] <= e - s);
        return `<div class="tile walk3"><div class="gr" style="padding:0">${av(p.name, 40)}<div class="grow"><b>${p.name}</b><span class="s">${s <= from ? "livre agora" : `livre às ${hm(s)} · espera de ${dur(s - n)}`} · até ${hm(e)} (${dur(e - s)})</span></div></div>
          <div class="chips3" style="margin-top:10px">${fit.length ? fit.map(([x, i]) => `<button class="tile" data-act="op-new" data-p="${p.id}" data-t="${hm(s)}" data-s="${i}">${x[0]} · ${dur(x[2])}</button>`).join("") : `<span class="t-s">nenhum serviço cabe nesse tempo</span>`}</div></div>`; }).join("")
        : `<div class="tile empty3"><b>Ninguém livre agora</b><span>Veja o próximo espaço na agenda.</span></div>`}
      <div class="t-s" style="margin-top:12px">Quem fica livre em até 45 minutos. Só aparecem serviços que cabem antes do próximo atendimento da profissional.</div>`;
  }
  F3.opPanel = () => { const p = S.op.panel; if (!p) return "";
    return `<div class="scrimd" data-act="op-x"></div><aside class="tile paneld" role="dialog" aria-modal="true">${p.k === "novo" ? Novo() : p.k === "move" ? Move() : Walk()}</aside>`; };

  // ---------- Agenda ----------
  ACTS["op-view"] = (t, { v }) => { S.op.view = v; render(); };
  ACTS["op-date"] = (t, { v }) => { S.op.day = v === "0" ? 0 : Math.max(0, S.op.day + +v); S.op.view = "dia"; render(); };
  ACTS["op-weekday"] = (t, { v }) => { S.op.day = +v; S.op.view = "dia"; render(); if (+v) toast("No lab só hoje tem atendimentos; o dia escolhido abriria com os dele"); };
  function Dia() {
    const y = m => (m - H0 * 60) / 60 * PX, n = F3.NOW(), today = S.op.day === 0;
    const col = p => {
      const gaps = today ? gapsOf(p.id).filter(([, e]) => e > n + 15).map(([s, e]) => [Math.max(s, r15(n)), e]).filter(([s, e]) => e - s >= 30) : [];
      const blocks = today ? D.appts.filter(a => a.pro === p.id) : [];
      return `<div class="col" ondragover="F3.opOver(event)" ondragleave="F3.opLeave(event)" ondrop="F3.opDrop(event,'${p.id}')">
        ${gaps.map(([s, e]) => `<button class="gap3" data-act="op-new" data-p="${p.id}" data-t="${hm(s)}" style="top:${y(s) + 2}px;height:${y(e) - y(s) - 4}px">${ic("plus", 13, 2.4)}${hm(s)} · ${dur(e - s)} livres</button>`).join("")}
        ${blocks.map(a => { const s = S.closedIds?.[a.id] ? "finalizado" : a.status, h = y(a.end) - y(a.start) - 4, short = h < 44, lock = a.status === "bloqueio", can = !lock && ["agendado", "confirmado"].includes(s);
          return `<div class="blk tile ${lock ? "lock" : ""} ${["cancelado", "falta"].includes(s) ? "dim" : ""} ${short ? "short" : ""} ${a.fresh ? "fresh3" : ""}" ${lock ? "" : `data-act="dk-open" data-id="${a.id}" role="button" tabindex="0"`} ${can ? `draggable="true" ondragstart="F3.opDrag(event,'${a.id}')" ondragend="this.classList.remove('dragging')" title="Arraste para remarcar"` : ""} style="top:${y(a.start) + 2}px;height:${h}px;--c:${COLOR[s]}"><b>${a.client}</b><span class="s">${hm(a.start)}–${hm(a.end)}${a.items.length ? " · " + a.items.map(i => i[0]).join(" + ") : ""}</span>${!short && !lock && h > 76 ? `<div style="margin-top:auto">${Tag(a.late && s !== "finalizado" ? "late" : s)}</div>` : ""}</div>`; }).join("")}
      </div>`; };
    const st = F3.getSim("desk:agenda");
    if (st === "loading") return `<div class="tile board3d agd3" style="padding:18px">${F3.St("loading", { n: 7 })}</div>`;
    if (st === "error") return `<div class="tile board3d agd3" style="justify-content:center">${F3.St("error", { t: "A agenda não carregou", s: "Nenhum horário aparece como livre por engano. Confira a internet e tente de novo." })}</div>`;
    return `<div class="tile board3d agd3">
      <div class="cols"><span></span>${D.pros.map(p => { const k = F3.team().find(t => t.p.id === p.id), cnt = today ? D.appts.filter(a => a.pro === p.id && a.items.length && busy(a)).length : 0;
        return `<div>${av(p.name, 30)}<span>${p.name}<small>${p.role} · ${cnt} atend.${today ? ` · <i style="font-style:normal;color:${k.k === "livre" ? "var(--green)" : "var(--ink-3)"}">${k.k === "livre" ? "livre agora" : k.k === "atendimento" ? "atendendo" : "ocupada"}</i>` : ""}</small></span></div>`; }).join("")}</div>
      <div class="body"><div class="dg" style="height:${(H1 - H0) * PX}px">
        <div class="tl">${Array.from({ length: H1 - H0 + 1 }, (_, i) => `<span style="top:${i * PX}px">${String(H0 + i).padStart(2, "0")}:00</span>`).join("")}</div>
        ${Array.from({ length: H1 - H0 + 1 }, (_, i) => `<div class="ln" style="top:${i * PX}px"></div>`).join("")}
        ${D.pros.map(col).join("")}
        ${today ? `<div class="nowl3" style="top:${y(n)}px;left:46px"><span style="left:-40px">${hm(n)}</span></div>` : ""}
      </div></div>
      ${today ? "" : `<div class="agnote3">No lab só o dia de hoje tem atendimentos.</div>`}
    </div>`;
  }
  function Semana() {
    const days = Array.from({ length: 7 }, (_, i) => i), occ = (p, d) => [[72, 85, 60, 95, 0, 0, 40], [55, 70, 90, 100, 0, 0, 35], [64, 30, 75, 88, 0, 0, 50]][D.pros.findIndex(x => x.id === p)][d];
    return `<div class="tile dtab3 wk3"><table><thead><tr><th>Profissional</th>${days.map(d => `<th>${dayLbl(d)}</th>`).join("")}</tr></thead><tbody>
      ${D.pros.map(p => `<tr><td><div class="who3">${av(p.name, 30)}<div><b>${p.name}</b><span>${p.role}</span></div></div></td>${days.map(d => { const o = occ(p.id, d);
        return o ? `<td class="occ3" data-act="op-weekday" data-v="${d}" role="button" tabindex="0"><b>${o}%</b><span>${Math.round(o / 12)} atend. · ${Math.round((100 - o) * 6 / 60)}h livres</span><i><em style="width:${o}%;background:${o >= 90 ? "var(--coral)" : "var(--purple)"}"></em></i></td>` : `<td class="occ3 off"><span>fechado</span></td>`; }).join("")}</tr>`).join("")}
    </tbody></table></div>
    <div class="t-s" style="margin-top:8px">Ocupação = tempo marcado ÷ horário de trabalho. Clique num dia para abrir a agenda dele. Números de exemplo.</div>`;
  }
  function Agenda() {
    const v = S.op.view;
    return `<div class="desk3">${F3.deskSide("agenda")}
      <div class="dmain3">
        <div class="dtop3"><div class="grow"><div class="eyebrow">${recep() ? "Ana · recepção" : "Agenda do salão"} · <span class="sdot"></span>Atualizado agora</div><h1>${v === "dia" ? dayLbl(S.op.day) : "Semana"}</h1></div>
          <div class="dnav3"><button class="cbtn" data-act="op-date" data-v="-1" aria-label="Dia anterior" ${S.op.day ? "" : "disabled"}>${ic("chevR", 18, 2).replace("<svg", `<svg style="transform:rotate(180deg)"`)}</button><button class="pbtn sm soft" data-act="op-date" data-v="0">Hoje</button><button class="cbtn" data-act="op-date" data-v="1" aria-label="Próximo dia">${ic("chevR", 18, 2)}</button></div>
          <div style="width:220px">${Segc([["dia", "Dia"], ["semana", "Semana"]], v, "op-view")}</div>
          <button class="pbtn soft" style="height:42px" data-act="op-walk">${ic("bolt", 17, 2)}Chegou sem horário</button>
          <button class="pbtn purple" style="height:42px" data-act="op-new">${ic("plus", 18, 2.2)}Marcar horário</button></div>
        ${v === "dia" ? Dia() : Semana()}
      </div>
      ${S.dk.panel ? `<div class="scrimd" data-act="dk-x"></div><aside class="tile paneld" role="dialog" aria-modal="true">${F3.deskPanel()}</aside>` : ""}
      ${F3.opPanel()}
    </div>`;
  }
  SCREENS["desk:agenda"] = Agenda;
})();
