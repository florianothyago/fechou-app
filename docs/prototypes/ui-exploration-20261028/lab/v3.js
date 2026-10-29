// Fechou · lab v3 — kit visual + Hoje da profissional + Hoje da gestora (celular).
// Protótipo descartável com dados fictícios (data.js). Decisões em ../references/visual.html.
(() => {
  const D = window.LAB, P = window.ICONS;
  const ic = (n, s = 20, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
  // ilustrações do DiceBear só no servidor local; publicado (CSP bloqueia imagens externas) usa iniciais
  const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const AVBG = ["#E7E1F8", "#FDE3E2", "#F3EAD8", "#DFF1E8"];
  const avInit = (seed, s) => `<span class="av" style="width:${s}px;height:${s}px;display:inline-grid;place-items:center;font-weight:600;font-size:${Math.round(s * .38)}px;color:#5B4A99;background:${AVBG[[...seed].reduce((t, c) => t + c.charCodeAt(0), 0) % 4]}">${seed.split(" ").map(w => w[0]).slice(0, 2).join("")}</span>`;
  const av = (seed, s = 40) => !LOCAL ? avInit(seed, s) : `<img class="av" width="${s}" height="${s}" alt="" src="https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seed)}&backgroundColor=e7e1f8,fde3e2,f3ead8,dff1e8" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'av',style:'width:${s}px;height:${s}px;display:grid;place-items:center;font-weight:700;color:#7A62C7',textContent:'${seed.slice(0, 1)}'}))">`;
  const hm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const first = n => n.split(" ")[0];
  const sum = items => items.reduce((t, [, v]) => t + v, 0);
  const A = id => D.appts.find(a => a.id === id);
  const pro = id => D.pros.find(p => p.id === id);

  // valor com centavos menores; erro nunca vira R$ 0
  function amt(v, cls = "") {
    if (v == null) return `<span class="amt err"><span class="cur">R$</span>—<span class="ct">,—</span></span>`;
    const [i, c] = Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(",");
    return `<span class="amt ${cls}">${v < 0 ? "−" : ""}<span class="cur">R$</span>${i}<span class="ct">,${c}</span></span>`;
  }
  const brl = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const CU = (key, v, cls = "") => `<span data-cu="${key}" data-to="${v}" data-cls="${cls}">${amt(S.shown[key] ?? 0, cls)}</span>`;
  const ring = (p, s = 36) => `<svg class="ring" width="${s}" height="${s}" viewBox="0 0 36 36" aria-hidden="true"><circle class="bg" cx="18" cy="18" r="15"/><circle class="fg" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - p}"/></svg>`;
  const TAGS = { agendado: ["wait", "clock", "Agendado"], confirmado: ["conf", "check", "Confirmado"], atendimento: ["live2", "scissors", "Atendendo"], finalizado: ["ok", "check", "Fechado"], cancelado: ["bad", "ban", "Cancelado"], falta: ["warn", "userx", "Não veio"], bloqueio: ["wait", "lock", "Bloqueado"], unsure: ["warn", "help", "Sem confirmação"], late: ["warn", "alert", "Atrasada"] };
  const Tag = k => { const [c, i, l] = TAGS[k]; return `<span class="tag ${c}">${ic(i, 12, 2.2)}${l}</span>`; };

  // ---------- simulações (pontos críticos) ----------
  const SIMS = {
    "pro:hoje": [
      ["normal", "Dia normal · 10:20", 620, "Destaque fixo: ganhos do dia. A próxima cliente fica logo abaixo, com contagem regressiva e o botão de fechar."],
      ["late", "Cliente atrasada · 10:45", 645, "A Carla não chegou. Dá para avisar pelo WhatsApp, marcar <b>Não veio</b> (decidido: a profissional marca e a gestora pode desfazer) ou <b>Chegou</b>. Se ela começar atrasada, o app mostra o efeito no resto do dia."],
      ["over", "Passou do horário · 12:10", 730, "O atendimento passou do previsto. O app mostra quanto passou e o que isso afeta (o almoço), sem alarme e com o fechar à mão."],
      ["offline", "Sem internet", 620, "Os valores mostram a hora do último dado e nada vira R$ 0. Fechar comanda fica bloqueado, porque a fila sem internet ainda não foi decidida."],
      ["unsure", "Fechamento incerto", 620, "A conexão caiu ao fechar a Ana. O valor fica sublinhado como <b>sem confirmação</b> até verificar com o servidor."]
    ],
    "gm:dash": [
      ["pend", "Com pendências", 620, "4 pendências. O destaque roxo fica em <b>Precisa de você</b>. Resolva uma por uma; quando acabar, o destaque passa sozinho para o dinheiro."],
      ["clear", "Tudo resolvido", 620, "Sem pendências: o destaque vai para <b>Recebido hoje</b>, com o anel de dia em dia completo."],
      ["offline", "Sem internet", 620, "Valores com a hora do último dado e ações bloqueadas com o motivo. Nenhum número vira zero."],
      ["loading", "Carregando", 620, "Esqueleto com o mesmo formato dos blocos: a tela não pula quando os dados chegam."]
    ]
  };
  // cada tela tem uma chave "visão:tela"; Hoje guarda a simulação em S.sim.pro / S.sim.gm
  const slot = k => k === "pro:hoje" ? "pro" : k === "gm:dash" ? "gm" : k;
  const key = () => S.view === "kit" ? "kit" : `${S.view}:${S.over[S.view] || S.tab[S.view]}`;
  const getSim = (k = key()) => { const l = SIMS[k]; return l ? (S.sim[slot(k)] ?? l[0][0]) : null; };
  const simOf = () => { const l = SIMS[key()]; return l ? l.find(s => s[0] === getSim()) || l[0] : null; };
  const NOW = () => simOf()?.[2] ?? 620;
  const SCREENS = {}, ACTS = {}, SHEETS = {}, INFO = {}, RESETS = [], KEYS = [];

  // ---------- estado ----------
  const fresh = () => ({ pro: { arrived: false, noshow: false, verify: "idle", busy: false }, gm: { filter: "pend", done: {}, recv: 125, closed: 1, pay: null, busy: null } });
  const S = { view: "pro", tab: { pro: "hoje", gm: "dash", desk: "hoje", cli: "reserva", onb: "start" }, over: {}, sim: { pro: "normal", gm: "pend" }, ...fresh(), sheet: null, ut: null, shown: {}, fresh: true, kit: { over: false, ease: false } };
  let utTimer, toastTimer;

  // ================= PROFISSIONAL =================
  const mine = () => D.appts.filter(a => a.pro === "bruna").sort((a, b) => a.start - b.start);
  function carlaStatus() {
    const sim = S.sim.pro, p = S.pro;
    if (sim === "late") return p.noshow ? "falta" : p.arrived ? "atendimento" : "late";
    if (sim === "over") return "atendimento";
    return "confirmado";
  }
  const stOf = a => S.closedIds?.[a.id] ? "finalizado" : a.id === "a2" ? carlaStatus() : a.id === "a1" && S.sim.pro === "unsure" && S.pro.verify !== "ok" ? "unsure" : a.status;

  function ProHoje() {
    const sim = S.sim.pro, off = sim === "offline", uns = sim === "unsure" && S.pro.verify !== "ok";
    const done = 1 + (S.closedIds?.a2 ? 1 : 0), work = 4;
    return `
      ${Head("Bruna", off, `<button class="cbtn" data-act="notif" aria-label="Notificações">${ic("bell", 19)}<span class="dot"></span></button>`)}
      <div class="tile gl hero3">
        <div class="t-h"><span class="lbl">Seus ganhos hoje</span>${off ? `<span class="stalebadge">${ic("cloud", 12, 2.2)}valor de 10:16</span>` : `<button class="ne" data-act="tab" data-v="ganhos" aria-label="Abrir ganhos">${ic("ne", 20)}</button>`}</div>
        <div class="t-v">${CU("pgain", 40 + (S.closedIds?.a2?.me || 0), off ? "stale" : uns ? "unsure" : "")}</div>
        <div class="prog" aria-label="${done} de ${work} atendimentos">${Array.from({ length: work }, (_, i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")}</div>
        <div class="gpills"><span class="gpill">${done} de ${work} atendimentos</span><span class="gpill">Até 18h ≈ ${brl(220).replace(",00", "")}</span>${uns ? `<span class="gpill">${ic("help", 13, 2.2)}1 sem confirmação</span>` : ""}</div>
      </div>
      ${sim === "unsure" ? Unsure() : ""}
      ${NextTile()}
      ${QuickActs([["calplus", "Marcar horário", "nv-open"], ["lock", "Bloquear horário", "blq"], ["share", "Divulgar horário livre", "toast", "Abriria o compartilhar com seu link no horário livre 16:15–18:00"]])}
      <div class="sh"><h2>Agenda de hoje</h2><button data-act="toast" data-msg="Agenda da semana da profissional: mesma grade da agenda da gestora">Ver semana</button></div>
      ${Agenda()}
      <div class="sh"><h2>Sugestões</h2><span style="font-size:12px;color:var(--ink-3)">calculadas da sua agenda</span></div>
      <div class="sugs">
        ${Sug("lav", "spark", "Horário livre", "1h45 livre hoje às 16:15", "A Fernanda cancelou a escova das 17:00.", "Divulgar horário", "Abriria o compartilhar com o seu link de reserva já no horário das 16:15")}
        ${Sug("cor", "users", "Cliente sumida", "Renata não vem há 58 dias", "Costuma voltar a cada 5 semanas · Corte", "Chamar no WhatsApp", "Abriria o WhatsApp da Renata com uma mensagem pronta")}
      </div>`;
  }
  // cabeçalho compacto: avatar, data + estado da sincronização numa linha, saudação e ações
  const Head = (name, off, right) => `<header class="hd2"><span class="av-ring">${av(name, 42)}</span><div class="grow"><div class="eyebrow">${D.today.short} · ${SyncInline(off)}</div><h1 class="ttl">Bom dia, ${name}</h1></div>${right}</header>`;
  function SyncInline(off) {
    if (!off) return `<span class="sdot"></span>Atualizado agora`;
    const busy = S.pro.busy || S.gm.busy === "sync";
    return `<span class="sdot off ${busy ? "busy" : ""}"></span>Sem internet · 10:16 <button data-act="retry">${busy ? "Tentando…" : "Tentar"}</button>`;
  }
  function Unsure() {
    const v = S.pro.verify;
    if (v === "ok") return `<div class="ban ok"><span class="bi">${ic("check", 18, 2.2)}</span><div class="grow"><b>Fechamento da Ana confirmado</b><span class="s">Corte · ${brl(80)} · gravado às 09:45</span></div></div>`;
    return `<div class="ban"><span class="bi">${ic("help", 18, 2)}</span><div class="grow"><b>Fechamento da Ana sem confirmação</b><span class="s">Corte · ${brl(80)} · conexão caiu às 09:45</span></div><button class="pbtn sm dark" data-act="verify" ${v === "busy" ? "disabled" : ""}>${v === "busy" ? `<span class="spin2"></span>` : "Verificar"}</button></div>`;
  }
  // ações rápidas do Início: o que se faz várias vezes por dia, sem depender do horário atual
  const QuickActs = items => `<div class="qa3">${items.map(([i, l, act, msg], k) => `<button class="tile ${k ? "" : "main"}" data-act="${act}" ${msg ? `data-msg="${msg}"` : ""}><span class="bi">${ic(i, 17, 2)}</span><b>${l}</b></button>`).join("")}</div>`;
  function NextTile() {
    const sim = S.sim.pro, p = S.pro, carla = A("a2");
    const who = (a, line) => `<div class="nx-who">${av(a.client, 48)}<div><b>${a.client}</b><span>${line}</span></div></div>`;
    const svc = a => `<div class="svcl">${a.items.map(([n, v]) => `<div><span>${n}</span><b>${brl(v)}</b></div>`).join("")}</div>`;
    const close = (dis) => `<button class="cbtn wa" data-act="toast" data-msg="Abriria o WhatsApp da Carla" aria-label="WhatsApp">${ic("wa", 20)}</button><button class="pbtn coral" data-act="open-close" data-id="a2" ${dis ? "disabled" : ""}>${ic("receipt", 18)}Fechar comanda</button>`;
    if ((sim === "late" && p.noshow) || S.closedIds?.a2) {
      const d = A("a4");
      return `<div class="tile nx"><div class="t-h"><span class="lbl">${ic("clock", 16, 2)}A seguir</span><span class="cd"><i></i>em 2h45</span></div>${who(d, "13:30 – 14:15 · 15ª visita")}${svc(d)}<div class="acts3"><button class="cbtn wa" data-act="toast" data-msg="Abriria o WhatsApp da Débora" aria-label="WhatsApp">${ic("wa", 20)}</button>${p.noshow ? `<button class="pbtn soft" style="flex:1" data-act="toast" data-msg="Abriria o compartilhar com o horário 10:30–12:00 liberado">${ic("share", 17)}Divulgar 10:30 livre</button>` : `<button class="pbtn soft" style="flex:1" data-act="toast" data-msg="Abre os detalhes da Débora">Ver detalhes</button>`}</div></div>`;
    }
    if (sim === "late" && !p.arrived) {
      return `<div class="tile nx"><div class="t-h"><span class="lbl">${ic("clock", 16, 2)}A seguir</span><span class="cd warn"><i></i>15 min de atraso</span></div>${who(carla, "Marcada para 10:30 · 9ª visita")}${svc(carla)}
        <div class="acts3"><button class="cbtn wa" data-act="toast" data-msg="Abriria o WhatsApp: “Oi Carla, tudo bem? Estamos te esperando 😊”" aria-label="Avisar no WhatsApp">${ic("wa", 20)}</button><button class="pbtn soft" data-act="noshow">${ic("userx", 17)}Não veio</button><button class="pbtn coral" data-act="arrive">${ic("check", 18, 2.2)}Chegou</button></div></div>`;
    }
    if (sim === "over" || p.arrived) {
      const over = sim === "over", late = sim === "late";
      const pct = over ? 100 : 2, left = over ? "+10 min" : late ? "termina ≈ 12:15" : "termina ≈ 12:00";
      const msg = over ? "Passou 10 min do previsto. Seu almoço fica com <b>50 min</b> · Débora 13:30 sem atraso." : late ? "Começou 15 min depois. Seu almoço fica com <b>45 min</b> · Débora 13:30 sem atraso." : "Começou no horário. A gestora e a recepção veem que você está atendendo.";
      return `<div class="tile nx"><div class="t-h"><span class="lbl">${ic("scissors", 16, 2)}Em atendimento</span><span class="cd ${over ? "warn" : "live"}"><i></i>${over ? "+10 min" : "agora"}</span></div>${who(carla, "Coloração + Hidratação")}
        <div class="run ${over ? "over" : ""}"><div class="bar"><i style="width:${pct}%"></i></div><div class="lg"><span>${over || !late ? "10:30" : "10:45"}</span><span>${left}</span></div></div>
        <div class="imp2">${ic("clock", 16, 2)}<span>${msg}</span></div>
        <div class="acts3">${close(false)}</div></div>`;
    }
    const off = sim === "offline";
    return `<div class="tile nx"><div class="t-h"><span class="lbl">${ic("clock", 16, 2)}A seguir</span><span class="cd"><i></i>em 10 min</span></div>${who(carla, "10:30 – 12:00 · 9ª visita · desde mar/2025")}${svc(carla)}
      <div class="quote2">${ic("quote", 15, 2)}<span>${carla.note}</span></div>${carla.care ? `<div class="imp2">${ic("alert", 16, 2)}<span><b>Cuidado:</b> ${carla.care}</span></div>` : ""}
      ${carla.tech ? `<div class="imp2 tech">${ic("scissors", 16, 2)}<span><b>Da última vez:</b> ${carla.tech}</span></div>` : ""}
      <div class="acts3"><button class="cbtn wa" data-act="toast" data-msg="Abriria o WhatsApp da Carla" aria-label="WhatsApp">${ic("wa", 20)}</button><button class="pbtn purple" data-act="arrive" ${off ? "disabled" : ""}>${ic("check", 18, 2.2)}Chegou · começar</button></div>
      ${off ? `<div class="t-s" style="margin-top:10px">Fechar comanda precisa de internet. Nada se perde: o atendimento continua aberto.</div>` : ""}</div>`;
  }
  function Agenda() {
    const now = NOW(), rows = [];
    let placed = false;
    for (const a of mine()) {
      if (!placed && a.start > now) { rows.push(`<div class="nowr"><b>${hm(now)}</b><i></i></div>`); placed = true; }
      const s = stOf(a), [c] = TAGS[s];
      rows.push(`<div class="ar ${s === "cancelado" ? "dim" : ""}"><span class="h">${hm(a.start)}</span><span class="d ${c}"></span><div><div class="n">${a.items.length ? a.client : a.client}</div><div class="s">${a.items.length ? a.items.map(i => i[0]).join(" + ") : "Bloqueio"} · ${hm(a.end)}</div></div>${Tag(s)}</div>`);
    }
    if (!placed) rows.push(`<div class="nowr"><b>${hm(now)}</b><i></i></div>`);
    return `<div class="tile agd">${rows.join("")}</div>`;
  }
  const Sug = (tone, i, k, b, s, go, msg) => `<button class="sug ${tone} press" data-act="toast" data-msg="${msg}"><span class="k">${ic(i, 14, 2)}${k}</span><b>${b}</b><span class="s">${s}</span><span class="go">${go}<i>${ic("ne", 16, 2)}</i></span></button>`;

  // ================= GESTORA =================
  const PEND = [
    { id: "gabi", i: "receipt", tone: "var(--coral-d)", b: "Gabi Fontes sem fechamento", s: "Camila · Manicure · 09:30", go: "Fechar", act: "g-gabi" },
    { id: "laura", i: "userx", tone: "var(--amber)", b: "Laura Pires não veio", s: "Marcado pela Camila · 08:30", go: "Ok", alt: "Desfazer", act: "g-ok", altAct: "g-undo-falta" },
    { id: "marina", i: "help", tone: "var(--amber)", b: "Fechamento sem confirmação", s: "Marina Alves · Coloração · ontem", go: "Verificar", act: "g-verify" },
    { id: "repasse", i: "coins", tone: "var(--purple-d)", b: "Repasse da Bruna hoje", s: `${brl(300)} · Pix às 17:00`, go: "Ver", act: "g-ok" }
  ];
  const pendLeft = () => S.sim.gm === "clear" ? [] : PEND.filter(p => !S.gm.done[p.id]);
  function team() {
    const now = NOW();
    return D.pros.map(p => {
      const list = D.appts.filter(a => a.pro === p.id).sort((a, b) => a.start - b.start);
      const cur = list.find(a => a.start <= now && a.end > now && !["cancelado", "falta"].includes(a.status));
      const nxt = list.find(a => a.start > now && ["agendado", "confirmado"].includes(a.status));
      if (cur && cur.items.length) return { p, k: "atendimento", pct: Math.round((now - cur.start) / (cur.end - cur.start) * 100), s: `Atendendo ${first(cur.client)} · até ${hm(cur.end)}`, dot: "var(--coral)" };
      if (cur) return { p, k: "bloqueio", pct: 0, s: `${cur.client} · até ${hm(cur.end)}`, dot: "#B9B6AF" };
      return { p, k: "livre", pct: 0, s: nxt ? `Livre · ${first(nxt.client)} às ${hm(nxt.start)}` : "Livre pelo resto do dia", dot: "var(--green)" };
    });
  }
  function GmHoje() {
    const sim = S.sim.gm, off = sim === "offline";
    if (sim === "loading") return GmLoading();
    const left = pendLeft(), hasPend = left.length > 0, tm = team();
    const working = tm.filter(t => t.k === "atendimento").length, free = tm.filter(t => t.k === "livre").length;
    const total = 10, closed = S.gm.closed + (sim === "clear" ? 1 : 0), recv = S.gm.recv + (sim === "clear" ? 45 : 0);
    const swap = !hasPend && !S.gm.swapDone;
    if (!hasPend) S.gm.swapDone = true;
    const recvTile = `<button class="tile ${hasPend ? "" : `gl ${swap ? "swap" : ""}`}" data-act="tab" data-v="fin">
        <div class="t-h"><span class="icirc">${ic("wallet", 18)}</span>${hasPend ? `<span class="ne">${ic("ne", 18)}</span>` : `<span class="donering">${ring(100, 34)}${ic("check", 15, 2.6)}</span>`}</div>
        <div class="t-v">${CU("grecv", recv, off ? "stale" : "")}</div><div class="t-l">Recebido hoje</div><div class="t-s">${off ? "valor de 10:16" : hasPend ? `de ${brl(1070).replace(",00", "")} previstos` : "Dia em dia ✓"}</div></button>`;
    const pendTile = hasPend
      ? `<button class="tile gl" data-act="g-filter" data-v="pend"><div class="t-h"><span class="icirc">${ic("bolt", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v" style="font-size:40px">${left.length}</div><div class="t-l">Precisa de você</div><div class="t-s">toque para resolver</div></button>`
      : `<div class="tile"><div class="t-h"><span class="icirc" style="color:var(--green);border-color:rgba(46,158,106,.35)">${ic("check", 18, 2.2)}</span></div><div class="t-v" style="font-size:22px;font-weight:400;letter-spacing:-.02em">Tudo em dia</div><div class="t-l">Nenhuma pendência</div></div>`;
    return `
      ${Head("Rose", off, `<button class="cbtn" data-act="notif" aria-label="Notificações">${ic("bell", 19)}<span class="dot"></span></button><button class="cbtn" data-act="tab" data-v="cfg" aria-label="Configurações">${ic("gear", 19)}</button>`)}
      <div class="bento">
        ${recvTile}
        <button class="tile" data-act="tab" data-v="agenda"><div class="t-h"><span class="icirc">${ic("cal", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v">${closed}<span style="font-size:.5em;opacity:.5"> de ${total}</span></div><div class="t-l">Atendimentos fechados</div><div class="miniseg">${Array.from({ length: total }, (_, i) => `<i class="${i < closed ? "on" : ""}"></i>`).join("")}</div></button>
        <button class="tile" data-act="g-filter" data-v="team"><div class="t-h"><span class="icirc">${ic("users", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="avs">${tm.map(t => `<span>${av(t.p.name, 34)}<em style="background:${t.dot}"></em></span>`).join("")}</div><div class="t-l" style="margin-top:10px">Equipe agora</div><div class="t-s">${working} atendendo · ${free} livres</div></button>
        ${pendTile}
      </div>
      ${QuickActs([["calplus", "Marcar horário", "nv-open"], ["lock", "Bloquear horário", "blq"], ["link", "Link do salão", "toast", "Link de reserva do salão copiado"]])}
      ${Segc([["pend", "Pendências", left.length], ["team", "Equipe", tm.length], ["next", "Próximos", 4]], S.gm.filter)}
      ${S.gm.filter === "pend" ? PendList(left, off) : S.gm.filter === "team" ? TeamList(tm) : NextList()}
      <div class="sh"><h2>Sugestões</h2><span style="font-size:12px;color:var(--ink-3)">calculadas da agenda</span></div>
      <div class="sugs">
        ${Sug("lav", "spark", "Horário livre agora", "Dani livre até 11:00", "40 minutos · dá para um corte ou escova", "Divulgar horário", "Abriria o compartilhar com o link da Dani no horário das 10:20")}
        ${Sug("cor", "users", "Clientes sumidas", "3 clientes há mais de 50 dias", "Renata, Bianca e mais 1", "Ver e chamar", "Abre a lista de clientes sumidas com WhatsApp em cada uma")}
      </div>`;
  }
  const Segc = (opts, cur, act = "g-filter") => `<div class="segc" role="group" aria-label="Filtro"><span class="thumb" style="width:calc((100% - 6px) / ${opts.length});transform:translateX(${Math.max(0, opts.findIndex(o => o[0] === cur)) * 100}%)"></span>${opts.map(([k, l, n]) => `<button data-act="${act}" data-v="${k}" aria-pressed="${cur === k}">${l}${n != null ? `<em>${n}</em>` : ""}</button>`).join("")}</div>`;
  // move o polegar do controle segmentado antes de redesenhar, para a transição aparecer
  function segMove(t, cb) { const wrap = t.closest(".segc"), th = wrap?.querySelector(".thumb"); if (th) th.style.transform = `translateX(${[...wrap.querySelectorAll("button")].indexOf(t) * 100}%)`; setTimeout(cb, th ? 240 : 0); }
  function PendList(left, off) {
    if (!left.length) return `<div class="tile empty3"><span class="icirc">${ic("check", 18, 2.2)}</span><b>Tudo em dia</b><span>Nenhuma pendência no salão. Bom trabalho!</span></div>`;
    return `<div class="tile grp">${left.map(p => `<div class="gr" id="r-${p.id}"><span class="bi" style="color:${p.tone};background:color-mix(in srgb, ${p.tone} 13%, transparent)">${ic(p.i, 17, 2)}</span><div class="grow"><b>${p.b}</b><span class="s">${p.s}</span></div>
      ${p.alt ? `<button class="pbtn sm soft" data-act="${p.altAct}" data-id="${p.id}" ${off ? "disabled" : ""}>${p.alt}</button>` : ""}
      <button class="pbtn sm purple" data-act="${p.act}" data-id="${p.id}" ${off ? "disabled" : ""}>${S.gm.busy === p.id ? `<span class="spin2" style="color:#fff"></span>` : p.go}</button></div>`).join("")}</div>
      ${off ? `<div class="t-s" style="margin:10px 4px 0">Sem internet: resolver pendências fica bloqueado até a conexão voltar.</div>` : ""}`;
  }
  const TeamList = tm => `<div class="tile grp">${tm.map(t => `<div class="gr"><span class="avr">${t.k === "atendimento" ? ring(t.pct, 50) : ""}${av(t.p.name, 40)}</span><div class="grow"><b>${t.p.name}</b><span class="s">${t.s}</span></div>${t.k === "atendimento" ? Tag("atendimento") : t.k === "bloqueio" ? Tag("bloqueio") : `<span class="tag ok">${ic("check", 12, 2.2)}Livre</span>`}</div>`).join("")}</div>`;
  function NextList() {
    const now = NOW(), list = D.appts.filter(a => a.start > now && ["agendado", "confirmado"].includes(a.status) && a.items.length).sort((a, b) => a.start - b.start).slice(0, 4);
    return `<div class="tile grp">${list.map(a => `<div class="gr"><div style="width:38px;text-align:center;flex:none"><b style="font-size:15px">${hm(a.start)}</b><span class="s">${a.start - now < 60 ? `em ${a.start - now} min` : ""}</span></div><div class="grow"><b>${a.client}</b><span class="s">${a.items.map(i => i[0]).join(" + ")} · ${pro(a.pro).name}</span></div><span class="chev">${ic("chevR", 18)}</span></div>`).join("")}</div>`;
  }
  const GmLoading = () => `
    <header class="hd2"><div class="sk" style="width:46px;height:46px;border-radius:50%"></div><div class="grow"><div class="sk" style="width:150px;height:11px"></div><div class="sk" style="width:170px;height:22px;margin-top:6px"></div></div><span class="cbtn"></span><span class="cbtn dark"></span></header>
    <div class="bento">${Array.from({ length: 4 }, () => `<div class="tile"><div class="sk" style="width:40px;height:40px;border-radius:50%"></div><div class="sk" style="width:90px;height:28px;margin-top:auto"></div><div class="sk" style="width:110px;height:11px;margin-top:8px"></div></div>`).join("")}</div>
    <div class="sk" style="height:42px;border-radius:999px;margin:18px 0 12px"></div>
    <div class="tile grp">${Array.from({ length: 3 }, () => `<div class="gr"><div class="sk" style="width:38px;height:38px;border-radius:50%"></div><div class="grow"><div class="sk" style="width:70%;height:12px"></div><div class="sk" style="width:45%;height:10px;margin-top:7px"></div></div></div>`).join("")}</div>`;

  // ================= FOLHAS E AVISOS =================
  // notificações: o que mudou na agenda e no dinheiro sem precisar abrir cada tela
  const NOTIF = {
    pro: [["calplus", "Nova reserva pelo seu link", "Sofia Andrade · Corte · amanhã 09:00", "há 5 min", true], ["ban", "Cancelamento", "Fernanda Lima cancelou 17:00 de hoje · horário livre", "há 40 min", true], ["move", "Remarcação", "Juliana Prado passou de qui para sex 14:00", "ontem"], ["wallet", "Repasse registrado", "R$ 410,00 · Pix", "ontem"]],
    gm: [["calplus", "Nova reserva pelo link", "Sofia Andrade · Corte com Bruna · amanhã 09:00", "há 5 min", true], ["ban", "Cancelamento", "Fernanda Lima · 17:00 com Bruna · 1 na lista de espera", "há 40 min", true], ["alert", "Mensagem não enviada", "Lembrete da Luana Ribeiro falhou · reenviar pelo WhatsApp", "há 1 h"], ["cash", "Caixa de ontem com diferença", "faltaram R$ 20,00 · motivo: troco errado", "ontem"]]
  };
  SHEETS.notif = () => `<h3>Notificações</h3><p>${S.view === "pro" ? "O que mudou nos seus horários." : "O que mudou no salão hoje."}</p>
    <div class="tile grp">${NOTIF[S.view === "pro" ? "pro" : "gm"].map(([i, b, t, w, n]) => `<div class="gr"><span class="bi" style="background:${n ? "var(--purple-50)" : "var(--fill)"};color:${n ? "var(--purple-d)" : "var(--ink-2)"}">${ic(i, 16, 2)}</span><div class="grow"><b>${b}</b><span class="s">${t}</span></div><span class="t-s" style="white-space:nowrap">${w}</span></div>`).join("")}</div>
    <button class="pbtn soft" style="width:100%;margin-top:12px" data-act="sheet-x">Fechar</button>`;
  function Sheet() {
    const s = S.sheet;
    if (!s) return "";
    let body = "";
    if (SHEETS[s]) body = SHEETS[s]();
    if (s === "noshow") body = `<h3>A Carla não veio?</h3><p>O atendimento das 10:30 fica como <b>Não compareceu</b> e o horário fica livre. A gestora vê no “Precisa de você” e pode desfazer.</p><div class="col"><button class="pbtn dark" data-act="noshow-ok">${ic("userx", 17)}Marcar não compareceu</button><button class="pbtn soft" data-act="sheet-x">Voltar</button></div>`;
    if (s === "gabi") body = `<div style="display:flex;gap:12px;align-items:center">${av("Gabi Fontes", 46)}<div><h3>Fechar comanda</h3><span style="font-size:12.5px;color:var(--ink-3)">Gabi Fontes · Manicure com a Camila</span></div></div>
      <div style="font-size:44px;margin:18px 0 2px">${amt(45)}</div><div class="t-s">Versão curta para a gestora. A tela completa é o fechamento em uma tela da v2.</div>
      <div class="pills" style="margin:16px 0 18px;flex-wrap:wrap">${[["Pix", "pix"], ["Crédito", "card"], ["Débito", "card"], ["Dinheiro", "cash"]].map(([m, i]) => `<button class="pill" data-act="g-pay" data-v="${m}" aria-pressed="${S.gm.pay === m}">${ic(i, 15)}${m}</button>`).join("")}</div>
      <button class="pbtn coral" style="width:100%" data-act="g-pay-ok" ${S.gm.pay ? "" : "disabled"}>Confirmar ${brl(45)}</button>`;
    if (s === "undo-falta") body = `<h3>Desfazer a falta da Laura?</h3><p>O atendimento das 08:30 volta para <b>Agendado</b> e a Camila é avisada.</p><div class="col"><button class="pbtn purple" data-act="g-undo-ok">Desfazer falta</button><button class="pbtn soft" data-act="sheet-x">Voltar</button></div>`;
    return `<div class="scrim3" data-act="sheet-x"></div><div class="bs" role="dialog" aria-modal="true"><div class="grab3"></div>${body}</div>`;
  }
  const UT = () => S.ut ? `<div class="ut" role="status"><span class="grow">${S.ut.msg}</span><button data-act="ut-undo">${ic("undo", 15, 2)} Desfazer</button><span class="tm"></span></div>` : "";
  function showUT(msg, undo, done = "Desfeito.") { S.ut = { msg, undo, done }; clearTimeout(utTimer); utTimer = setTimeout(() => { S.ut = null; render(); }, 5000); }

  // ================= KIT =================
  function Gauge(parts, total) {
    const d = "M 20 100 A 80 80 0 0 1 180 100";
    let acc = 0;
    const segs = parts.map(p => { const len = p.v / total * 100; const s = `<path d="${d}" pathLength="100" fill="none" stroke="${p.color}" stroke-width="18" stroke-dasharray="${Math.max(.1, len - 1.2)} 200" stroke-dashoffset="${-(acc + .6)}"/>`; acc += len; return s; }).join("");
    return `<svg class="gauge" width="260" height="146" viewBox="0 0 200 112" aria-hidden="true">${segs}<text x="100" y="86" text-anchor="middle" font-size="9" fill="#8A8D96">Divisão de ${brl(total)}</text><text x="100" y="104" text-anchor="middle" font-size="17" font-weight="300" fill="#1A1C23">${parts.find(p => p.me).lbl || "você"} ${brl(parts.find(p => p.me).v)}</text></svg>`;
  }
  // seis estados com a mesma cara no app inteiro; erro nunca vira zero
  const St = (k, o = {}) => k === "loading" ? `<div class="st3 load" aria-busy="true" aria-label="Carregando">${Array.from({ length: o.n || 4 }, () => `<div class="sk3"><i class="c"></i><div><i></i><i class="s"></i></div></div>`).join("")}</div>`
    : k === "empty" ? `<div class="st3 empty"><span class="icirc">${ic(o.i || "spark", 20, 2)}</span><b>${o.t}</b><span>${o.s || ""}</span>${o.a ? `<button class="pbtn sm purple" data-act="${o.a[1]}" ${o.a[2] ? `data-v="${o.a[2]}"` : ""}>${o.a[0]}</button>` : ""}</div>`
    : k === "error" ? `<div class="st3 err"><span class="icirc">${ic("wifioff", 20, 2)}</span><b>${o.t || "Não foi possível carregar"}</b><span>${o.s || "Nada foi apagado. Confira a internet e tente de novo."}</span><button class="pbtn sm soft" data-act="${o.retry || "toast"}" data-msg="Tentando de novo…">${ic("refresh", 15, 2)}Tentar de novo</button></div>`
    : `<div class="ban"><span class="bi">${ic("cloud", 18, 2)}</span><div class="grow"><b>${o.t || "Mostrando dados de 10:16"}</b><span class="s">${o.s || "Sem conexão agora. Os números voltam a atualizar sozinhos."}</span></div></div>`;
  function Kit() {
    const split = [{ k: "Salão", v: 60, color: "#C9C3EE" }, { k: "Fornecedora", v: 40, color: "#E7D2C0" }, { k: "Executora", v: 115, color: "#907AD6", me: true }, { k: "Assistente", v: 15, color: "#F28482" }];
    const sec = (t, sub, p, body, rule) => `<section class="ks"><h2>${t}<small>${sub}</small></h2><p>${p}</p>${body}${rule ? `<div class="rule"><b>Regra:</b> ${rule}</div>` : ""}</section>`;
    const swatch = (c, n, h) => `<div class="sw"><i style="background:${c}"></i><div><b>${n}</b><span>${h}</span></div></div>`;
    return `<div class="kit enter">
      <div class="eyebrow">Fechou · lab v3 · 28 out 2026</div>
      <h1>Kit <b>visual</b></h1>
      <p class="lead">Os componentes da nova linguagem, montados a partir das suas referências e com as cores atuais do Fechou. Cada um mostra os estados que importam: normal, carregando, desatualizado, sem confirmação e erro.</p>
      ${sec("Cores", "mantidas", "Nada muda na paleta. A novidade é o chão com manchas roxo/coral e o material translúcido dos cartões, que deixa esse chão aparecer desfocado.", `<div class="spec">${swatch("#907AD6", "Roxo", "#907AD6 · marca")}${swatch("#F28482", "Coral", "#F28482 · ação")}${swatch("#FAF9F6", "Creme", "#FAF9F6 · fundo")}${swatch("linear-gradient(135deg,#D9CBF6,#FAF9F6 55%,#F9CFC9)", "Chão", "manchas roxo/coral")}${swatch("rgba(255,255,255,.6)", "Material", "branco 60% + desfoque")}${swatch("#1A1C23", "Tinta", "#1A1C23 · texto")}${swatch("linear-gradient(150deg,#8C73D6,#A68BE0 46%,#EC9097)", "Vidro", "roxo → coral")}</div>`, "o coral é só para a ação principal da tela. O vidro aparece uma vez por tela.")}
      ${sec("Tipografia", "Poppins", "Números grandes e saudações ficam em peso leve (300). Títulos de seção em 500. Os centavos ficam menores para ler o valor de relance.", `<div class="board3 typo" style="max-width:760px"><div><small>Valor de destaque · 46/300</small><span style="font-size:46px">${amt(1250)}</span></div><div><small>Saudação · 32/300</small><span class="greet" style="margin:0">Bom dia, <b>Bruna</b></span></div><div><small>Seção · 17/500</small><span style="font-size:17px;font-weight:500">Agenda de hoje</span></div><div><small>Texto · 14/400</small><span>Coloração + Hidratação</span></div><div><small>Detalhe · 12/400</small><span style="font-size:12px;color:var(--ink-3)">10:30 – 12:00 · 9ª visita</span></div></div>`)}
      ${sec("Valor", "estados", "O mesmo valor em cada situação. Ninguém confunde um erro com R$ 0.", `<div class="spec board3">${[["Normal", amt(230)], ["Carregando", `<div class="sk" style="width:130px;height:34px"></div>`], ["Desatualizado", `${amt(230, "stale")}<div class="t-s">${ic("cloud", 12, 2)} valor de 10:16</div>`], ["Sem confirmação", `${amt(230, "unsure")}<div class="t-s" style="color:var(--amber)">${ic("help", 12, 2)} verificar</div>`], ["Erro", `${amt(null)}<div class="t-s">Não carregou · <b style="color:var(--purple-d)">Tentar de novo</b></div>`]].map(([l, h]) => `<div class="cell" style="width:170px"><small>${l}</small><div style="font-size:34px">${h}</div></div>`).join("")}</div>`, "erro mostra traço e um botão para tentar de novo, nunca R$ 0,00.")}
      ${sec("Cartão de indicador", "bloco", "Ícone em círculo, seta ↗ quando abre algo, número leve e rótulo. Material translúcido com borda de luz, ou o destaque de vidro colorido.", `<div class="bento" style="width:380px;margin:0">
          <div class="tile"><div class="t-h"><span class="icirc">${ic("wallet", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v">${amt(1070)}</div><div class="t-l">Previsto hoje</div></div>
          <div class="tile"><div class="t-h"><span class="icirc">${ic("cal", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v">4<span style="font-size:.5em;opacity:.5"> de 10</span></div><div class="t-l">Fechados</div><div class="miniseg">${Array.from({ length: 10 }, (_, i) => `<i class="${i < 4 ? "on" : ""}"></i>`).join("")}</div></div>
          <div class="tile"><div class="t-h"><span class="icirc">${ic("check", 18)}</span>${ring(75, 34)}</div><div class="t-v">75%</div><div class="t-l">Dia em dia</div></div>
          <div class="tile gl"><div class="t-h"><span class="icirc">${ic("bolt", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v" style="font-size:40px">4</div><div class="t-l">Precisa de você</div></div></div>`, "um bloco de vidro por tela. Na gestora, ele vai para o que pede atenção agora.")}
      ${sec("Destaque de ganhos", "profissional", "O destaque fixo da profissional, como na v2, no novo acabamento de vidro com grão.", `<div style="width:360px">${ProHero()}</div>`)}
      ${sec("Pílulas e etiquetas", "filtros, ações e status", "Filtros num controle segmentado com o polegar branco que desliza; ações sobre o vidro em pílula translúcida. O status sempre leva texto e ícone, nunca só cor.", `<div class="board3" style="max-width:760px"><div style="max-width:380px;margin-bottom:14px">${Segc([["pend", "Pendências", 4], ["team", "Equipe", 3], ["next", "Próximos", 4]], "pend").replaceAll('data-act="g-filter"', "")}</div>
          <div class="tile gl" style="display:inline-flex;gap:6px;padding:12px;border-radius:999px"><span class="gpill">${ic("plus", 13, 2.2)}Bloquear</span><span class="gpill">${ic("share", 13, 2)}Meu link</span><span class="gpill">${ic("receipt", 13, 2)}Recibos</span></div>
          <div class="chips" style="margin-top:14px">${Object.keys(TAGS).map(Tag).join("")}</div>
          <div class="chips" style="margin-top:14px;gap:18px"><span class="hd2"><span class="eyebrow"><span class="sdot"></span>Atualizado agora</span></span><span class="hd2"><span class="eyebrow"><span class="sdot off busy"></span>Salvando…</span></span><span class="hd2"><span class="eyebrow"><span class="sdot off"></span>Sem internet · 10:16 <button>Tentar</button></span></span></div></div>`)}
      ${sec("Botões", "", "Pílula de 48px para a ação principal; círculos para ações secundárias.", `<div class="spec board3" style="align-items:center"><button class="pbtn coral" style="flex:none">${ic("receipt", 18)}Fechar comanda</button><button class="pbtn purple">Confirmar</button><button class="pbtn soft">Não veio</button><button class="pbtn line">Voltar</button><button class="pbtn dark">Marcar não compareceu</button><button class="cbtn wa">${ic("wa", 20)}</button><button class="cbtn">${ic("bell", 19)}</button><button class="pbtn coral" style="flex:none" disabled>Sem internet</button></div>`, "uma ação coral por tela. Ação que muda dado de outra pessoa pede confirmação numa folha.")}
      ${sec("Próxima cliente", "3 momentos", "O mesmo bloco muda conforme o momento: a caminho, atrasada ou em atendimento passando do horário.", `<div class="spec">${["normal", "late", "over"].map(k => { const keep = S.sim.pro, kp = S.pro; S.sim.pro = k; S.pro = fresh().pro; const h = NextTile(); S.sim.pro = keep; S.pro = kp; return `<div class="cell" style="width:354px"><small>${SIMS["pro:hoje"].find(s => s[0] === k)[1]}</small>${h}</div>`; }).join("")}</div>`)}
      ${sec("Sugestão", "regra simples", "Avisos calculados da agenda e do histórico, sem inteligência artificial. Só dois tipos no MVP.", `<div class="spec">${Sug("lav", "spark", "Horário livre", "1h45 livre hoje às 16:15", "A Fernanda cancelou a escova das 17:00.", "Divulgar horário", "Exemplo")}${Sug("cor", "users", "Cliente sumida", "Renata não vem há 58 dias", "Costuma voltar a cada 5 semanas · Corte", "Chamar no WhatsApp", "Exemplo")}</div>`)}
      ${sec("Linhas e pendências", "listas", "Lista agrupada num só cartão, com separador fino que começa depois do ícone e a ação na própria linha. Lista vazia vira uma mensagem positiva.", `<div class="spec"><div class="tile grp" style="width:380px">${PEND.slice(0, 3).map(p => `<div class="gr"><span class="bi" style="color:${p.tone};background:color-mix(in srgb, ${p.tone} 13%, transparent)">${ic(p.i, 17, 2)}</span><div class="grow"><b>${p.b}</b><span class="s">${p.s}</span></div><button class="pbtn sm purple">${p.go}</button></div>`).join("")}</div><div style="width:300px"><div class="tile empty3"><span class="icirc">${ic("check", 18, 2.2)}</span><b>Tudo em dia</b><span>Nenhuma pendência no salão.</span></div></div></div>`)}
      ${sec("Etapas", "depois de fechar", "Aparece depois do “Confirmar” no fechamento e no recibo. Mostra onde o dinheiro está.", `<div class="spec"><div class="tile" style="width:330px"><div class="steps">
          <div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Comanda fechada</b><span>28 out · 12:04 · Pix</span></div>${Tag("finalizado")}</div>
          <div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Divisão gravada</b><span>Sua parte ${brl(115)}</span></div></div>
          <div class="step cur"><span class="dt"></span><div><b>Repasse previsto</b><span>Hoje às 17:00 · Pix</span></div><span class="tag live2">Hoje</span></div>
          <div class="step"><span class="dt"></span><div><b>Recebido</b><span>Aparece no seu extrato</span></div></div></div></div>
        <div class="tile" style="width:330px"><div class="steps"><div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Comanda enviada</b><span>28 out · 09:45</span></div></div><div class="step unsure"><span class="dt"></span><div><b>Gravação sem confirmação</b><span>A conexão caiu antes da resposta</span></div>${Tag("unsure")}</div><div class="step"><span class="dt"></span><div><b>Divisão</b><span>Aguardando confirmação</span></div></div></div></div></div>`, "etapa incerta usa borda tracejada e texto; nunca só cor.")}
      ${sec("Folha sobre o destaque", "ref 6", "A lista sobe por cima do cartão de destaque. Clique na folha para ver.", `<div class="mini"><div class="tile gl" style="border-radius:0"><span class="lbl" style="font-size:13px">Saldo a receber</span><div class="t-v" style="font-size:42px">${amt(1240.5)}</div><div class="gpills"><span class="gpill">Repasses</span><span class="gpill">Recibos</span><span class="gpill">Semana</span></div></div><div class="over ${S.kit.over ? "up" : ""}" data-act="kit-over" role="button" tabindex="0"><div class="grab3"></div><div class="sh" style="margin:0 0 6px"><h2>Extrato</h2></div>${D.proFeed[1].rows.map(r => `<div class="ar" style="grid-template-columns:38px 1fr auto">${av(r.c, 34)}<div><div class="n">${r.c}</div><div class="s">${r.s}</div></div><b class="num" style="font-weight:500">${brl(r.v)}</b></div>`).join("")}</div></div>`)}
      ${sec("Estados", "iguais em todas as telas", "Carregando com o formato do conteúdo, vazio que explica e sugere a próxima ação, erro que nunca vira zero e oferece tentar de novo, e dado desatualizado com o horário da última atualização.", `<div class="spec"><div class="tile" style="width:300px">${St("loading", { n: 3 })}</div><div class="tile" style="width:300px">${St("empty", { i: "users", t: "Nenhuma cliente ainda", s: "Elas aparecem aqui depois da primeira reserva.", a: ["Copiar link do salão", "toast"] })}</div><div class="tile" style="width:300px">${St("error")}</div><div style="width:320px">${St("stale")}</div></div>`, "carregando nunca mostra R$ 0,00; erro de leitura nunca vira lista vazia.")}
      ${sec("Gráficos pequenos", "", "Barras com o dia de hoje destacado, anel de progresso e medidor em meia-lua para a divisão (só na visão da gestora; a profissional vê apenas a parte dela).", `<div class="spec"><div class="tile" style="width:330px"><div class="t-l" style="margin:0 0 14px">Sua semana</div><div class="wbars">${D.proWeek.map(([d, v, t]) => { const val = t ? 40 : v; return `<div class="${t ? "today" : ""}"><span>${val ? Math.round(val) : ""}</span><i style="height:${val ? Math.max(8, val / 245 * 80) : 4}px;animation-delay:${Math.random() * 120}ms"></i>${d}</div>`; }).join("")}</div></div>
        <div class="tile" style="width:200px;display:flex;flex-direction:column;align-items:center;gap:8px"><div class="t-l" style="margin:0">Dia em dia</div><span data-act="kit-ring" role="button" tabindex="0" style="cursor:pointer">${ring(S.kit.ring ?? 75, 110)}</span><div class="t-s">3 de 4 pendências resolvidas</div></div>
        <div class="tile" style="width:300px;display:flex;flex-direction:column;align-items:center">${Gauge(split, 230)}<div class="legend" style="width:100%;margin-top:6px">${split.map(s => `<div><i style="background:${s.color}"></i><span class="${s.me ? "me" : ""}">${s.k}</span><b class="num">${brl(s.v)}</b></div>`).join("")}</div></div></div>`)}
      ${sec("Movimento", "assinatura", "Três curvas para o app inteiro: padrão (0.2,0,0,1), folha (0.32,0.72,0,1) e confirmação com leve salto (0.175,0.885,0.32,1.275). Clique para tocar.", `<div class="spec board3" data-act="kit-ease" role="button" tabindex="0" style="cursor:pointer">${[["Padrão · 420ms", "var(--ease)", ".42s"], ["Folha · 500ms", "var(--ease-sheet)", ".5s"], ["Confirmação · 450ms", "var(--ease-pop)", ".45s"]].map(([l, e, t]) => `<div class="ease-demo ${S.kit.ease ? "go" : ""}"><small style="font-size:11.5px;color:var(--ink-3)">${l}</small><div class="trk"><i style="transition:left ${t} ${e}"></i></div></div>`).join("")}</div>`, "movimento sempre com curva, nunca linear; quem pede menos movimento no celular recebe transições instantâneas.")}
      ${sec("Aviso", "status", "Material neutro; a cor fica só no indicador de status. Nada de bloco bege ou vermelho.", `<div class="spec"><div style="width:380px">${(() => { const k = S.pro.verify; S.pro.verify = "idle"; const a = Unsure(); S.pro.verify = "ok"; const b = Unsure(); S.pro.verify = k; return a + b; })()}</div></div>`)}
      ${sec("Aviso com desfazer", "", "Ação que dá para voltar atrás não pede confirmação antes: mostra o aviso com Desfazer por 5 segundos.", `<div style="position:relative;width:380px;height:70px"><div class="ut" style="position:relative;left:0;right:0;bottom:0;animation:none"><span class="grow">Carla marcada como não compareceu</span><button>${ic("undo", 15, 2)} Desfazer</button><span class="tm" style="animation-iteration-count:infinite"></span></div></div>`)}
    </div>`;
  }
  const ProHero = () => `<div class="tile gl hero3" style="margin:0"><div class="t-h"><span class="lbl">Seus ganhos hoje</span><span class="ne">${ic("ne", 20)}</span></div><div class="t-v">${amt(40)}</div><div class="prog">${[1, 0, 0, 0].map(o => `<i class="${o ? "on" : ""}"></i>`).join("")}</div><div class="gpills"><span class="gpill">1 de 4 atendimentos</span><span class="gpill">Até 18h ≈ R$ 220</span></div></div>`;

  // ================= MOLDURA =================
  const VIEWS = [["kit", "Kit"], ["pro", "Profissional"], ["gm", "Gestora · celular"], ["desk", "Gestora · computador"], ["cli", "Cliente"], ["onb", "Primeiro acesso"]];
  const Labbar = () => `<div class="labbar"><div class="brand"><i>F</i>Fechou · lab v3</div><div class="seg" role="group" aria-label="Visão">${VIEWS.map(([k, l]) => `<button data-act="view" data-v="${k}" aria-pressed="${S.view === k}">${l}</button>`).join("")}</div><span class="tag">Protótipo · dados fictícios</span></div>`;
  const Status = () => `<div class="statusbar"><span>${hm(NOW())}</span><span class="island"></span><span class="sig">${getSim() === "offline" ? ic("wifioff", 15, 2.2) : ic("wifi", 15, 2.2)}<svg width="24" height="12" viewBox="0 0 24 12"><rect x=".5" y=".5" width="20" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="2" y="2" width="15" height="8" rx="1.5" fill="currentColor"/></svg></span></div>`;
  const NavBtn = ([k, i, l], cur) => `<button class="press" data-act="tab" data-v="${k}" aria-current="${cur === k ? "page" : "false"}">${ic(i, 23)}${l}</button>`;
  // botão central = Início (Hoje): o app sempre abre nele, para profissional e gestora
  const Nav = (items, cur, home) => `<nav class="nav" aria-label="Navegação">${items.slice(0, 2).map(it => NavBtn(it, cur)).join("")}<button class="fab home ${cur === home ? "on" : ""}" data-act="tab" data-v="${home}" aria-label="Início" aria-current="${cur === home ? "page" : "false"}">${ic("home", 26, 2.2)}</button>${items.slice(2).map(it => NavBtn(it, cur)).join("")}</nav>`;
  const NAVS = {
    pro: () => Nav([["agenda", "cal", "Agenda"], ["ganhos", "wallet", "Ganhos"], ["hist", "receipt", "Histórico"], ["perfil", "user", "Perfil"]], S.tab.pro, "hoje"),
    gm: () => Nav([["agenda", "cal", "Agenda"], ["cli", "users", "Clientes"], ["msg", "send", "Mensagens"], ["fin", "coins", "Financeiro"]], S.tab.gm, "dash")
  };
  const Sim = () => {
    const l = SIMS[key()], cur = simOf(), info = INFO[key()];
    if (!l && !info) return "";
    return `<aside class="sim">${l ? `<b>Simular ponto crítico</b>${l.map(([k, lb]) => `<button data-act="sim" data-v="${k}" aria-pressed="${getSim() === k}">${lb}</button>`).join("")}<hr><p>${cur[3]}</p>` : ""}${info ? `${l ? "<hr>" : ""}<b>O que validar</b><p>${info}</p>` : ""}</aside>`;
  };

  const app = document.getElementById("app");
  function render() {
    const sc = document.getElementById("sc"), top = sc && !S.fresh ? sc.scrollTop : 0;
    let body;
    const k = key(), scr = SCREENS[k];
    if (S.view === "kit") body = Kit();
    else if (S.view === "desk" || S.view === "onb") body = `<div class="stage">${Sim()}${scr ? scr() : ""}</div>`;
    else {
      // telas cheias (fluxos) escondem a barra inferior e podem ter rodapé fixo próprio
      const full = !!S.over[S.view] || S.view === "cli";
      const nav = !full && NAVS[S.view] ? NAVS[S.view]() : "";
      const foot = scr?.foot ? scr.foot() : "";
      body = `<div class="stage">${Sim()}<div class="phone"><div class="edge" aria-hidden="true"></div>${Status()}<div class="scroll ${S.fresh ? "enter" : ""} ${full ? "full3" : ""}" id="sc"><div class="amb" aria-hidden="true"><i></i><i></i><i></i></div>${scr ? scr() : ""}</div>${nav}${foot}${UT()}${Sheet()}</div></div>`;
    }
    app.className = "v3";
    app.innerHTML = Labbar() + body;
    const nsc = document.getElementById("sc");
    if (nsc) nsc.scrollTop = top;
    runCounts();
    S.fresh = false;
  }
  function runCounts() {
    document.querySelectorAll("[data-cu]").forEach(el => {
      const k = el.dataset.cu, to = +el.dataset.to, cls = el.dataset.cls, from = S.shown[k] ?? 0;
      if (from === to) { el.innerHTML = amt(to, cls); return; }
      S.shown[k] = to;
      const t0 = performance.now(), dur = 800;
      const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.innerHTML = amt(from + (to - from) * e, cls); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  function toast(msg) {
    let el = document.getElementById("toast3");
    if (!el) { el = Object.assign(document.createElement("div"), { id: "toast3", className: "toast" }); el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg; el.style.display = "block"; el.style.animation = "none"; void el.offsetHeight; el.style.animation = "";
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.style.display = "none"; }, 2400);
  }
  const resolve = id => { const el = document.getElementById("r-" + id); if (el) el.classList.add("bye"); setTimeout(() => { S.gm.done[id] = true; render(); }, 300); };

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const { act, v, id, msg } = t.dataset;
    if (ACTS[act]) return ACTS[act](t, t.dataset, e);
    switch (act) {
      case "view": S.view = v; S.fresh = true; S.sheet = null; S.ut = null; return render();
      case "sim": { const k = key(); S.sim[slot(k)] = v; Object.assign(S, fresh()); RESETS.forEach(f => f(k)); } S.shown = {}; S.sheet = null; S.ut = null; S.fresh = true; return render();
      case "toast": return toast(msg);
      case "tab": S.tab[S.view] = v; S.over[S.view] = null; S.sheet = null; S.fresh = true; return render();
      case "retry":
        if (S.view === "pro") S.pro.busy = true; else S.gm.busy = "sync";
        render();
        return setTimeout(() => { S.sim[S.view] = S.view === "pro" ? "normal" : "pend"; Object.assign(S, fresh()); toast("Conectado. Tudo atualizado."); }, 1100);
      case "verify": S.pro.verify = "busy"; render(); return setTimeout(() => { S.pro.verify = "ok"; render(); }, 1200);
      case "notif": S.sheet = "notif"; return render();
      case "arrive": S.pro.arrived = true; render(); return toast(S.sim.pro === "late" ? "Atendimento da Carla começou às 10:45" : "Carla chegou · a gestora e a recepção veem que você está atendendo");
      case "noshow": S.sheet = "noshow"; return render();
      case "noshow-ok": S.sheet = null; S.pro.noshow = true; showUT("Carla marcada como não compareceu", () => { S.pro.noshow = false; }, "Desfeito. A Carla voltou para Confirmado."); return render();
      case "ut-undo": { const done = S.ut?.done; if (S.ut) S.ut.undo(); S.ut = null; clearTimeout(utTimer); render(); return toast(done || "Desfeito."); }
      case "sheet-x": S.sheet = null; return render();
      case "g-filter":
        if (!t.closest(".segc")) document.querySelector(".segc")?.scrollIntoView({ behavior: "smooth", block: "center" });
        if (t.closest(".segc")) return segMove(t, () => { S.gm.filter = v; render(); });
        S.gm.filter = v; return render();
      case "g-gabi": S.sheet = "gabi"; S.gm.pay = null; return render();
      case "g-pay": S.gm.pay = v; return render();
      case "g-pay-ok": S.sheet = null; S.gm.recv += 45; S.gm.closed += 1; render(); resolve("gabi"); return toast(`Comanda da Gabi fechada · ${brl(45)} no ${S.gm.pay}`);
      case "g-ok": return resolve(id);
      case "g-undo-falta": S.sheet = "undo-falta"; return render();
      case "g-undo-ok": S.sheet = null; render(); resolve("laura"); return toast("Falta desfeita. A Camila foi avisada.");
      case "g-verify": S.gm.busy = id; render(); return setTimeout(() => { S.gm.busy = null; resolve(id); toast("Confirmado: o fechamento da Marina está gravado."); }, 1100);
      // no kit, só alterna classes para a transição tocar (sem redesenhar)
      case "kit-over": S.kit.over = t.classList.toggle("up"); return;
      case "kit-ease": S.kit.ease = !S.kit.ease; t.querySelectorAll(".ease-demo").forEach(d => d.classList.toggle("go", S.kit.ease)); return;
      case "kit-ring": S.kit.ring = (S.kit.ring ?? 75) === 100 ? 25 : (S.kit.ring ?? 75) + 25; t.querySelector(".fg").setAttribute("stroke-dashoffset", 100 - S.kit.ring); t.parentElement.querySelector(".t-s").textContent = `${S.kit.ring / 25} de 4 pendências resolvidas`; return;
    }
  });
  document.addEventListener("keydown", e => { if (KEYS.some(f => f(e))) return; if (e.key === "Escape" && S.sheet) { S.sheet = null; render(); } });
  SCREENS["pro:hoje"] = ProHoje; SCREENS["gm:dash"] = GmHoje;
  INFO["pro:hoje"] = "A profissional sabe o que vem agora e fecha a comanda sem procurar.";
  INFO["gm:dash"] = "A gestora entende o dia do salão de relance e resolve pendências ali mesmo.";
  // telas das outras jornadas ficam em v3-*.js e se registram aqui
  window.F3 = { NOTIF, St, D, S, ic, av, amt, brl, hm, first, sum, A, pro, TAGS, Tag, CU, ring, Segc, segMove, Head, Sug, Gauge, toast, render, showUT, resolve, NOW, key, getSim, fresh, team, pendLeft, Unsure, mine,
    SIMS, SCREENS, ACTS, SHEETS, INFO, RESETS, KEYS };
  window.addEventListener("DOMContentLoaded", render);
})();
