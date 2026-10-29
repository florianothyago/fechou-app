// Fechou · lab v2 — protótipo descartável, dados fictícios (data.js).
(() => {
  const D = window.LAB;

  // ---------- ícones ----------
  const P = {
    cal: '<rect x="3" y="4" width="18" height="18" rx="4"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    calplus: '<rect x="3" y="4" width="18" height="18" rx="4"/><path d="M16 2v4M8 2v4M3 10h18M12 13.5v5M9.5 16h5"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="4"/><path d="M3 10h18M16 15h1.5"/><path d="M7 6V5a2 2 0 0 1 2-2h8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    coins: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5A6 6 0 1 1 9.5 15.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    wa: '<path d="M3 21l1.6-4.8A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4l2.7.7a2 2 0 0 1 1.7 2z"/>',
    move: '<rect x="3" y="4" width="18" height="18" rx="4"/><path d="M16 2v4M8 2v4M3 10h18M8 16h7M13 14l2 2-2 2"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
    userx: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M17 8l5 5M22 8l-5 5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    pix: '<path d="m12 3 4 4-4 4-4-4zM12 13l4 4-4 4-4-4zM3 12l4-4 4 4-4 4zM13 12l4-4 4 4-4 4z"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>',
    quote: '<path d="M7 7h4v6H7zM13 7h4v6h-4zM7 13c0 2-1 3-2 4M13 13c0 2-1 3-2 4"/>',
    scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>'
  };
  const ic = (n, s = 20, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
  const av = (seed, s = 40) => `<img class="av" width="${s}" height="${s}" alt="" src="https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=e7e1f8,fde3e2,f3ead8,dff1e8" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'av',style:'width:${s}px;height:${s}px;display:grid;place-items:center;font-weight:700;color:#7A62C7',textContent:'${seed.slice(0, 1)}'}))">`;

  // ---------- utilidades ----------
  const brl = v => (v < 0 ? "− " : "") + Math.abs(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const hm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const first = n => n.split(" ")[0];
  const A = id => D.appts.find(a => a.id === id);
  const pro = id => D.pros.find(p => p.id === id);
  const OPEN = ["agendado", "confirmado", "atendimento"];

  // ---------- estado ----------
  const S = {
    view: "pro", tab: { pro: "hoje", gm: "hoje", gd: "hoje" },
    sheet: null, fresh: false, close: null, closed: {}, sim: "ok", filter: "all", panel: null, q: "", toast: "", counts: {}, lastScreen: ""
  };
  const st = a => (S.closed[a.id] ? "finalizado" : a.status);
  const isLate = a => a.late && !S.closed[a.id];
  const sumItems = items => items.reduce((t, [, v]) => t + v, 0);

  // ---------- divisão (demonstrativa; para a Carla reproduz a matriz comprovada no app) ----------
  function split(c) {
    const a = A(c.id), svc = sumItems(c.items.filter((_, i) => c.on[i]));
    const salao = Math.round(svc * 0.3 + (c.changed ? 3.5 : 0)), produto = Math.round(svc * 0.2), assist = a.assist ? 15 : 0;
    return [
      { k: "Você", who: pro(a.pro).name, v: svc - salao - produto - assist + c.tip, color: "var(--purple)", me: true },
      { k: "Salão", who: D.salon.name, v: salao, color: "#E9898F" },
      { k: "Produto", who: "Camila (fornecedora)", v: produto, color: "#F3C9A0" },
      ...(assist ? [{ k: "Assistente", who: "Dani", v: assist, color: "#BFD9C9" }] : [])
    ];
  }
  const total = c => sumItems(c.items.filter((_, i) => c.on[i])) + c.tip;

  // ---------- peças ----------
  const TAGS = { agendado: ["wait", "clock", "Agendado"], confirmado: ["conf", "check", "Confirmado"], atendimento: ["live2", "scissors", "Atendendo"], finalizado: ["ok", "check", "Fechado"], cancelado: ["bad", "ban", "Cancelado"], falta: ["warn", "userx", "Faltou"], bloqueio: ["wait", "lock", "Bloqueado"], late: ["warn", "alert", "Sem fechamento"], unsure: ["warn", "help", "Sem confirmação"] };
  const Tag = k => { const [c, i, l] = TAGS[k]; return `<span class="tag ${c}">${ic(i, 12, 2.2)}${l}</span>`; };
  const Count = (key, v) => `<span class="num" data-count="${key}" data-to="${v}">${brl(S.counts[key] ?? v)}</span>`;
  const Week = () => `<div class="week">${D.week.map(([d, n, c, today, off]) => `<button class="press ${off ? "off" : ""}" aria-pressed="${!!today}" data-act="toast" data-msg="Troca de dia: carrega a agenda do dia escolhido">${d}<b>${n}</b><span class="dots">${Array.from({ length: Math.min(c, 3) }, () => "<i></i>").join("")}</span></button>`).join("")}</div>`;

  function Row(a, o = {}) {
    const s = st(a), late = isLate(a);
    const right = a.items.length ? `<div class="v num">${brl(sumItems(a.items))}<small>${Tag(late ? "late" : s)}</small></div>` : `<div class="v">${Tag(s)}</div>`;
    const acts = OPEN.includes(s) ? `<div class="acts"><button class="a1" data-act="toast" data-msg="Abriria o WhatsApp de ${first(a.client)}">${ic("wa", 20)}WhatsApp</button><button class="a2" data-act="startclose" data-id="${a.id}">${ic("check", 20)}Fechar</button><button class="a3" data-act="toast" data-msg="Pediria confirmação: cancelar ${first(a.client)} às ${hm(a.start)}">${ic("ban", 20)}Cancelar</button></div>` : "";
    return `<div class="swipe">${acts}<div class="card-i" data-act="open" data-id="${a.id}" data-swipe="${acts ? 1 : 0}" tabindex="0" role="button" aria-label="${a.client}, ${hm(a.start)}">
      ${a.items.length ? av(a.client, 40) : `<span class="av" style="width:40px;height:40px;display:grid;place-items:center;background:#EEEBE5;color:#8A8D96">${ic("lock", 18)}</span>`}
      <div class="grow"><div class="n">${a.client}</div><div class="s">${a.items.length ? a.items.map(i => i[0]).join(" + ") : "Horário bloqueado"}${o.showPro ? " · " + pro(a.pro).name : ""}</div></div>${right}</div></div>`;
  }
  function Timeline(list, o = {}) {
    let html = '<div class="day">', nowDone = false, prev = null;
    const next = list.find(a => a.start > D.today.nowMin && OPEN.includes(st(a)));
    for (const a of list) {
      if (o.free && prev !== null && a.start - prev >= 30 && a.status !== "cancelado") html += `<div class="slot free"><div class="t">${hm(prev)}</div><span class="pin"></span><div class="freebox">${ic("spark", 18)}<span><b>${a.start - prev} min livres</b></span><button class="press" data-act="toast" data-msg="Link pessoal copiado. Compartilhe para preencher o horário.">Divulgar</button></div></div>`;
      if (!nowDone && a.start > D.today.nowMin) { html += `<div class="now"><span>${D.today.now}</span><i></i></div>`; nowDone = true; }
      const cls = st(a) === "finalizado" ? "done" : ["cancelado", "falta"].includes(st(a)) ? "off" : a.status === "bloqueio" ? "block" : "";
      html += `<div class="slot ${cls} ${next && next.id === a.id ? "isnext" : ""}"><div class="t">${hm(a.start)}<small>${hm(a.end)}</small></div><span class="pin"></span>${Row(a, o)}</div>`;
      if (a.status !== "cancelado") prev = Math.max(prev ?? 0, a.end);
    }
    return html + "</div>";
  }

  // ---------- PROFISSIONAL ----------
  const mine = () => D.appts.filter(a => a.pro === "bruna").sort((a, b) => a.start - b.start);
  const myGain = () => 40 + Object.entries(S.closed).filter(([id]) => A(id).pro === "bruna").reduce((t, [, c]) => t + c.me, 0);
  const myPlanned = () => mine().filter(a => OPEN.includes(st(a))).reduce((t, a) => t + Math.round(sumItems(a.items) * 0.5), 0);

  function ProHoje() {
    const list = mine(), work = list.filter(a => a.items.length && a.status !== "cancelado"), done = work.filter(a => st(a) === "finalizado").length;
    const next = list.find(a => a.start > D.today.nowMin && OPEN.includes(st(a)));
    return `<div class="top"><span class="av-ring">${av("Bruna", 46)}</span><div class="grow"><div class="hello">Bom dia, Bruna</div><div class="date">${D.today.short} · ${D.salon.name}</div></div><button class="icon-btn press" data-act="toast" data-msg="Avisos: reagendamentos e repasses">${ic("bell")}<span class="dot"></span></button></div>
      <div class="hero"><div class="lbl">Seus ganhos hoje</div><div class="big">${Count("progain", myGain())}</div>
        <div class="sub">+ ${brl(myPlanned())} previstos até o fim do dia</div>
        <div class="segbar">${work.map((a, i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")}</div>
        <div class="foot"><span>${done} de ${work.length} atendimentos</span><span>${done === work.length ? "Dia completo" : "Bora!"}</span></div></div>
      ${next ? NextCard(next) : `<div class="next" style="margin-top:16px;text-align:center;color:var(--ink-3)">Sem mais atendimentos hoje</div>`}
      <div class="h2"><h2>Seu dia</h2><span class="link">${work.length} atendimentos</span></div>${Week()}<div style="height:14px"></div>${Timeline(list, { free: true })}
      <p style="text-align:center;font-size:12px;color:var(--ink-3);margin-top:18px">Deslize um atendimento para a esquerda para ações rápidas</p>`;
  }
  function NextCard(a) {
    const mins = a.start - D.today.nowMin;
    return `<div class="h2"><h2>A seguir</h2><span class="live"><i></i>em ${mins} min</span></div><div class="next">
      <div class="row">${av(a.client, 52)}<div style="flex:1;min-width:0"><div class="name">${a.client}</div><div class="when">${hm(a.start)} – ${hm(a.end)} · ${a.visits}ª visita</div></div></div>
      <div class="chips">${a.items.map(([n, v], i) => `<span class="chip">${i ? "+ " : ""}${n} <b class="num">${brl(v)}</b></span>`).join("")}</div>
      ${a.note ? `<div class="quote">${ic("quote", 16)}<span>${a.note}</span></div>` : ""}
      <div class="btn-row"><button class="btn ghost sq press" data-act="toast" data-msg="Abriria o WhatsApp de ${first(a.client)}" aria-label="WhatsApp">${ic("wa", 22)}</button><button class="btn coral press" data-act="startclose" data-id="${a.id}">${ic("check", 20, 2.2)} Fechar comanda</button></div></div>`;
  }
  function ProGanhos() {
    const g = myGain(), max = 260;
    const today = Object.entries(S.closed).filter(([id]) => A(id).pro === "bruna").map(([id, c]) => ({ c: A(id).client, s: A(id).items.map(i => i[0]).join(" + "), v: c.me }));
    const feed = [{ day: "Hoje", rows: today.concat(D.proFeed[0].rows) }, ...D.proFeed.slice(1)];
    return `<div class="top"><div class="grow"><div class="hello">Ganhos</div><div class="date">${D.salon.name}</div></div><button class="icon-btn press" data-act="toast" data-msg="Semana | Mês">${ic("cal")}</button></div>
      <div class="balance"><div class="lbl">A receber do salão</div><div class="big">${Count("bal", 412 + g - 40)}</div><div class="sub">Último repasse ${brl(300)} · ontem, Pix</div></div>
      <div class="alert"><span class="ic">${ic("help", 20)}</span><div class="grow"><b>1 fechamento sem confirmação</b><span>Marina Alves · ontem 18:00</span></div><button class="press" data-act="toast" data-msg="Conferindo no servidor com o mesmo pedido…">Verificar</button></div>
      <div class="h2"><h2>Esta semana</h2><span class="link num">${brl(180 + 245 + g)}</span></div>
      <div class="next" style="padding:18px 14px 12px"><div class="bars">${D.proWeek.map(([d, v, isToday]) => { const val = isToday ? g : v; return `<div class="b ${isToday ? "today" : ""}">${val != null ? `<em class="num">${Math.round(val)}</em>` : ""}<i style="height:${val ? Math.max(8, val / max * 100) : 4}%;${val == null ? "background:#F2F0EB" : ""}"></i><span>${d}</span></div>`; }).join("")}</div></div>
      <div class="feed">${feed.map(d => `<div class="day-h">${d.day}</div><div class="panelbox">${d.rows.map(r => `
        <div class="li" data-act="receipt" role="button" tabindex="0" style="cursor:pointer">${r.payout ? `<span class="av" style="width:38px;height:38px;display:grid;place-items:center;background:var(--purple-50);color:var(--purple-d)">${ic("send", 18)}</span>` : av(r.c, 38)}<div class="grow"><div class="n">${r.c}</div><div class="s">${r.s}</div>${r.warn ? `<div style="margin-top:4px">${Tag("unsure")}</div>` : ""}</div><b class="num" style="color:${r.v < 0 ? "var(--ink-2)" : "var(--green)"}">${r.v > 0 ? "+ " : ""}${brl(r.v)}</b></div>`).join("")}</div>`).join("")}</div>`;
  }
  const ProHist = () => `<div class="top"><div class="grow"><div class="hello">Histórico</div><div class="date">Atendimentos e recibos</div></div></div>` + D.proFeed.map(d => `<div class="feed"><div class="day-h">${d.day}</div><div class="panelbox">${d.rows.filter(r => !r.payout).map(r => `<div class="li" data-act="receipt" role="button" tabindex="0" style="cursor:pointer">${av(r.c, 38)}<div class="grow"><div class="n">${r.c}</div><div class="s">${r.s}</div></div>${ic("chevR", 18)}</div>`).join("")}</div></div>`).join("");
  const ProPerfil = () => `<div style="text-align:center;padding-top:10px"><span class="av-ring" style="display:inline-block">${av("Bruna", 84)}</span><div style="font-size:22px;font-weight:700;margin-top:10px">Bruna</div><div style="color:var(--ink-3);font-size:13px">Cabelo · ${D.salon.name}</div></div>
    <div class="hero" style="margin-top:20px"><div class="lbl">Seu link de reserva</div><div style="font-weight:600;font-size:16px;margin-top:4px">fechou.app/studio-exemplo/bruna</div><div class="btn-row"><button class="btn press" style="background:#fff;color:var(--purple-d);flex:1" data-act="toast" data-msg="Link copiado">${ic("link", 18)} Copiar</button><button class="btn press" style="background:rgba(255,255,255,.2);color:#fff;flex:1" data-act="toast" data-msg="Compartilhar no WhatsApp ou Instagram">${ic("share", 18)} Compartilhar</button></div></div>
    <div class="h2"><h2>Serviços que você faz</h2></div><div class="chips">${["Corte", "Escova", "Coloração", "Hidratação", "Finalização"].map(s => `<span class="chip" style="background:#fff;box-shadow:var(--sh-1)">${s}</span>`).join("")}</div>`;

  // ---------- fechamento (mesmo componente para os dois papéis) ----------
  function startClose(id) { const a = A(id); S.close = { id, items: a.items.map(i => [...i]), on: a.items.map(() => true), tip: id === "a2" ? 30 : 0, method: null, phase: "edit", showSplit: false, changed: false, date: null, fresh: true }; S.sheet = null; S.panel = S.view === "gd" ? { close: true } : null; }
  function Closing(role) {
    const c = S.close, a = A(c.id), anim = c.fresh ? "anim" : ""; c.fresh = false;
    if (c.phase === "done") return Success(role, anim);
    const methods = [["Pix", "pix"], ["Crédito", "card"], ["Débito", "card"], ["Dinheiro", "cash"]];
    const sp = split(c), tot = total(c);
    const body = `
      ${c.phase === "incerto" ? `<div class="state warn" role="alert">${ic("help", 22)}<div><b>Não sabemos se foi gravado</b><p>A conexão caiu depois do envio. Não feche de novo: vamos conferir com o mesmo pedido.</p></div></div><div style="height:12px"></div>` : ""}
      ${c.phase === "erro" ? `<div class="state bad" role="alert">${ic("x", 22)}<div><b>Não foi gravado</b><p>Nada foi cobrado nem registrado. Pode tentar de novo com segurança.</p></div></div><div style="height:12px"></div>` : ""}
      ${c.changed ? `<div class="state info" role="status">${ic("refresh", 22)}<div><b>O preço mudou antes de confirmar</b><p>Hidratação agora custa ${brl(35)}. Nada foi cobrado. Confira o novo total.</p></div></div><div style="height:12px"></div>` : ""}
      <div class="next" style="padding:14px 16px;display:flex;align-items:center;gap:12px">${av(a.client, 48)}<div style="flex:1"><div style="font-weight:700;font-size:16px">${a.client}</div><div style="font-size:12.5px;color:var(--ink-3)">${hm(a.start)} – ${hm(a.end)} · ${a.visits || 1}ª visita${a.since ? " · desde " + a.since : ""}</div></div></div>
      <div class="label">O que foi feito <span>toque para tirar</span></div>
      <div class="panelbox">${c.items.map(([n, v], i) => `<div class="li"><div class="grow"><div class="n">${n}</div><div class="s">${i ? "Adicional" : "Serviço"}</div></div><b class="num" style="${c.on[i] ? "" : "color:var(--ink-3);text-decoration:line-through"}">${brl(v)}</b><button class="toggle" role="switch" aria-checked="${c.on[i]}" aria-label="${n}" data-act="item" data-i="${i}"></button></div>`).join("")}
        <button class="li" style="width:100%;color:var(--purple-d);font-weight:600" data-act="toast" data-msg="${role === "gestora" ? "Lista de serviços e adicionais do catálogo" : "Adicionar item pela profissional: decisão pendente"}">${ic("plus", 18, 2.2)} Adicionar item</button></div>
      <div class="label">Gorjeta <span>100% para quem atendeu</span></div>
      <div class="tips">${[0, 10, 20, 30].map(v => `<button class="tipb press" data-act="tip" data-v="${v}" aria-pressed="${c.tip === v}">${v ? brl(v).replace(",00", "") : "Sem"}<small>${v ? Math.round(v / Math.max(1, tot - c.tip) * 100) + "%" : "gorjeta"}</small></button>`).join("")}</div>
      <div class="label">Como pagou</div>
      <div class="pays">${methods.map(([m, i]) => `<button class="payb press" data-act="method" data-v="${m}" aria-pressed="${c.method === m}"><span class="ic">${ic(i, 18)}</span>${m}</button>`).join("")}</div>
      ${role === "gestora" && a.assist ? `<div class="label">Equipe neste atendimento</div><div class="panelbox"><div class="li">${av("Camila", 34)}<div class="grow"><div class="n">Camila</div><div class="s">Fornecedora do produto</div></div><button class="press" style="color:var(--purple-d);font-weight:600;font-size:13px" data-act="toast" data-msg="Escolher entre profissionais ativas">Trocar</button></div><div class="li">${av("Dani", 34)}<div class="grow"><div class="n">Dani</div><div class="s">Assistente</div></div><button class="press" style="color:var(--purple-d);font-weight:600;font-size:13px" data-act="toast" data-msg="Escolher entre profissionais ativas">Trocar</button></div></div>` : ""}
      <button class="reveal" data-act="showsplit" aria-expanded="${c.showSplit}">Ver como fica a divisão ${ic("chevD", 18)}</button>
      ${c.showSplit ? `<div class="next" style="margin-top:10px">${SplitView(sp, tot)}</div>` : ""}`;
    const label = c.phase === "sending" ? `<span class="spin"></span> Gravando…` : c.phase === "incerto" ? `${ic("refresh", 18)} Verificar agora` : c.method ? `Confirmar ${brl(tot)}` : "Escolha como pagou";
    return `<div class="full ${anim}"><div class="fhead"><button class="icon-btn press" data-act="closex" aria-label="Fechar">${ic("x")}</button><div style="flex:1"><div style="font-weight:700;font-size:17px">Fechar comanda</div><div style="font-size:12.5px;color:var(--ink-3)">${pro(a.pro).name} · hoje</div></div></div>
      <div class="fbody">${body}</div>
      <div class="ffoot"><div class="totalbar"><span>Total recebido</span><b class="num">${brl(tot)}</b></div><button class="btn coral block press" data-act="${c.phase === "incerto" ? "verify" : "confirm"}" ${!c.method || c.phase === "sending" ? "disabled" : ""}>${label}</button></div></div>`;
  }
  const SplitView = (sp, tot) => `<div style="display:flex;justify-content:space-between;font-size:13px;color:var(--ink-3)"><span>Divisão de ${brl(tot)}</span><span>prévia do servidor</span></div>
    <div class="splitbar">${sp.map((s, i) => `<i style="flex:${s.v};background:${s.color};animation-delay:${i * 60}ms"></i>`).join("")}</div>
    <div class="legend">${sp.map(s => `<div><i style="background:${s.color}"></i><span class="${s.me ? "me" : ""}">${s.k}<br><small style="color:var(--ink-3);font-weight:400">${s.who}</small></span><b class="num ${s.me ? "me" : ""}">${brl(s.v)}</b></div>`).join("")}</div>`;
  function Success(role, anim) {
    const c = S.close, a = A(c.id), sp = split(c), me = sp.find(s => s.me).v, tot = total(c), shown = role === "gestora" ? tot : me;
    const conf = anim ? `<div class="confetti">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#907AD6", "#F28482", "#F3C9A0", "#7FCFA4"][i % 4]};animation-delay:${(i % 7) * 60}ms"></i>`).join("")}</div>` : "";
    if (anim) S.counts["gain" + c.id] = 0;
    return `<div class="full ${anim}">${conf}<div class="fbody" style="padding-top:40px"><div class="success">
      <div class="check"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      <h2>Comanda fechada!</h2><div class="muted">${a.client} · ${c.method} · recibo nº 0412</div>
      <div class="gain"><small>${role === "gestora" ? "Recebido" : "Para você"}</small><b>+ ${Count("gain" + c.id, shown)}</b></div></div>
      <div class="next" style="margin-top:20px">${SplitView(sp, tot)}</div>
      <div class="next" style="margin-top:12px;text-align:center"><div style="font-weight:700">Já agendar o retorno de ${first(a.client)}?</div><div style="font-size:12.5px;color:var(--ink-3);margin-top:2px">Ela costuma voltar a cada 5 semanas</div>
        <div class="dates">${[["Ter", "02 dez"], ["Qua", "03 dez"], ["Sáb", "06 dez"]].map(([d, n]) => `<button class="press" data-act="date" data-v="${n}" aria-pressed="${c.date === n}">${n}<small>${d} · 10:30</small></button>`).join("")}</div>
        ${c.date ? `<div style="margin-top:10px;font-size:13px;color:var(--green);font-weight:600">${ic("check", 14, 2.4)} Pré-reserva enviada para ${first(a.client)} confirmar</div>` : ""}</div></div>
      <div class="ffoot"><button class="btn coral block press" data-act="closedone">Voltar ao dia</button></div></div>`;
  }

  // ---------- GESTORA (celular) ----------
  const recv = () => 125 + Object.values(S.closed).reduce((t, c) => t + c.total, 0);
  const planned = () => D.appts.filter(a => a.items.length && !["cancelado", "falta"].includes(a.status)).reduce((t, a) => t + sumItems(a.items), 0);
  function teamNow() {
    return D.pros.map(p => {
      const list = D.appts.filter(a => a.pro === p.id).sort((a, b) => a.start - b.start);
      const cur = list.find(a => a.start <= D.today.nowMin && a.end > D.today.nowMin && st(a) !== "cancelado");
      const nxt = list.find(a => a.start > D.today.nowMin && OPEN.includes(st(a)));
      const late = list.find(a => isLate(a));
      if (cur && cur.status === "bloqueio") return { p, cls: "late", d: `${cur.client} até ${hm(cur.end)}` };
      if (cur && st(cur) === "atendimento") return { p, cls: "busy", d: `Atendendo ${first(cur.client)} até ${hm(cur.end)}`, late };
      return { p, cls: "free", d: nxt ? `Livre · próxima ${hm(nxt.start)} ${first(nxt.client)}` : "Livre o resto do dia", late };
    });
  }
  function todo() {
    const t = [];
    if (!S.closed.c1) t.push({ i: "alert", c: "var(--amber)", bg: "var(--amber-50)", b: "Gabi Fontes passou sem fechamento", s: "Camila · 09:30 · Manicure", go: "Fechar", act: "startclose", id: "c1" });
    t.push({ i: "send", c: "var(--purple-d)", bg: "var(--purple-50)", b: "Repassar saldo da Bruna", s: `${brl(412)} disponível`, go: "Repassar", act: "toast", msg: "Repasse: valor, Pix e confirmação; recibo depois" });
    t.push({ i: "userx", c: "var(--amber)", bg: "var(--amber-50)", b: "Laura Pires não veio", s: "Camila · 08:30 · confirmar falta", go: "Confirmar", act: "toast", msg: "Marcar não compareceu (com confirmação)" });
    t.push({ i: "help", c: "var(--amber)", bg: "var(--amber-50)", b: "Fechamento sem confirmação", s: "Bruna · Marina Alves · ontem", go: "Verificar", act: "toast", msg: "Conferindo no servidor com o mesmo pedido…" });
    return t;
  }
  const Todo = () => `<div class="todo">${todo().map(t => `<div class="it"><span class="ic" style="background:${t.bg};color:${t.c}">${ic(t.i, 19)}</span><div class="grow"><b>${t.b}</b><span>${t.s}</span></div><button class="go press" data-act="${t.act}" data-id="${t.id || ""}" data-msg="${t.msg || ""}">${t.go}</button></div>`).join("")}</div>`;
  function GmHoje() {
    const work = D.appts.filter(a => a.items.length && a.status !== "cancelado"), done = work.filter(a => st(a) === "finalizado").length;
    return `<div class="top"><span class="av" style="width:46px;height:46px;display:grid;place-items:center;border-radius:15px;background:linear-gradient(135deg,var(--purple),var(--coral));color:#fff;font-weight:700">SE</span><div class="grow"><div class="hello">${D.salon.name}</div><div class="date">${D.today.short}</div></div><button class="icon-btn press" data-act="toast" data-msg="Avisos">${ic("bell")}<span class="dot"></span></button></div>
      <div class="hero"><div class="lbl">Recebido hoje</div><div class="big">${Count("recv", recv())}</div><div class="sub">de ${brl(planned())} previstos na agenda</div><div class="segbar">${work.map((_, i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")}</div><div class="foot"><span>${done} de ${work.length} fechados</span><span>${todo().length} pendências</span></div></div>
      <div class="h2"><h2>Equipe agora</h2><span class="link">${D.today.now}</span></div>
      <div class="team">${teamNow().map(m => `<div class="member ${m.cls}"><div class="st"><span class="ring"></span>${av(m.p.name, 52)}</div><div class="n">${m.p.name}</div><div class="d">${m.d}</div>${m.late ? `<div style="margin-top:8px">${Tag("late")}</div>` : ""}</div>`).join("")}</div>
      <div class="h2"><h2>Precisa de você</h2><span class="link">${todo().length}</span></div>${Todo()}
      <div class="h2"><h2>Próximos</h2><button class="link" data-act="tab" data-v="agenda">Ver agenda</button></div>
      <div style="display:flex;flex-direction:column;gap:8px">${D.appts.filter(a => a.start > D.today.nowMin && OPEN.includes(st(a))).sort((a, b) => a.start - b.start).slice(0, 3).map(a => Row(a, { showPro: true })).join("")}</div>`;
  }
  function GmAgenda() {
    const list = D.appts.filter(a => S.filter === "all" || a.pro === S.filter).sort((a, b) => a.start - b.start);
    return `<div class="top"><div class="grow"><div class="hello">Agenda</div><div class="date">${D.today.label}</div></div><button class="icon-btn press" data-act="toast" data-msg="Nova reserva: cliente, serviço, profissional e horário">${ic("plus")}</button></div>
      <div class="filters"><button class="all press" data-act="filter" data-v="all" aria-pressed="${S.filter === "all"}">Todas</button>${D.pros.map(p => `<button class="press" data-act="filter" data-v="${p.id}" aria-pressed="${S.filter === p.id}">${av(p.name, 30)}${p.name}</button>`).join("")}</div>
      ${Week()}<div style="height:14px"></div>${Timeline(list, { showPro: S.filter === "all", free: S.filter !== "all" })}`;
  }
  const GmClientes = () => `<div class="top"><div class="grow"><div class="hello">Clientes</div><div class="date">128 ativas · 9 para chamar de volta</div></div><button class="icon-btn press" data-act="toast" data-msg="Nova cliente">${ic("plus")}</button></div>
    <div class="search" style="width:auto;margin:0 0 14px">${ic("search", 18)}<input placeholder="Buscar por nome ou telefone" aria-label="Buscar cliente"></div>
    <div class="filters"><button class="all press" aria-pressed="true">Todas</button><button class="all press">Chamar de volta · 9</button><button class="all press">Aniversário · 2</button></div>
    <div class="panelbox">${D.clients.map(c => `<div class="li">${av(c.n, 44)}<div class="grow"><div class="n">${c.n}</div><div class="s">${c.visits} visitas · última ${c.last}</div><div style="margin-top:5px"><span class="tag ${c.tag[0]}">${c.tag[1]}</span></div></div><button class="icon-btn press" style="box-shadow:none;background:var(--green-50);color:var(--green)" data-act="toast" data-msg="WhatsApp de ${first(c.n)}" aria-label="WhatsApp">${ic("wa")}</button></div>`).join("")}</div>`;
  const GmFin = () => `<div class="top"><div class="grow"><div class="hello">Financeiro</div><div class="date">${D.today.short}</div></div><button class="icon-btn press" data-act="toast" data-msg="Dia | Mês">${ic("cal")}</button></div>
    <div class="balance"><div class="lbl">Caixa de hoje</div><div class="big">${Count("recv2", recv())}</div><div class="sub">Pix ${brl(80)} · Dinheiro ${brl(45)}${Object.keys(S.closed).length ? " · + fechamentos novos" : ""}</div></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px"><div class="next" style="padding:14px"><div style="font-size:12px;color:var(--ink-3)">A repassar</div><b class="num" style="font-size:19px">${brl(1240)}</b></div><div class="next" style="padding:14px"><div style="font-size:12px;color:var(--ink-3)">Lucro do salão (mês)</div><b class="num" style="font-size:19px">${brl(6830)}</b></div></div>
    <div class="h2"><h2>Precisa de você</h2></div>${Todo()}`;

  // ---------- GESTORA (computador) ----------
  const H0 = 480, H1 = 1140, PX = 66;
  function Board() {
    const h = (H1 - H0) / 60 * PX, cols = `64px repeat(${D.pros.length}, 1fr)`;
    const hours = []; for (let m = H0; m <= H1; m += 60) hours.push(m);
    return `<div class="board"><div class="bhead" style="grid-template-columns:${cols}"><div></div>${D.pros.map(p => { const n = D.appts.filter(a => a.pro === p.id && a.items.length && a.status !== "cancelado").length; return `<div>${av(p.name, 36)}<span>${p.name}<small>${p.role} · ${n} atend.</small></span></div>`; }).join("")}</div>
      <div class="bgrid" style="grid-template-columns:${cols};height:${h}px"><div class="hours">${hours.map(m => `<span style="top:${(m - H0) / 60 * PX}px">${hm(m)}</span>`).join("")}</div>
      ${D.pros.map(p => `<div class="col">${hours.map(m => `<div class="hl" style="top:${(m - H0) / 60 * PX}px"></div>`).join("")}${D.appts.filter(a => a.pro === p.id).map(a => { const s = st(a); const cls = s === "finalizado" ? "done" : s === "atendimento" ? "live" : isLate(a) ? "late" : ["cancelado", "falta"].includes(s) ? "off" : s === "bloqueio" ? "blk" : "";
        return `<button class="ev ${cls}" style="top:${(a.start - H0) / 60 * PX + 2}px;height:${(a.end - a.start) / 60 * PX - 4}px" data-act="open" data-id="${a.id}"><div class="n">${hm(a.start)} · ${a.client}</div><div class="s">${a.items.length ? a.items.map(i => i[0]).join(" + ") : "Bloqueado"}</div>${(a.end - a.start) >= 75 ? `<div style="margin-top:6px">${Tag(isLate(a) ? "late" : s)}</div>` : ""}</button>`; }).join("")}</div>`).join("")}
      <div class="nowl" data-t="${D.today.now}" style="top:${(D.today.nowMin - H0) / 60 * PX}px;left:64px"></div></div></div>`;
  }
  function Desk() {
    const nav = [["hoje", "home", "Hoje"], ["agenda", "cal", "Agenda"], ["clientes", "users", "Clientes"], ["financeiro", "coins", "Financeiro"], ["equipe", "user", "Equipe"], ["catalogo", "scissors", "Serviços"]];
    const work = D.appts.filter(a => a.items.length && a.status !== "cancelado"), done = work.filter(a => st(a) === "finalizado").length;
    let panel = "";
    if (S.panel && S.panel.close && S.close) panel = `<div class="dscrim" data-act="closex"></div><div class="dpanel">${Closing("gestora")}</div>`;
    else if (S.panel && S.panel.id) panel = `<div class="dscrim" data-act="dismiss"></div><div class="dpanel" style="padding:20px;overflow:auto"><button class="icon-btn press" style="margin-left:auto;display:grid;margin-bottom:6px" data-act="dismiss" aria-label="Fechar">${ic("x")}</button>${Detail(A(S.panel.id), "gestora")}</div>`;
    return `<div class="desk"><nav class="side" aria-label="Módulos"><div class="logo"><i>F</i><span class="lbl">Fechou</span></div>
      ${nav.map(([k, i, l]) => `<button data-act="${k === "hoje" ? "tab" : "toast"}" data-v="${k}" data-msg="${l}: mesmo padrão (lista + painel sobreposto)" aria-current="${S.tab.gd === k ? "page" : "false"}">${ic(i, 22)}<span class="lbl">${l}</span>${k === "hoje" ? `<span class="badge lbl">${todo().length}</span>` : ""}</button>`).join("")}
      <button data-act="toast" data-msg="Configurações">${ic("gear", 22)}<span class="lbl">Configurações</span></button>
      <div class="me">${av("Gestora", 44)}<span class="lbl"><b style="display:block;font-size:13.5px">Gestora</b><span style="font-size:12px;color:var(--ink-3)">${D.salon.name}</span></span></div></nav>
      <div class="dmain"><div class="dtop"><div><h1>Hoje</h1><div class="date">${D.today.label}</div></div>
        <div class="search">${ic("search", 18)}<input id="q" placeholder="Buscar cliente, atendimento, pagamento" value="${S.q}" autocomplete="off" aria-label="Busca"><kbd>/</kbd><div id="res"></div></div>
        <button class="btn purple press" style="height:44px" data-act="toast" data-msg="Nova reserva: cliente, serviço, profissional e horário em um painel">${ic("plus", 18, 2.2)} Nova reserva</button></div>
        <div class="dbody"><div><div class="kpis">
          <div class="kpi"><small>Recebido hoje</small><b>${Count("krecv", recv())}</b><div class="bar"><i style="width:${Math.round(recv() / planned() * 100)}%"></i></div></div>
          <div class="kpi"><small>Previsto na agenda</small><b class="num">${brl(planned())}</b></div>
          <div class="kpi"><small>Atendimentos</small><b class="num">${done} <span style="font-size:15px;color:var(--ink-3);font-weight:500">de ${work.length}</span></b><div class="bar"><i style="width:${done / work.length * 100}%"></i></div></div>
          <div class="kpi"><small>Ocupação da agenda</small><b class="num">68%</b><div class="bar"><i style="width:68%"></i></div></div></div>${Board()}</div>
        <aside class="rail"><div class="block"><h3>Equipe agora <span>${D.today.now}</span></h3><div class="who">${teamNow().map(m => `<div class="w"><div class="member ${m.cls}" style="width:auto;padding:0;box-shadow:none;background:none"><div class="st" style="width:40px;height:40px"><span class="ring"></span>${av(m.p.name, 40)}</div></div><div class="grow"><b>${m.p.name}</b><span>${m.d}</span></div></div>`).join("")}</div></div>
          <div class="block"><h3>Precisa de você <span>${todo().length}</span></h3>${Todo()}</div></aside></div></div>${panel}</div>`;
  }
  function Results() {
    const q = S.q.trim().toLowerCase(); if (!q) return "";
    const ap = D.appts.filter(a => a.items.length && a.client.toLowerCase().includes(q));
    const cl = D.clients.filter(c => c.n.toLowerCase().includes(q));
    return `<div class="results">${cl.length ? `<div class="g">Clientes</div>${cl.map(c => `<button data-act="toast" data-msg="Ficha de ${c.n}">${av(c.n, 28)}${c.n}<span>${c.visits} visitas</span></button>`).join("")}` : ""}
      ${ap.length ? `<div class="g">Atendimentos de hoje</div>${ap.map(a => `<button data-act="open" data-id="${a.id}">${av(a.client, 28)}${a.client} · ${a.items[0][0]}<span>${hm(a.start)} · ${pro(a.pro).name}</span></button>`).join("")}` : ""}
      ${!cl.length && !ap.length ? '<div class="g">Nada encontrado</div>' : ""}</div>`;
  }

  // ---------- detalhe / folhas ----------
  function Detail(a, role) {
    const s = st(a), open = OPEN.includes(s);
    return `<div style="display:flex;gap:14px;align-items:center;margin-bottom:6px">${a.items.length ? av(a.client, 60) : ""}<div><h3>${a.client}</h3><div style="font-size:13px;color:var(--ink-3);margin-top:2px">${hm(a.start)} – ${hm(a.end)} · ${pro(a.pro).name}</div><div style="margin-top:6px">${Tag(isLate(a) ? "late" : s)}</div></div></div>
      ${a.items.length ? `<div class="panelbox" style="margin-top:14px;box-shadow:none;background:var(--bg)">${a.items.map(([n, v]) => `<div class="li"><span class="grow">${n}</span><b class="num">${brl(v)}</b></div>`).join("")}<div class="li"><b class="grow">Total</b><b class="num">${brl(sumItems(a.items))}</b></div></div>` : ""}
      ${a.note ? `<div class="quote">${ic("quote", 16)}<span>${a.note}</span></div>` : ""}
      ${open ? `<div class="btn-row"><button class="btn soft sq press" data-act="toast" data-msg="WhatsApp" aria-label="WhatsApp">${ic("wa", 22)}</button><button class="btn soft sq press" data-act="toast" data-msg="Ligar" aria-label="Ligar">${ic("phone", 20)}</button><button class="btn coral press" data-act="startclose" data-id="${a.id}">${ic("check", 20, 2.2)} Fechar comanda</button></div>
      <div class="menu">${role === "gestora" ? `<button class="press" data-act="toast" data-msg="Escolher novo horário"><span class="ic">${ic("move", 19)}</span><span>Reagendar<small>Mesma profissional, novo horário</small></span></button><button class="press" data-act="toast" data-msg="Confirmação de falta"><span class="ic">${ic("userx", 19)}</span><span>Não compareceu</span></button>` : ""}
        <button class="press danger" data-act="toast" data-msg="Pediria confirmação com cliente, horário e valor"><span class="ic">${ic("ban", 19)}</span><span>Cancelar atendimento</span></button></div>` :
      s === "finalizado" ? `<button class="btn soft block press" style="margin-top:16px" data-act="receipt">${ic("receipt", 18)} Ver recibo e divisão</button>` : a.status === "bloqueio" ? `<button class="btn soft block press" style="margin-top:16px" data-act="toast" data-msg="Bloqueio removido">${ic("lock", 18)} Remover bloqueio</button>` : ""}`;
  }
  function Sheet(role) {
    if (!S.sheet) return "";
    const anim = S.fresh ? "anim" : ""; S.fresh = false;
    let inner = "";
    if (S.sheet.t === "detail") inner = Detail(A(S.sheet.id), role);
    else if (S.sheet.t === "fab") inner = `<h3>O que você quer fazer?</h3><div class="menu"><button class="press" data-act="toast" data-msg="Escolha o intervalo e confirme"><span class="ic">${ic("lock", 19)}</span><span>Bloquear horário<small>Ninguém reserva nesse intervalo</small></span></button><button class="press" data-act="toast" data-msg="Link copiado"><span class="ic">${ic("share", 19)}</span><span>Divulgar meu link<small>Preencha os horários livres</small></span></button></div>`;
    else if (S.sheet.t === "receipt") inner = `<h3>Recibo</h3><div style="font-size:13px;color:var(--ink-3);margin:2px 0 14px">Ana Ribeiro · Corte · hoje 09:45 · Pix</div>${SplitView([{ k: "Você", who: "Bruna", v: 40, color: "var(--purple)", me: true }, { k: "Salão", who: D.salon.name, v: 24, color: "#E9898F" }, { k: "Produto", who: "Salão", v: 16, color: "#F3C9A0" }], 80)}`;
    return `<div class="scrim" data-act="dismiss"></div><div class="sheet ${anim}" role="dialog" aria-modal="true"><div class="grab"></div>${inner}</div>`;
  }

  // ---------- molduras ----------
  const Status = () => `<div class="statusbar"><span>10:20</span><span class="island"></span><span class="sig">${ic("chart", 15, 2.4)}<svg width="24" height="12" viewBox="0 0 24 12"><rect x=".5" y=".5" width="20" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="2" y="2" width="15" height="8" rx="1.5" fill="currentColor"/></svg></span></div>`;
  function Phone(screenKey, body, nav, role) {
    const enter = screenKey !== S.lastScreen ? "enter" : ""; S.lastScreen = screenKey;
    const full = S.close && S.view !== "gd" ? Closing(role) : "";
    return `<div class="phone">${Status()}<div class="scroll ${enter}" data-scroll>${body}</div>${nav}${Sheet(role)}${full}</div>`;
  }
  const Nav = (items, cur, fab) => `<nav class="nav" aria-label="Navegação">${items.slice(0, 2).map(([k, i, l]) => `<button class="press" data-act="tab" data-v="${k}" aria-current="${cur === k ? "page" : "false"}">${ic(i, 23)}${l}</button>`).join("")}<button class="fab" data-act="${fab[0]}" data-v="${fab[2] || ""}" aria-label="${fab[3]}">${ic(fab[1], 26, 2.2)}</button>${items.slice(2).map(([k, i, l]) => `<button class="press" data-act="tab" data-v="${k}" aria-current="${cur === k ? "page" : "false"}">${ic(i, 23)}${l}</button>`).join("")}</nav>`;

  const SIM = () => `<div class="sim"><b>Simular ao confirmar</b>${[["ok", "Gravou normalmente"], ["incerto", "Conexão caiu (incerto)"], ["mudou", "Preço mudou antes"], ["erro", "Falhou antes de gravar"]].map(([k, l]) => `<button data-act="sim" data-v="${k}" aria-pressed="${S.sim === k}">${l}</button>`).join("")}<hr>
    <p>${{ pro: "Feche a comanda da <b>Carla</b>. Deslize um atendimento para a esquerda. Depois veja <b>Ganhos</b>.", gm: "Veja <b>Equipe agora</b> e <b>Precisa de você</b>. Feche a Gabi pela pendência e veja o caixa subir.", gd: "Passe o mouse na barra lateral. Clique num atendimento. Tecle <b>/</b> e busque \"ca\"." }[S.view]}</p>
    <button data-act="reset">Recomeçar do zero</button></div>`;

  // ---------- render ----------
  const root = document.getElementById("app");
  function render() {
    const sc = root.querySelector("[data-scroll]"), keep = sc ? sc.scrollTop : 0, key = S.view + S.tab[S.view];
    let stage;
    if (S.view === "pro") stage = Phone("pro" + S.tab.pro, { hoje: ProHoje, ganhos: ProGanhos, historico: ProHist, perfil: ProPerfil }[S.tab.pro](), Nav([["hoje", "home", "Hoje"], ["ganhos", "wallet", "Ganhos"], ["historico", "receipt", "Histórico"], ["perfil", "user", "Perfil"]], S.tab.pro, ["fab", "plus", "", "Ações rápidas"]), "pro");
    else if (S.view === "gm") stage = Phone("gm" + S.tab.gm, { hoje: GmHoje, agenda: GmAgenda, clientes: GmClientes, financeiro: GmFin }[S.tab.gm](), Nav([["hoje", "chart", "Hoje"], ["clientes", "users", "Clientes"], ["financeiro", "coins", "Financeiro"], ["config", "gear", "Config"]], S.tab.gm, ["tab", "calplus", "agenda", "Agenda"]), "gestora");
    else stage = Desk();
    root.innerHTML = `<div class="labbar"><span class="brand"><i>F</i>Fechou</span><div class="seg">${[["pro", "Profissional"], ["gm", "Gestora · celular"], ["gd", "Gestora · computador"]].map(([k, l]) => `<button data-act="view" data-v="${k}" aria-pressed="${S.view === k}">${l}</button>`).join("")}</div><span class="tag">Protótipo · dados e avatares fictícios</span></div>
      <div class="stage">${stage}${SIM()}</div>${S.toast ? `<div class="toast" role="status">${S.toast}</div>` : ""}`;
    const nsc = root.querySelector("[data-scroll]"); if (nsc && render.key === key) nsc.scrollTop = keep; render.key = key;
    const r = document.getElementById("res"); if (r) r.innerHTML = Results();
    animateCounts(); bindSwipes();
  }
  function animateCounts() {
    root.querySelectorAll("[data-count]").forEach(el => {
      const k = el.dataset.count, to = +el.dataset.to, from = S.counts[k] ?? 0;
      S.counts[k] = to; if (from === to) { el.textContent = brl(to); return; }
      el.textContent = brl(from);
      const t0 = performance.now(), dur = 900;
      const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = brl(Math.round((from + (to - from) * e) * 100) / 100); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  // deslizar para a esquerda revela ações (WhatsApp, Fechar, Cancelar)
  let openSwipe = null;
  const shut = el => { el.style.transform = ""; if (openSwipe === el) openSwipe = null; setTimeout(() => el.parentElement && el !== openSwipe && el.parentElement.classList.remove("reveal"), 330); };
  function bindSwipes() {
    root.querySelectorAll('.card-i[data-swipe="1"]').forEach(el => {
      let x0 = null, dx = 0, base = 0;
      el.addEventListener("pointerdown", e => { x0 = e.clientX; base = el === openSwipe ? -234 : 0; dx = 0; el.classList.add("dragging"); });
      el.addEventListener("pointermove", e => { if (x0 === null) return; dx = e.clientX - x0; if (Math.abs(dx) > 6) { el.setPointerCapture(e.pointerId); el.parentElement.classList.add("reveal"); } el.style.transform = `translateX(${Math.min(0, Math.max(-260, base + dx))}px)`; });
      const end = () => { if (x0 === null) return; el.classList.remove("dragging"); const pos = base + dx; x0 = null;
        if (openSwipe && openSwipe !== el) shut(openSwipe);
        if (pos < -80) { el.style.transform = "translateX(-234px)"; openSwipe = el; } else shut(el);
        el.dataset.moved = Math.abs(dx) > 6 ? "1" : ""; };
      el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    });
  }
  let tt; const toast = m => { S.toast = m; render(); clearTimeout(tt); tt = setTimeout(() => { S.toast = ""; render(); }, 2400); };

  // ---------- eventos ----------
  root.addEventListener("click", e => {
    const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
    if (el.dataset.moved) { el.dataset.moved = ""; return; }
    if (openSwipe && !el.closest(".swipe .acts")) { const wasCard = el === openSwipe; shut(openSwipe); if (wasCard) return; }
    const act = el.dataset.act, v = el.dataset.v, id = el.dataset.id;
    const c = S.close;
    switch (act) {
      case "view": Object.assign(S, { view: v, sheet: null, close: null, panel: null, q: "" }); break;
      case "tab": if (v === "config") return toast("Config abre a gaveta de configurações atual"); S.tab[S.view] = v; S.sheet = null; S.panel = null; break;
      case "open": S.q = ""; if (S.view === "gd") S.panel = { id }; else { S.sheet = { t: "detail", id }; S.fresh = true; } break;
      case "fab": S.sheet = { t: "fab" }; S.fresh = true; break;
      case "receipt": S.sheet = { t: "receipt" }; S.fresh = true; S.panel = null; break;
      case "dismiss": S.sheet = null; S.panel = null; break;
      case "startclose": openSwipe = null; startClose(id); break;
      case "closex": if (c && c.phase === "sending") return; S.close = null; S.panel = null; break;
      case "item": c.on[+el.dataset.i] = !c.on[+el.dataset.i]; break;
      case "tip": c.tip = +v; break;
      case "method": c.method = v; break;
      case "showsplit": c.showSplit = !c.showSplit; break;
      case "date": c.date = v; break;
      case "confirm": case "verify": {
        if (act === "confirm" && S.sim === "mudou" && !c.changed) { c.changed = true; c.items = c.items.map(([n, p]) => [n, n === "Hidratação" ? 35 : p]); break; }
        const prev = c.phase; c.phase = "sending"; render();
        setTimeout(() => {
          if (act === "confirm" && S.sim === "incerto" && prev !== "incerto") c.phase = "incerto";
          else if (act === "confirm" && S.sim === "erro" && prev !== "erro") c.phase = "erro";
          else { c.phase = "done"; c.fresh = true; S.closed[c.id] = { total: total(c), me: split(c).find(s => s.me).v }; }
          render();
        }, 1000);
        return;
      }
      case "closedone": S.close = null; S.panel = null; break;
      case "filter": S.filter = v; break;
      case "sim": S.sim = v; break;
      case "toast": return toast(el.dataset.msg);
      case "reset": location.reload(); return;
    }
    render();
  });
  root.addEventListener("input", e => { if (e.target.id === "q") { S.q = e.target.value; document.getElementById("res").innerHTML = Results(); } });
  root.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches('[role="button"]')) e.target.click(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { if (S.close && !["sending", "done"].includes(S.close.phase)) { S.close = null; S.panel = null; } S.sheet = null; if (!S.close) S.panel = null; S.q = ""; render(); }
    if (e.key === "/" && S.view === "gd" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); document.getElementById("q").focus(); }
  });
  render();
})();
