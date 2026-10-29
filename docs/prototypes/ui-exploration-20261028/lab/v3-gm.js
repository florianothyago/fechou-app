// Fechou · lab v3 — gestora no celular além do Hoje: Agenda (uma profissional por vez), Clientes + ficha,
// Financeiro e Config. Dados fictícios.
(() => {
  const { D, S, ic, av, amt, brl, hm, first, sum, A, pro, TAGS, Tag, CU, Segc, segMove, Sug, Gauge, toast, render, showUT, SCREENS, ACTS, SHEETS, INFO, RESETS } = window.F3;
  const COLOR = { agendado: "#B9B6AF", confirmado: "var(--purple)", atendimento: "var(--coral)", finalizado: "var(--green)", cancelado: "#B9B6AF", falta: "var(--amber)", bloqueio: "#B9B6AF" };

  // ---------- Agenda ----------
  S.ag = { day: 28, pro: "bruna", st: {} };
  RESETS.push(() => { S.ag = { day: 28, pro: "bruna", st: {} }; });
  const stAg = a => S.closedIds?.[a.id] ? "finalizado" : S.ag.st[a.id] || a.status;
  const H0 = 8, H1 = 19, PX = 62;
  ACTS["ag-day"] = (t, { v }) => { S.ag.day = +v; render(); if (+v !== 28) toast("No lab só o dia 28 tem dados; a troca carrega o dia escolhido."); };
  ACTS["ag-pro"] = (t, { v }) => { S.ag.pro = v; render(); };
  ACTS["ag-open"] = (t, { id }) => { S.apt = id; S.sheet = "appt"; render(); };
  ACTS["ag-noshow"] = () => { const id = S.apt; S.ag.st[id] = "falta"; S.sheet = null; showUT(`${first(A(id).client)} marcada como não compareceu`, () => { delete S.ag.st[id]; }); render(); };
  ACTS["ag-cancel"] = () => { S.sheet = "cancel"; render(); };
  ACTS["ag-cancel-ok"] = () => { const id = S.apt; S.ag.st[id] = "cancelado"; S.sheet = null; showUT(`Atendimento da ${first(A(id).client)} cancelado`, () => { delete S.ag.st[id]; }); render(); };

  function Agenda() {
    // profissional vê só a própria agenda; gestora troca de profissional no topo
    const mine = S.view === "pro", who = mine ? "bruna" : S.ag.pro;
    const now = F3.NOW(), list = D.appts.filter(a => a.pro === who).sort((a, b) => a.start - b.start), work = list.filter(a => a.items.length && !["cancelado", "falta"].includes(stAg(a)));
    const y = m => (m - H0 * 60) / 60 * PX;
    const free = [];
    let cur = 9 * 60;
    for (const a of list) { if (a.start - cur >= 45) free.push([cur, a.start]); cur = Math.max(cur, a.end); }
    if (18 * 60 - cur >= 45) free.push([cur, 18 * 60]);
    return `
      <div style="display:flex;align-items:flex-start;gap:10px"><div class="grow" style="flex:1"><div class="ptitle">Agenda</div><div class="psub">Quarta, 28 de outubro</div></div><button class="cbtn dark" data-act="nv-open" data-p="${who}" aria-label="Marcar horário">${ic("plus", 20, 2.2)}</button></div>
      <div class="days3">${D.week.map(([d, n, c, today, off]) => `<button class="${off ? "off" : ""} ${S.ag.day === n ? "" : "tile"}" data-act="ag-day" data-v="${n}" aria-pressed="${S.ag.day === n}">${d}<b>${n}</b>${c ? "<i></i>" : "<span style='height:4px'></span>"}</button>`).join("")}</div>
      ${mine ? "" : `<div class="pros3">${D.pros.map(p => `<button class="tile" data-act="ag-pro" data-v="${p.id}" aria-pressed="${S.ag.pro === p.id}">${av(p.name, 28)}${p.name}</button>`).join("")}</div>`}
      <div class="sum3"><span><b>${work.length} atendimentos</b> · ${pro(who).role}</span><span>previsto <b>${brl(sum(work.flatMap(a => a.items)))}</b></span></div>
      <div class="tg" style="height:${(H1 - H0) * PX}px">
        ${Array.from({ length: H1 - H0 + 1 }, (_, i) => `<div class="hr" style="top:${i * PX}px"><span>${String(H0 + i).padStart(2, "0")}:00</span></div>`).join("")}
        ${free.map(([s, e]) => `<button class="blk" data-act="nv-open" data-p="${who}" data-t="${hm(s)}" style="top:${y(s) + 2}px;height:${y(e) - y(s) - 4}px;box-shadow:inset 0 0 0 1.5px rgba(144,122,214,.35);border:0;background:rgba(144,122,214,.05);--c:transparent"><span class="s" style="color:var(--purple-d);font-weight:600">${ic("plus", 12, 2.4)} ${e - s} min livres · encaixar</span></button>`).join("")}
        ${list.map(a => { const s = stAg(a), h = y(a.end) - y(a.start) - 4, short = h < 52; return `<button class="blk tile ${a.status === "bloqueio" ? "lock" : ""} ${["cancelado", "falta"].includes(s) ? "dim" : ""} ${short ? "short" : ""}" data-act="${a.status === "bloqueio" ? "toast" : "ag-open"}" data-id="${a.id}" data-msg="${a.client}: horário bloqueado" style="top:${y(a.start) + 2}px;height:${h}px;--c:${COLOR[s]}"><b>${a.client}</b><span class="s">${hm(a.start)}–${hm(a.end)}${a.items.length ? " · " + a.items.map(i => i[0]).join(" + ") : ""}</span>${!short && a.status !== "bloqueio" ? Tag(s) : ""}</button>`; }).join("")}
        ${now >= H0 * 60 && now <= H1 * 60 ? `<div class="nowl3" style="top:${y(now)}px"><span>${hm(now)}</span></div>` : ""}
      </div>`;
  }
  SCREENS["gm:agenda"] = Agenda; SCREENS["pro:agenda"] = Agenda;
  INFO["pro:agenda"] = "A profissional vê só a própria agenda. Horário livre abre Marcar horário já com a hora preenchida; tocar no atendimento abre fechar, WhatsApp, não compareceu e cancelar (só os dela).";
  INFO["gm:agenda"] = "No celular, uma profissional por vez (troca no topo). Horário livre aparece como espaço para encaixar. Tocar no atendimento abre ações: fechar, WhatsApp, não compareceu, cancelar (com Desfazer).";

  SHEETS["appt"] = () => {
    const a = A(S.apt), s = stAg(a), open = ["agendado", "confirmado", "atendimento"].includes(s);
    return `<div style="display:flex;gap:12px;align-items:center">${av(a.client, 48)}<div class="grow" style="flex:1"><h3>${a.client}</h3><span style="font-size:12.5px;color:var(--ink-3)">${hm(a.start)}–${hm(a.end)} · com ${pro(a.pro).name}</span></div>${Tag(s)}</div>
      <div class="tile grp" style="margin:16px 0">${a.items.map(([n, v]) => `<div class="gr"><div class="grow"><b style="font-weight:500">${n}</b></div><span class="val">${brl(v)}</span></div>`).join("")}<div class="gr"><div class="grow"><b>Total</b></div><span class="val">${brl(sum(a.items))}</span></div></div>
      <div class="col">
        ${open ? `<button class="pbtn coral" data-act="open-close" data-id="${a.id}">${ic("receipt", 18)}Fechar comanda</button>` : ""}
        <div style="display:flex;gap:8px"><button class="pbtn soft" style="flex:1" data-act="toast" data-msg="Abriria o WhatsApp da ${first(a.client)}">${ic("wa", 17)}WhatsApp</button><button class="pbtn soft" style="flex:1" data-act="toast" data-msg="Reagendar: escolher novo dia e horário">${ic("move", 17)}Reagendar</button></div>
        ${open ? `<div style="display:flex;gap:8px"><button class="pbtn soft" style="flex:1" data-act="ag-noshow">${ic("userx", 17)}Não veio</button><button class="pbtn soft" style="flex:1;color:var(--red)" data-act="ag-cancel">${ic("ban", 17)}Cancelar</button></div>` : ""}
      </div>`;
  };
  SHEETS["cancel"] = () => { const a = A(S.apt); return `<h3>Cancelar o atendimento da ${first(a.client)}?</h3><p>${hm(a.start)} com ${pro(a.pro).name} · ${brl(sum(a.items))}. O horário fica livre. Dá para desfazer nos próximos segundos.</p><div class="col"><button class="pbtn" style="background:var(--red);color:#fff" data-act="ag-cancel-ok">Cancelar atendimento</button><button class="pbtn soft" data-act="ag-open" data-id="${a.id}">Voltar</button></div>`; };

  // ---------- Clientes ----------
  const CLI = {
    "Carla Mendes": { birth: "14/03", email: "carla.m@exemplo.com", origem: "Indicação", care: ["Couro cabeludo sensível"], consent: "29 out 2026", tel: "(11) 98765-4321", since: "mar/2025", visits: 9, avg: 182, last: "30 set", note: "Quer o tom um pouco mais claro que da última vez.", hist: [["30 set", "Coloração + Hidratação", "Bruna", 200], ["19 ago", "Coloração", "Bruna", 170], ["08 jul", "Corte", "Bruna", 80]] },
    "Renata Costa": { birth: "02/11", soon: "em 4 dias", origem: "Instagram", care: [], tel: "(11) 97654-3210", since: "jan/2025", visits: 7, avg: 95, last: "31 ago", away: 58, note: "Prefere sábado de manhã.", hist: [["31 ago", "Corte", "Bruna", 80], ["26 jul", "Corte + Escova", "Bruna", 140]] }
  };
  const cdata = n => CLI[n] || { tel: "(11) 9xxxx-xxxx", since: "2025", visits: D.clients.find(c => c.n === n)?.visits || 3, avg: 90, last: D.clients.find(c => c.n === n)?.last || "—", note: "", hist: [["12 out", "Escova", "Bruna", 60]] };
  const ORIG = [["Instagram", 9, "#907AD6"], ["Indicação", 3, "#F28482"], ["Google", 1, "#C9C3EE"], ["Passou na frente", 1, "#E7D2C0"]];
  S.cl2 = { f: "todas" };
  ACTS["cli-f"] = (t, { v }) => segMove(t, () => { S.cl2.f = v; render(); });
  ACTS["cli-open"] = (t, { n }) => { S.fc = n; S.over.gm = "ficha"; S.fresh = true; render(); };
  ACTS["cli-back"] = () => { S.over.gm = null; S.fresh = true; render(); };
  function Clientes() {
    const f = S.cl2.f, rows = D.clients.filter(c => f === "todas" || (f === "sumidas" ? c.tag[0] === "warn" : c.tag[1].startsWith("Hoje")));
    return `
      <div style="display:flex;align-items:flex-start;gap:10px"><div style="flex:1"><div class="ptitle">Clientes</div><div class="psub">142 clientes · 3 sumidas</div></div><button class="cbtn dark" data-act="toast" data-msg="Nova cliente: nome e WhatsApp" aria-label="Nova cliente">${ic("plus", 20, 2.2)}</button></div>
      <label class="tile search3">${ic("search", 18)}<input placeholder="Nome ou telefone" aria-label="Buscar cliente"></label>
      ${Segc([["todas", "Todas"], ["sumidas", "Sumidas", 2], ["hoje", "Hoje", 3]], f, "cli-f")}
      <div class="tile grp">${rows.map(c => `<div class="gr" data-act="cli-open" data-n="${c.n}" role="button" tabindex="0" style="cursor:pointer">${av(c.n, 40)}<div class="grow"><b>${c.n}</b><span class="s">Última visita ${c.last} · ${c.visits} visitas</span></div><span class="tag ${c.tag[0]}">${c.tag[1]}</span></div>`).join("")}</div>
      <div class="sh"><h2>De onde vêm as clientes novas</h2><span style="font-size:12px;color:var(--ink-3)">outubro · exemplo</span></div>
      <div class="tile"><div class="split3">${ORIG.map(([k, n, col]) => `<i style="flex:${n};background:${col}"></i>`).join("")}</div><div class="leg3">${ORIG.map(([k, n, col]) => `<div><i style="background:${col}"></i><span>${k}</span><b>${n}</b></div>`).join("")}</div></div>
      ${f !== "hoje" ? `<div class="sh"><h2>Sugestão</h2></div><div class="sugs">${Sug("cor", "users", "Clientes sumidas", "Renata e Bianca há mais de 50 dias", "Juntas, ~R$ 190 por visita", "Chamar no WhatsApp", "Abriria o WhatsApp com mensagem pronta para cada uma")}</div>` : ""}`;
  }
  SCREENS["gm:cli"] = Clientes;
  INFO["gm:cli"] = "Achar a cliente rápido e ver quem sumiu. A etiqueta da linha diz o que importa agora (hoje às 10:30, sumida há 58 dias).";
  function Ficha() {
    const n = S.fc, c = cdata(n);
    return `
      <div class="bar3"><button class="cbtn" data-act="cli-back" aria-label="Voltar">${ic("chevR", 20, 2).replace("<svg", `<svg style="transform:rotate(180deg)"`)}</button><div class="grow"></div><button class="cbtn" data-act="toast" data-msg="Editar cliente" aria-label="Editar">${ic("gear", 18)}</button></div>
      <div style="text-align:center">${av(n, 84)}<div style="font-size:22px;font-weight:600;margin-top:10px;letter-spacing:-.02em">${n}</div><div class="psub">${c.tel} · cliente desde ${c.since}</div></div>
      <div class="qacts">${[["phone", "Ligar"], ["wa", "WhatsApp"], ["calplus", "Agendar"]].map(([i, l]) => `<button data-act="toast" data-msg="${l}: ${first(n)}"><span class="cbtn">${ic(i, 20)}</span>${l}</button>`).join("")}</div>
      <div class="stats3"><div class="tile"><div class="t-v">${c.visits}</div><div class="t-l">visitas</div></div><div class="tile"><div class="t-v">${brl(c.avg).replace(",00", "")}</div><div class="t-l">por visita</div></div><div class="tile"><div class="t-v">${c.last}</div><div class="t-l">última visita</div></div></div>
      ${c.away ? `<div class="ban" style="margin-top:12px"><span class="bi">${ic("clock", 18, 2)}</span><div class="grow"><b>Não vem há ${c.away} dias</b><span class="s">Costuma voltar a cada 5 semanas</span></div><button class="pbtn sm dark" data-act="toast" data-msg="Abriria o WhatsApp com mensagem pronta">Chamar</button></div>` : ""}
      ${F3.faltasOf?.(n) ? `<div class="ban" style="margin-top:12px"><span class="bi">${ic("userx", 17, 2)}</span><div class="grow"><b>${F3.faltasOf(n)} falta${F3.faltasOf(n) > 1 ? "s" : ""} em 6 meses</b><span class="s">Vale confirmar a presença na véspera.</span></div></div>` : ""}
      <div class="sh"><h2>Perfil</h2><button data-act="toast" data-msg="Editar perfil da cliente">Editar</button></div>
      <div class="tile grp">${[["cal", "Aniversário", c.birth || "Não informado", c.soon], ["send", "E-mail", c.email || "Não informado"], ["spark", "Como conheceu", c.origem || "Não informado"]].map(([i, b, v, tag]) => `<div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic(i, 16, 2)}</span><div class="grow"><b style="font-weight:500">${b}</b><span class="s">${v}</span></div>${tag ? `<span class="tag live2">${ic("spark", 12, 2.2)}${tag}</span>` : ""}</div>`).join("")}</div>
      <div class="sh"><h2>Cuidados</h2><span style="font-size:12px;color:var(--ink-3)">dado de saúde</span></div>
      ${(c.care || []).length ? `<div class="tile grp">${c.care.map(x => `<div class="gr"><span class="bi" style="background:rgba(201,131,26,.14);color:var(--amber)">${ic("alert", 16, 2)}</span><div class="grow"><b>${x}</b><span class="s">Aparece para a profissional antes do atendimento</span></div></div>`).join("")}<div class="gr"><span class="bi" style="background:rgba(46,158,106,.12);color:var(--green)">${ic("shield", 16, 2)}</span><div class="grow"><b style="font-weight:500">Autorização da cliente</b><span class="s">Aceita em ${c.consent} · pela página de reserva</span></div></div></div>` : `<div class="tile empty3" style="padding:16px"><b>Nenhum cuidado informado</b><span>A cliente pode completar pelo link da reserva, ou a equipe registra no atendimento.</span></div>`}
      ${c.note ? `<div class="sh"><h2>Observação</h2></div><div class="tile"><div class="quote2" style="margin:0">${ic("quote", 15, 2)}<span>${c.note}</span></div></div>` : ""}
      <div class="sh"><h2>Histórico</h2></div>
      <div class="tile grp">${c.hist.map(([d, s, p, v]) => `<div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic("scissors", 16, 2)}</span><div class="grow"><b>${s}</b><span class="s">${d} · com ${p}</span></div><span class="val">${brl(v)}</span></div>`).join("")}</div>`;
  }
  SCREENS["gm:ficha"] = Ficha;
  INFO["gm:ficha"] = "Ficha com ações rápidas (ligar, WhatsApp, agendar), números que importam e o histórico. Sem fotos ou documentos no MVP.";

  // ---------- Financeiro ----------
  S.fin = { per: "hoje", caixa: false };
  RESETS.push(() => { S.fin = { per: "hoje", caixa: false }; });
  ACTS["fin-per"] = (t, { v }) => segMove(t, () => { S.fin.per = v; render(); });
  ACTS["fin-caixa"] = () => { S.sheet = "caixa"; render(); };
  ACTS["fin-caixa-ok"] = () => { S.fin.caixa = true; S.sheet = null; render(); toast("Caixa conferido · R$ 80,00 em dinheiro"); };
  SHEETS["caixa"] = () => { const c = S.fn?.closed;
    return `<h3>Caixa de hoje</h3><p>${c ? `Fechado às ${c.at} por ${c.by}${c.dif ? `, com diferença de ${brl(Math.abs(c.dif))} (${c.why})` : ", tudo conferido"}.` : "Ainda aberto. O fechamento, com a conferência de cada forma de pagamento, é feito no computador."}</p>
    <div class="tile grp">${[["Dinheiro esperado na gaveta", 243], ["Pix", 385], ["Débito", 180], ["Crédito", 310]].map(([l, v]) => `<div class="gr"><div class="grow"><b style="font-weight:500">${l}</b></div><span class="val" style="font-size:14px">${brl(v)}</span></div>`).join("")}</div>
    <button class="pbtn soft" style="width:100%;margin-top:12px" data-act="sheet-x">Entendi</button>`; };
  function Fin() {
    const p = S.fin.per, recv = p === "hoje" ? S.gm.recv : p === "semana" ? 4380 : 18420, prev = p === "hoje" ? 1070 : p === "semana" ? 5200 : 21600;
    const parts = [{ k: "Salão", v: recv * .3, color: "#907AD6", me: true, lbl: "salão" }, { k: "Fornecedora", v: recv * .2, color: "#E7D2C0" }, { k: "Profissionais", v: recv * .46, color: "#C9C3EE" }, { k: "Assistentes", v: recv * .04, color: "#F28482" }];
    return `
      <div class="ptitle">Financeiro</div><div class="psub">Studio Exemplo</div>
      ${Segc([["hoje", "Hoje"], ["semana", "Semana"], ["mes", "Mês"]], p, "fin-per")}
      <div class="tile gl hero3" style="margin-top:4px">
        <div class="t-h"><span class="lbl">Recebido ${p === "hoje" ? "hoje" : p === "semana" ? "na semana" : "em outubro"}</span><span class="ne">${ic("ne", 20)}</span></div>
        <div class="t-v">${CU("fin" + p, recv)}</div>
        <div class="prog">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.round(recv / prev * 10) ? "on" : ""}"></i>`).join("")}</div>
        <div class="gpills"><span class="gpill">de ${brl(prev).replace(",00", "")} previstos</span><span class="gpill">${Math.round(recv / prev * 100)}%</span></div>
      </div>
      <div class="bento">
        <button class="tile" data-act="toast" data-msg="Repasses: Bruna R$ 300 hoje 17h · Camila R$ 210 sex"><div class="t-h"><span class="icirc">${ic("send", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v">${amt(510)}</div><div class="t-l">Repasses a pagar</div><div class="t-s">próximo hoje às 17:00</div></button>
        <button class="tile" data-act="fin-caixa"><div class="t-h"><span class="icirc">${ic("cash", 18)}</span>${S.fin.caixa ? `<span class="tag ok">${ic("check", 12, 2.2)}Conferido</span>` : `<span class="ne">${ic("ne", 18)}</span>`}</div><div class="t-v">${amt(80)}</div><div class="t-l">Dinheiro no caixa</div><div class="t-s">${S.fin.caixa ? "conferido agora" : "toque para conferir"}</div></button>
      </div>
      <div class="sh"><h2>Divisão ${p === "hoje" ? "de hoje" : p === "semana" ? "da semana" : "do mês"}</h2><span style="font-size:12px;color:var(--ink-3)">por parceria</span></div>
      <div class="tile" style="display:flex;flex-direction:column;align-items:center">${Gauge(parts, recv)}<div class="leg3" style="width:100%">${parts.map(s => `<div class="${s.me ? "me" : ""}"><i style="background:${s.color}"></i><span>${s.k}</span><b>${brl(s.v)}</b></div>`).join("")}</div></div>
      <div class="sh"><h2>Extrato de hoje</h2><button data-act="toast" data-msg="Exportar para o contador (depois do MVP)">Exportar</button></div>
      <div class="tile grp">${[["Ana Ribeiro", "Corte · Bruna · Pix", 80, "finalizado"], ...(S.closedIds?.c1 ? [["Gabi Fontes", "Manicure · Camila", 45, "finalizado"]] : []), ...(S.closedIds?.a2 ? [["Carla Mendes", "Coloração + Hidratação · Bruna", S.closedIds.a2.total, "finalizado"]] : []), ["Helena Vaz", "Pé e mão · Camila · Dinheiro", 70, "finalizado"], ["Marina Alves", "Coloração · ontem", 190, "unsure"]].map(([c, s, v, st]) => `<div class="gr">${av(c, 38)}<div class="grow"><b>${c}</b><span class="s">${s}</span><div style="margin-top:4px">${Tag(st)}</div></div><span class="val">${brl(v)}</span></div>`).join("")}</div>`;
  }
  SCREENS["gm:fin"] = Fin;
  INFO["gm:fin"] = "Quanto entrou contra o previsto (destaque), o que precisa sair (repasses) e o dinheiro físico a conferir. Cada linha do extrato tem status.";

  // ---------- Mensagens (celular): fila de 1 clique; automáticas e campanhas ficam no computador ----------
  function Msg() {
    const g = F3.crQueue(), sent = S.cr.sent, left = g.reduce((t, [k, , , l]) => t + l.filter(x => !sent[k + x.c.n]).length, 0);
    return `<div class="ptitle">Mensagens</div><div class="psub">${left ? `${left} para enviar hoje` : "Tudo enviado hoje"} · WhatsApp sem integração</div>
      ${g.map(([k, t, sub, l]) => `<div class="sh"><h2>${t}</h2><span style="font-size:12px;color:var(--ink-3)">${l.filter(x => !sent[k + x.c.n]).length} de ${l.length}</span></div>
        <div class="tile grp">${l.map(x => { const done = sent[k + x.c.n];
          return `<div class="gr ${done ? "off" : ""}">${av(x.c.n, 40)}<div class="grow"><b>${x.c.n}</b><span class="s">${x.s}</span></div>${done ? `<span class="tag conf">Aberta</span>` : `<button class="pbtn sm soft" data-act="cr-one" data-k="${k}" data-n="${x.c.n}">${ic("wa", 15, 2)}Abrir</button>`}</div>`; }).join("")}</div>`).join("")}
      <div class="ban" style="margin-top:14px"><span class="bi">${ic("layers", 17, 2)}</span><div class="grow"><b>Automáticas e campanhas no computador</b><span class="s">Aqui ficam só os envios de 1 clique de hoje.</span></div></div>`;
  }
  SCREENS["gm:msg"] = Msg;
  INFO["gm:msg"] = "No celular, só a fila de 1 clique: tocar em Abrir leva direto à conversa no WhatsApp com a mensagem pronta. Automáticas e campanhas são configuradas no computador.";

  // ---------- Config ----------
  function Cfg() {
    const row = (i, b, s, red) => `<div class="gr" data-act="toast" data-msg="${b}" role="button" tabindex="0" style="cursor:pointer"><span class="bi" style="background:${red ? "rgba(214,69,69,.1)" : "var(--fill)"};color:${red ? "var(--red)" : "var(--ink-2)"}">${ic(i, 17, 2)}</span><div class="grow"><b style="${red ? "color:var(--red)" : ""}">${b}</b>${s ? `<span class="s">${s}</span>` : ""}</div>${red ? "" : `<span class="chev">${ic("chevR", 18)}</span>`}</div>`;
    return `
      <div class="ptitle">Configurações</div><div class="psub">Studio Exemplo</div>
      <div class="ban" style="margin-top:12px"><span class="bi">${ic("layers", 17, 2)}</span><div class="grow"><b>Ajustes completos no computador</b><span class="s">Serviços, réguas, equipe, horários e mensagens automáticas.</span></div></div>
      <div class="tile gl" style="margin-top:16px;padding:18px"><div class="t-h"><span class="lbl" style="font-size:13px;font-weight:500">Link de reserva do salão</span>${ic("link", 18, 2)}</div><div style="font-size:17px;font-weight:600;margin-top:12px">fechou.app/studio-exemplo</div><div class="t-s" style="margin-top:4px">12 reservas por este link esta semana</div><div class="gpills"><button class="gpill" data-act="toast" data-msg="Link copiado">${ic("link", 13, 2)}Copiar</button><button class="gpill" data-act="view" data-v="cli">${ic("eye", 13, 2)}Ver como cliente</button></div></div>
      <div class="sh"><h2>Salão</h2></div>
      <div class="tile grp">${row("home", "Dados do salão", "Nome, endereço, WhatsApp")}${row("clock", "Horário de funcionamento", "Ter a Sáb · 9h às 19h")}${row("cal", "Agenda aberta para clientes", "Até 60 dias à frente")}${row("users", "Equipe", "3 profissionais · 1 assistente")}${row("scissors", "Serviços e preços", "12 serviços")}</div>
      <div class="sh"><h2>Dinheiro</h2></div>
      <div class="tile grp">${row("chart", "Regras da parceria", "Divisão por serviço (Lei Salão Parceiro)")}${row("card", "Formas de pagamento", "Pix, crédito, débito, dinheiro")}${row("send", "Repasses", "Diário às 17:00 · Pix")}</div>
      <div class="tile grp" style="margin-top:12px">${row("x", "Sair da conta", "", true)}</div>`;
  }
  SCREENS["gm:cfg"] = Cfg;
  INFO["gm:cfg"] = "Ajustes em listas agrupadas. O link de reserva do salão fica em destaque por ser o que traz cliente.";
})();
