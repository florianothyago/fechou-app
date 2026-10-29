// Fechou · lab v3 — gestora no computador: barra lateral que abre no hover, mosaico do dia, agenda em colunas
// por profissional, trilho de equipe/pendências, painel sobreposto (detalhe e fechamento) e busca com "/".
(() => {
  const { D, S, ic, av, amt, brl, hm, first, sum, A, pro, Tag, CU, ring, toast, render, SCREENS, ACTS, INFO, SIMS, RESETS, KEYS } = window.F3;
  const COLOR = { agendado: "#B9B6AF", confirmado: "var(--purple)", atendimento: "var(--coral)", finalizado: "var(--green)", cancelado: "#B9B6AF", falta: "var(--amber)", bloqueio: "#B9B6AF" };
  const H0 = 8, H1 = 19, PX = 56;
  S.dk = { panel: null, cmd: false, q: "", done: {}, closing: null, pay: null, notif: false };
  RESETS.push(() => { S.dk = { panel: null, cmd: false, q: "", done: {}, closing: null, pay: null, notif: false }; });
  // papel no computador (BR-AUT-007): a recepcionista não vê dinheiro; no lab troca pelo avatar da barra
  S.role = "gestora";
  F3.isRecep = () => S.role === "recep";
  ACTS["desk-role"] = () => { S.role = S.role === "recep" ? "gestora" : "recep"; if (S.role === "recep" && ["fin", "cad", "cfg"].includes(S.tab.desk)) S.tab.desk = "hoje"; render(); toast(S.role === "recep" ? "Vendo como Ana, recepcionista" : "Vendo como Rose, gestora"); };
  // chegada no balcão: quem chegou e está esperando
  S.arr = { a2: 614 };
  RESETS.push(() => { S.arr = { a2: 614 }; });
  ACTS["arr"] = (t, { id }) => { S.arr[id] = F3.NOW(); render(); toast(`${first(A(id).client)} chegou · ${pro(A(id).pro).name} foi avisada`); };
  ACTS["arr-start"] = (t, { id }) => { const a = A(id); a.status = "atendimento"; delete S.arr[id]; render(); toast(`${first(a.client)} em atendimento com ${pro(a.pro).name}`); };
  ACTS["dk-notif"] = () => { S.dk.notif = !S.dk.notif; render(); };
  SIMS["desk:hoje"] = [
    ["pend", "Dia em andamento", 620, "Itens em aberto na rotina. Resolva pelo botão de cada linha: fechar comanda, confirmar cliente, encaixar, pagar repasse, fechar caixa."],
    ["clear", "Pendências resolvidas", 620, "Comandas e conferências do meio do dia resolvidas: a rotina mostra o que falta só para o fim do dia."]
  ];
  INFO["desk:hoje"] = "O Início organiza o dia; a grade de horários fica na Agenda. <b>Rotina do dia</b> em três momentos (abrir, durante, fechar) que se marca sozinha pelo que acontece no sistema, e cada item leva para onde se resolve. Na lateral: próximas chegadas, equipe, oportunidades e a prévia de amanhã. Tecle <b>/</b> para buscar.";

  const stD = a => S.closedIds?.[a.id] ? "finalizado" : a.status;
  const PEND = [
    { id: "gabi", i: "receipt", tone: "var(--coral-d)", b: "Gabi sem fechamento", s: "Camila · 09:30", go: "Fechar", appt: "c1" },
    { id: "laura", i: "userx", tone: "var(--amber)", b: "Laura não veio", s: "marcado pela Camila", go: "Ok" },
    { id: "marina", i: "help", tone: "var(--amber)", b: "Fechamento sem confirmação", s: "Marina · ontem", go: "Verificar" },
    { id: "repasse", i: "coins", tone: "var(--purple-d)", b: "Repasse da Bruna", s: `${brl(300)} · 17:00`, go: "Ver" }
  ];
  const left = () => F3.getSim("desk:hoje") === "clear" ? [] : PEND.filter(p => !S.dk.done[p.id] && !(p.appt && S.closedIds?.[p.appt]));

  ACTS["dk-open"] = (t, { id }) => { S.dk.panel = id; S.dk.closing = null; render(); };
  ACTS["dk-x"] = () => { S.dk.panel = null; S.dk.closing = null; render(); };
  ACTS["dk-close"] = () => { S.dk.closing = "edit"; S.dk.pay = null; render(); };
  ACTS["dk-pay"] = (t, { v }) => { S.dk.pay = v; render(); };
  ACTS["dk-confirm"] = () => {
    S.dk.closing = "busy"; render();
    setTimeout(() => { const a = A(S.dk.panel); S.closedIds[a.id] = { me: 0, total: sum(a.items) }; S.gm.recv += sum(a.items); S.dk.closing = "ok"; render(); }, 1000);
  };
  ACTS["dk-res"] = (t, { id }) => {
    const p = PEND.find(x => x.id === id);
    if (p.appt) return ACTS["dk-open"](t, { id: p.appt });
    S.dk.done[id] = true; render(); toast(p.go === "Verificar" ? "Confirmado: o fechamento da Marina está gravado." : "Resolvido.");
  };
  ACTS["dk-cmd"] = () => { S.dk.cmd = true; S.dk.q = ""; render(); setTimeout(() => document.getElementById("cmdq")?.focus(), 30); };
  ACTS["dk-cmd-x"] = () => { S.dk.cmd = false; render(); };
  ACTS["dk-go"] = (t, { id, msg }) => { S.dk.cmd = false; if (id) { S.dk.panel = id; S.dk.closing = null; render(); } else { render(); toast(msg); } };
  KEYS.push(e => {
    if (S.view !== "desk") return false;
    if (e.key === "/" && !S.dk.cmd && document.activeElement?.tagName !== "INPUT") { e.preventDefault(); ACTS["dk-cmd"](); return true; }
    if (e.key === "Escape" && (S.dk.cmd || S.dk.panel || S.op?.panel || S.cr?.panel || S.fn?.panel || S.cd?.panel)) { if (S.dk.cmd) S.dk.cmd = false; else if (S.cd?.panel) S.cd.panel = null; else if (S.fn?.panel) S.fn.panel = null; else if (S.op?.panel) S.op.panel = null; else if (S.cr?.panel) { S.cr.panel = null; S.cr.run = null; } else { S.dk.panel = null; S.dk.closing = null; } render(); return true; }
    return false;
  });
  document.addEventListener("input", e => {
    if (e.target.id !== "cmdq") return;
    S.dk.q = e.target.value;
    const box = document.getElementById("cmdres");
    if (box) box.innerHTML = CmdResults();
  });

  function CmdResults() {
    const q = S.dk.q.trim().toLowerCase();
    const clients = D.clients.filter(c => !q || c.n.toLowerCase().includes(q)).slice(0, 4);
    const appts = D.appts.filter(a => a.items.length && (!q || a.client.toLowerCase().includes(q) || a.items.some(i => i[0].toLowerCase().includes(q)))).slice(0, 4);
    const acts = [["Marcar horário", "calplus", "N"], ["Fechar comanda…", "receipt", "F"], ["Bloquear horário", "lock", "B"]].filter(([l]) => !q || l.toLowerCase().includes(q));
    const grp = (h, rows) => rows.length ? `<div class="grp-h">${h}</div>${rows.join("")}` : "";
    const html = grp("Ações", acts.map(([l, i, k]) => `<button class="it" data-act="dk-go" data-msg="${l}">${ic(i, 18)}${l}<span class="s"><kbd>${k}</kbd></span></button>`))
      + grp("Atendimentos de hoje", appts.map(a => `<button class="it" data-act="dk-go" data-id="${a.id}">${av(a.client, 28)}${a.client}<span class="s">${hm(a.start)} · ${a.items.map(i => i[0]).join(" + ")} · ${pro(a.pro).name}</span></button>`))
      + grp("Clientes", clients.map(c => `<button class="it" data-act="dk-go" data-msg="Abre a ficha de ${c.n}">${av(c.n, 28)}${c.n}<span class="s">${c.tag[1]}</span></button>`))
      + grp("Pagamentos", (!q || "marina".includes(q) || "pix".includes(q)) ? [`<button class="it" data-act="dk-go" data-msg="Abre o recibo de Marina Alves">${ic("receipt", 18)}Marina Alves · Coloração<span class="s">${brl(190)} · sem confirmação</span></button>`] : []);
    return html || `<div class="grp-h">Nada encontrado para “${S.dk.q}”</div>`;
  }

  function Panel() {
    const a = A(S.dk.panel), s = stD(a), open = ["agendado", "confirmado", "atendimento"].includes(s), c = S.dk.closing;
    if (c === "ok") return `<div class="done3" style="padding-top:40px"><div class="mark3"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div><h2>Comanda fechada</h2><div class="psub">${a.client} · ${S.dk.pay}</div><div class="gain3">+ ${amt(sum(a.items))}</div></div><button class="pbtn soft" style="width:100%;margin-top:24px" data-act="dk-x">Fechar painel</button>`;
    if (c) {
      const tot = sum(a.items), salao = tot * .3, forn = tot * .2, me = tot - salao - forn;
      return `<div class="bar3" style="margin-bottom:6px"><div class="grow" style="text-align:left"><b>Fechar comanda</b><span class="s">${a.client} · ${pro(a.pro).name}</span></div><button class="cbtn" data-act="dk-x" aria-label="Fechar">${ic("x", 18)}</button></div>
        <div class="tile grp">${a.items.map(([n, v]) => `<div class="gr"><div class="grow"><b style="font-weight:500">${n}</b></div><span class="val">${brl(v)}</span></div>`).join("")}</div>
        <div class="sh"><h2>Pagamento</h2><span style="font-size:12px;color:var(--ink-3)">uma forma</span></div>
        <div class="picks">${[["Pix", "pix"], ["Crédito", "card"], ["Débito", "card"], ["Dinheiro", "cash"]].map(([m, i]) => `<button class="tile pick" style="min-height:70px" data-act="dk-pay" data-v="${m}" aria-pressed="${S.dk.pay === m}"><span class="icirc">${ic(i, 18)}</span><b>${m}</b></button>`).join("")}</div>
        ${F3.isRecep?.() ? "" : `<div class="sh"><h2>Divisão</h2><span style="font-size:12px;color:var(--ink-3)">prévia do servidor</span></div>
        <div class="tile"><div class="split3"><i style="flex:${salao};background:#C9C3EE"></i><i style="flex:${forn};background:#E7D2C0"></i><i style="flex:${me};background:#907AD6"></i></div><div class="leg3"><div><i style="background:#C9C3EE"></i><span>Salão</span><b>${brl(salao)}</b></div><div><i style="background:#E7D2C0"></i><span>Fornecedora</span><b>${brl(forn)}</b></div><div class="me"><i style="background:#907AD6"></i><span>${pro(a.pro).name}</span><b>${brl(me)}</b></div></div></div>`}
        <div class="foot3"><div class="tot"><small>Total</small>${amt(tot)}</div><button class="pbtn coral" data-act="dk-confirm" ${S.dk.pay && c !== "busy" ? "" : "disabled"}>${c === "busy" ? `<span class="spin"></span>` : `Confirmar ${brl(tot)}`}</button></div>`;
    }
    return `<div class="bar3" style="margin-bottom:10px"><div class="grow"></div><button class="cbtn" data-act="dk-x" aria-label="Fechar">${ic("x", 18)}</button></div>
      <div style="display:flex;gap:14px;align-items:center">${av(a.client, 56)}<div style="flex:1"><div style="font-size:19px;font-weight:600;letter-spacing:-.015em">${a.client}</div><div class="psub" style="margin:0">${hm(a.start)}–${hm(a.end)} · com ${pro(a.pro).name}</div></div>${Tag(a.late && s !== "finalizado" ? "late" : s)}</div>
      ${["agendado", "confirmado"].includes(s) && !S.arr[a.id] ? `<button class="pbtn purple" style="width:100%;margin-top:14px" data-act="arr" data-id="${a.id}">${ic("check", 17, 2.2)}Chegou</button>` : S.arr[a.id] && ["agendado", "confirmado"].includes(s) ? `<div class="ban" style="margin-top:14px"><span class="bi">${ic("clock", 17, 2)}</span><div class="grow"><b>Chegou há ${F3.NOW() - S.arr[a.id]} min</b><span class="s">esperando ${pro(a.pro).name}</span></div><button class="pbtn sm purple" data-act="arr-start" data-id="${a.id}">Começar</button></div>` : ""}
      <div class="qacts" style="justify-content:flex-start;gap:18px">${[["wa", "WhatsApp"], ["move", "Reagendar"], ["userx", "Não veio"], ["ban", "Cancelar"]].map(([i, l]) => `<button ${l === "Reagendar" ? `data-act="op-move" data-id="${a.id}"` : `data-act="toast" data-msg="${l}: ${first(a.client)}${l === "Cancelar" ? " (pede confirmação, com Desfazer)" : ""}"`}><span class="cbtn" style="${l === "Cancelar" ? "color:var(--red)" : ""}">${ic(i, 19)}</span>${l}</button>`).join("")}</div>
      <div class="sh"><h2>Comanda</h2></div>
      <div class="tile grp">${a.items.map(([n, v]) => `<div class="gr"><div class="grow"><b style="font-weight:500">${n}</b></div><span class="val">${brl(v)}</span></div>`).join("")}<div class="gr"><div class="grow"><b>Total</b></div><span class="val">${brl(sum(a.items))}</span></div></div>
      ${a.note ? `<div class="sh"><h2>Observação</h2></div><div class="tile"><div class="quote2" style="margin:0">${ic("quote", 15, 2)}<span>${a.note}</span></div></div>` : ""}
      <div class="sh"><h2>Cliente</h2></div><div class="tile grp"><div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic("user", 17, 2)}</span><div class="grow"><b>${a.visits || 3} visitas${F3.faltasOf?.(a.client) ? ` · ${F3.faltasOf(a.client)} falta${F3.faltasOf(a.client) > 1 ? "s" : ""}` : ""}</b><span class="s">cliente desde ${a.since || "2026"}</span></div><span class="chev">${ic("chevR", 18)}</span></div></div>
      ${open ? `<div class="foot3"><button class="pbtn coral" data-act="dk-close">${ic("receipt", 18)}Fechar comanda · ${brl(sum(a.items))}</button></div>` : ""}`;
  }

  // barra lateral compartilhada pelas telas do computador; módulos dos próximos blocos ainda só avisam
  const Side = cur => {
    // recepcionista (proposta): sem Financeiro e Configurações
    const rc = F3.isRecep?.();
    const nav = [["hoje", "home", "Hoje"], ["agenda", "cal", "Agenda"], ["clientes", "users", "Clientes"], ["msg", "send", "Mensagens", F3.msgCount?.() || 0], ["fin", "coins", "Financeiro", left().length], ["cad", "clipboard", "Cadastros"], ["cfg", "gear", "Configurações"]].filter(([k]) => !rc || !["fin", "cad", "cfg"].includes(k));
    const built = ["hoje", "agenda", "clientes", "msg", "fin", "cad", "cfg"];
    return `<nav class="side3" aria-label="Módulos"><div class="brand3"><i>F</i>Fechou</div>
      ${nav.map(([k, i, l, n]) => `<button aria-current="${cur === k ? "page" : "false"}" ${built.includes(k) ? `data-act="tab" data-v="${k}"` : `data-act="toast" data-msg="${l}: próximo bloco do computador"`}>${ic(i, 21)}${n ? `<em>${n}</em>` : ""}<span>${l}</span></button>`).join("")}
      <div class="sp"></div><button data-act="desk-role" title="No lab: trocar entre gestora e recepcionista">${av(rc ? "Ana" : "Rose", 26)}<span>${rc ? "Ana · recepção" : "Rose · gestora"}<small style="display:block;font-size:10.5px;color:var(--ink-3);font-weight:400">trocar papel (lab)</small></span></button></nav>`;
  };
  F3.deskSide = Side; F3.deskPanel = Panel;
  // ---------- Início: rotina do dia (a grade de horários fica só na Agenda) ----------
  // cada item se marca sozinho pelo estado do sistema; ações levam para onde se resolve
  S.rt = { conf: {}, seen: false };
  RESETS.push(() => { S.rt = { conf: {}, seen: false }; });
  ACTS["rt-conf"] = (t, { id }) => { S.rt.conf[id] = true; render(); toast(`${first(A(id).client)} confirmou`); };
  ACTS["rt-wa"] = (t, { id }) => toast(`Abriria o WhatsApp de ${first(A(id).client)} pedindo a confirmação`);
  ACTS["rt-go"] = (t, { v, k }) => { S.tab.desk = v; if (k) { if (v === "fin" && S.fn) S.fn.tab = k; if (v === "msg" && S.cr) S.cr.tab = k; if (v === "agenda" && S.op) { S.op.day = +k; S.op.view = "dia"; } } S.fresh = true; render(); };
  ACTS["rt-close"] = (t, { id }) => { S.dk.panel = id; S.dk.closing = "edit"; S.dk.pay = null; render(); };
  const OPEN = 9 * 60, CLOSE = 19 * 60;
  const work = () => D.appts.filter(a => a.items.length && !["cancelado", "falta"].includes(stD(a)));
  const occ = () => { const booked = work().reduce((t, a) => t + (a.end - a.start), 0); return Math.round(booked / (D.pros.length * (CLOSE - OPEN)) * 100); };
  const gaps = () => { const n = F3.NOW(), r = Math.ceil(n / 15) * 15, out = [];
    D.pros.forEach(p => { let cur = r; D.appts.filter(a => a.pro === p.id && !["cancelado", "falta"].includes(stD(a))).sort((a, b) => a.start - b.start).forEach(a => { if (a.end <= cur) return; if (a.start - cur >= 30) out.push([p, cur, a.start]); cur = Math.max(cur, a.end); }); if (CLOSE - cur >= 30) out.push([p, cur, CLOSE]); });
    return out.sort((a, b) => a[1] - b[1]); };
  const FIRST = ["c3", "d2"], CARE = { a2: "Couro cabeludo sensível" };
  function Rotina() {
    const n = F3.NOW(), clear = F3.getSim("desk:hoje") === "clear", L = left();
    const unconf = D.appts.filter(a => stD(a) === "agendado" && a.start > n && !S.rt.conf[a.id]);
    const toClose = D.appts.filter(a => a.items.length && a.end <= n && ["agendado", "confirmado", "atendimento"].includes(stD(a)) && !clear);
    const g = gaps(), lemSent = Object.keys(S.cr?.sent || {}).filter(k => k.startsWith("lem")).length, paid = S.fn?.paid?.Bruna, cx = S.fn?.closed;
    const it = (done, i, b, s, act) => `<div class="rti ${done ? "done" : ""}"><span class="ck">${done ? ic("check", 13, 2.8) : ""}</span><span class="ri">${ic(i, 16, 2)}</span><div class="grow"><b>${b}</b>${s ? `<span class="s">${s}</span>` : ""}</div>${done ? "" : act || ""}</div>`;
    const sec = (k, t, when, items, cur) => { const d = items.filter(x => x[0]).length;
      return `<div class="rts ${cur ? "cur" : ""}"><div class="rth"><b>${t}</b><span>${when}</span><em>${d} de ${items.length}</em></div>${items.map(x => it(...x)).join("")}</div>`; };
    const abrir = [
      [true, "cash", "Troco da gaveta conferido", `${brl(100)} · às 08:52 por Rose`],
      [true, "users", `Quem vem hoje: ${work().length} atendimentos`, `${FIRST.length} primeira visita (${FIRST.map(id => first(A(id).client)).join(", ")}) · 1 com cuidado (${first(A("a2").client)}: ${CARE.a2.toLowerCase()})`],
      [!unconf.length, "wa", unconf.length ? `${unconf.length} cliente${unconf.length > 1 ? "s" : ""} de hoje sem confirmar` : "Todas as clientes de hoje confirmaram", unconf.map(a => `${first(a.client)} ${hm(a.start)}`).join(" · "),
        `<div class="rta">${unconf.slice(0, 1).map(a => `<button class="pbtn sm soft" data-act="rt-wa" data-id="${a.id}">${ic("wa", 14, 2)}${first(a.client)}</button><button class="pbtn sm purple" data-act="rt-conf" data-id="${a.id}">Confirmou</button>`).join("")}</div>`]
    ];
    const durante = [
      [!toClose.length, "receipt", toClose.length ? `${toClose.length} comanda${toClose.length > 1 ? "s" : ""} para fechar` : "Nenhuma comanda esperando", toClose.map(a => `${first(a.client)} · ${pro(a.pro).name} · terminou ${hm(a.end)}`).join(" · "), toClose.length ? `<button class="pbtn sm coral" data-act="rt-close" data-id="${toClose[0].id}">Fechar ${first(toClose[0].client)}</button>` : ""],
      [clear || S.dk.done.laura, "userx", "Laura Pires não veio", "marcado pela Camila às 08:45 · confira e confirme", `<button class="pbtn sm soft" data-act="dk-res" data-id="laura">Ok</button>`],
      [clear || S.dk.done.marina, "help", "Fechamento de ontem sem confirmação", "Marina Alves · Coloração · confira se gravou", `<button class="pbtn sm soft" data-act="dk-res" data-id="marina">Verificar</button>`],
      [false, "spark", `${g.length} horários livres hoje`, g.slice(0, 3).map(([p, a, b]) => `${p.name} ${hm(a)}–${hm(b)}`).join(" · "), `<div class="rta"><button class="pbtn sm soft" data-act="toast" data-msg="Abriria o compartilhar com o link nos horários livres de hoje">Divulgar</button><button class="pbtn sm purple" data-act="op-new" data-p="${g[0]?.[0].id}" data-t="${g[0] ? hm(g[0][1]) : ""}">Encaixar</button></div>`]
    ];
    const fechar = [
      [lemSent >= 3, "bell", "Lembretes de amanhã", lemSent ? `${lemSent} de 3 enviados` : "3 clientes · sem integração, envio de 1 clique", `<button class="pbtn sm soft" data-act="rt-go" data-v="msg" data-k="fila">Enviar</button>`],
      [!!paid, "send", "Repasse diário da Bruna", paid ? `${brl(paid)} registrado` : `${brl(345)} · combinado às 17:00`, `<button class="pbtn sm soft" data-act="rt-go" data-v="fin" data-k="rep">Pagar</button>`],
      [!!cx, "lock", "Fechar o caixa", cx ? `fechado às ${cx.at}${cx.dif ? ` · diferença ${brl(cx.dif)}` : ""}` : "conferir cada forma de pagamento", `<button class="pbtn sm soft" data-act="rt-go" data-v="fin" data-k="dia">Fechar caixa</button>`]
    ];
    const fech = F3.isRecep() ? fechar.slice(0, 1) : fechar, abr = F3.isRecep() ? abrir.slice(1) : abrir;
    const open = [...abr, ...durante.slice(0, 3), ...fech].filter(x => !x[0]).length;
    return { html: sec("abrir", "Abrir o dia", "até 9h", abr, false) + sec("durante", "Durante o dia", "agora", durante, true) + sec("fechar", "Fechar o dia", "a partir das 18h", fech, false), open };
  }
  function Desk() {
    const now = F3.NOW(), tm = F3.team(), recv = S.gm.recv + (F3.getSim("desk:hoje") === "clear" ? 45 : 0), R = Rotina(), o = occ(), g = gaps();
    const free = g.reduce((t, [, a, b]) => t + (b - a), 0);
    const next = D.appts.filter(a => a.items.length && a.start > now && !["cancelado", "falta"].includes(stD(a))).sort((a, b) => a.start - b.start).slice(0, 4);
    const chamar = F3.msgCount ? 5 : 0;
    return `<div class="desk3">
      ${Side("hoje")}
      <div class="dmain3">
        <div class="dtop3"><div class="grow"><div class="eyebrow">Quarta, 28 de outubro · <span class="sdot"></span>Atualizado agora</div><h1>Bom dia, Rose</h1></div>
          <button class="cbtn bell3" data-act="dk-notif" aria-label="Notificações">${ic("bell", 19)}<span class="dot"></span></button>
          <button class="tile dsearch" data-act="dk-cmd">${ic("search", 17)}Buscar cliente ou atendimento<kbd>/</kbd></button>
          <button class="pbtn soft" style="height:42px" data-act="op-walk">${ic("bolt", 17, 2)}Chegou sem horário</button>
          <button class="pbtn purple" style="height:42px" data-act="op-new">${ic("plus", 18, 2.2)}Marcar horário</button></div>
        <div class="kpis3 k3">
          ${F3.isRecep() ? `<div class="tile gl"><div class="t-h"><span class="icirc">${ic("users", 18)}</span></div><div class="t-v">${D.appts.filter(a => a.items.length && (["finalizado", "atendimento"].includes(stD(a)))).length + Object.keys(S.arr).length}<span style="font-size:.5em;opacity:.6"> de 10</span></div><div class="t-l">Clientes que já chegaram hoje</div></div>` : `<button class="tile gl" data-act="rt-go" data-v="fin" data-k="dia"><div class="t-h"><span class="icirc">${ic("wallet", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v">${CU("dkrecv", recv)}</div><div class="t-l">Recebido hoje · de ${brl(1070).replace(",00", "")} previstos</div><div class="rbar3" style="margin:10px 0 0;background:rgba(255,255,255,.25)"><i style="width:${Math.min(100, recv / 1070 * 100)}%;background:#fff"></i></div></button>`}
          <button class="tile" data-act="rt-go" data-v="agenda"><div class="t-h"><span class="icirc">${ic("cal", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v">${o}%</div><div class="t-l">Agenda ocupada hoje · ${Math.floor(free / 60)}h${free % 60 ? String(free % 60).padStart(2, "0") : ""} livres daqui pra frente</div></button>
          <div class="tile ${R.open ? "" : "done3k"}"><div class="t-h"><span class="icirc" style="${R.open ? "" : "color:var(--green)"}">${ic(R.open ? "bolt" : "check", 18, 2)}</span></div><div class="t-v">${R.open || "Tudo em dia"}</div><div class="t-l">${R.open ? "coisas precisam de você hoje" : "nada esperando por você"}</div></div>
        </div>
        <div class="dgrid hj3">
          <div class="rt3">${R.html}</div>
          <div class="rail3">
            ${Object.keys(S.arr).filter(id => ["agendado", "confirmado"].includes(stD(A(id)))).length ? `<h3>Na espera</h3><div class="tile grp wait3">${Object.entries(S.arr).filter(([id]) => ["agendado", "confirmado"].includes(stD(A(id)))).map(([id, t]) => { const a = A(id), busy = F3.team().find(x => x.p.id === a.pro);
              return `<div class="gr">${av(a.client, 36)}<div class="grow"><b>${a.client}</b><span class="s">chegou há ${now - t} min · ${hm(a.start)} com ${pro(a.pro).name} · ${busy?.k === "livre" ? "ela está livre" : "ela está ocupada"}</span></div><button class="pbtn sm purple" data-act="arr-start" data-id="${id}">Começar</button></div>`; }).join("")}</div>` : ""}
            <h3>Próximas chegadas <button class="linkbtn3" style="margin:0" data-act="rt-go" data-v="agenda" data-k="0">Ver agenda</button></h3>
            <div class="tile grp">${next.map(a => { const s = S.rt.conf[a.id] ? "confirmado" : stD(a);
              return `<div class="gr" data-act="dk-open" data-id="${a.id}" role="button" tabindex="0" style="cursor:pointer"><span class="hr4">${hm(a.start)}</span><div class="grow"><b>${a.client}</b><span class="s">${a.items.map(i => i[0]).join(" + ")} · ${pro(a.pro).name}</span>
                <div class="tg3" style="margin-top:4px">${S.arr[a.id] ? `<span class="tag live2">${ic("clock", 11, 2.4)}Na espera</span>` : s === "confirmado" ? `<span class="tag conf">${ic("check", 11, 2.4)}Confirmou</span>` : `<span class="tag wait">Não confirmou</span>`}${FIRST.includes(a.id) ? `<span class="tag live2">Primeira vez</span>` : ""}${CARE[a.id] ? `<span class="tag warn">${ic("alert", 11, 2.2)}Cuidado</span>` : ""}</div></div>${S.arr[a.id] ? "" : `<button class="pbtn sm soft" data-act="arr" data-id="${a.id}">Chegou</button>`}</div>`; }).join("")}</div>
            <h3>Equipe hoje</h3>
            <div class="tile grp">${tm.map(t => `<div class="gr"><span class="avr">${t.k === "atendimento" ? ring(t.pct, 46) : ""}${av(t.p.name, 36)}</span><div class="grow"><b>${t.p.name}</b><span class="s">${t.s}</span></div></div>`).join("")}<div class="gr" style="opacity:.6">${av("Lia", 36)}<div class="grow"><b>Lia · assistente</b><span class="s">folga hoje</span></div></div></div>
            <h3>Oportunidades</h3>
            <div class="tile grp">
              <div class="gr" data-act="rt-go" data-v="msg" data-k="fila" role="button" style="cursor:pointer"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("send", 16, 2)}</span><div class="grow"><b>${chamar} clientes para chamar de volta</b><span class="s">passaram do ritmo de visitas</span></div><span class="chev">${ic("chevR", 16)}</span></div>
              <div class="gr" data-act="rt-go" data-v="msg" data-k="fila" role="button" style="cursor:pointer"><span class="bi" style="background:var(--coral-50);color:var(--coral-d)">${ic("user", 16, 2)}</span><div class="grow"><b>Tatiane faz aniversário hoje</b><span class="s">mensagem com o presente do mês</span></div><span class="chev">${ic("chevR", 16)}</span></div>
            </div>
            <button class="tile tmrw3" data-act="rt-go" data-v="agenda" data-k="1"><span class="t-l" style="margin:0">Amanhã · quinta, 29</span><b>34 atendimentos · 78% ocupado</b><span class="s">6 clientes ainda sem confirmar · 2 primeira visita</span><span class="ne">${ic("ne", 16)}</span></button>
          </div>
        </div>
      </div>
      ${S.dk.panel ? `<div class="scrimd" data-act="dk-x"></div><aside class="tile paneld" role="dialog" aria-modal="true">${Panel()}</aside>` : ""}
      ${F3.opPanel?.() || ""}
      ${S.dk.notif ? `<div class="scrimd clear" data-act="dk-notif"></div><div class="tile notif3" role="dialog" aria-label="Notificações"><div class="t-l" style="margin:0 2px 8px">Notificações</div>${F3.NOTIF.gm.map(([i, b, t, w, n]) => `<div class="gr"><span class="bi" style="background:${n ? "var(--purple-50)" : "var(--fill)"};color:${n ? "var(--purple-d)" : "var(--ink-2)"}">${ic(i, 15, 2)}</span><div class="grow"><b>${b}</b><span class="s">${t}</span></div><span class="t-s">${w}</span></div>`).join("")}</div>` : ""}
      ${S.dk.cmd ? `<div class="scrimd" data-act="dk-cmd-x"></div><div class="tile cmdk" role="dialog" aria-modal="true"><div class="in">${ic("search", 20)}<input id="cmdq" autofocus placeholder="Buscar cliente, atendimento, pagamento ou ação" value="${S.dk.q}" autocomplete="off"><kbd>Esc</kbd></div><div class="res" id="cmdres">${CmdResults()}</div></div>` : ""}
    </div>`;
  }
  SCREENS["desk:hoje"] = Desk;
})();
