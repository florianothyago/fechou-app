// Fechou · lab v3 — jornada da profissional além do Hoje: fechamento (compartilhado com a gestora),
// resultado com etapas, Ganhos, Histórico, Perfil e o menu do botão +. Dados fictícios.
(() => {
  const { D, S, ic, av, amt, brl, hm, first, sum, A, Tag, CU, Segc, segMove, toast, render, showUT, SIMS, SCREENS, ACTS, SHEETS, INFO, RESETS } = window.F3;

  // ---------- fechamento ----------
  // divisão fictícia do lab: salão 30%, produto 20%, assistente R$ 15 quando há; o resto + gorjeta é da executora.
  // Com a Carla (R$ 200 + gorjeta R$ 30) reproduz a matriz provada: 60 / 40 / 115 / 15.
  function split(c) {
    const a = A(c.id), svc = sum(c.items.filter((_, i) => c.on[i]));
    const salao = svc * .3, forn = svc * .2, assist = a.assist ? 15 : 0, me = svc - salao - forn - assist + c.tip;
    return [
      { k: "Salão", who: "Studio Exemplo", v: salao, color: "#C9C3EE" },
      { k: "Fornecedora", who: "produtos", v: forn, color: "#E7D2C0" },
      { k: pro(c), who: "executora · inclui gorjeta", v: me, color: "#907AD6", me: true },
      ...(assist ? [{ k: "Assistente", who: "Lia", v: assist, color: "#F28482" }] : [])
    ];
  }
  const pro = c => F3.pro(A(c.id).pro).name;
  const total = c => sum(c.items.filter((_, i) => c.on[i])) + c.tip;
  const role = () => S.view === "gm" ? "gm" : "pro";
  S.closedIds = {};
  // trocar a simulação dentro do fechamento reabre a mesma comanda; fora dele, limpa tudo
  RESETS.push(k => {
    if (/:(fechar|ok)$/.test(k || "") && S.cl) { const id = S.cl.id; ACTS["open-close"](null, { id }); return; }
    S.closedIds = {}; S.cl = null; S.over = {};
  });

  const CLOSE_SIMS = [
    ["ok", "Grava normalmente", 720, "Itens, gorjeta e pagamento numa tela só. O botão do rodapé mostra o valor exato e só libera depois de escolher a forma de pagamento (uma por comanda)."],
    ["price", "Preço mudou no caminho", 720, "Entre abrir e confirmar, o preço da Hidratação mudou. O app não cobra o valor velho: mostra a diferença na linha e pede para confirmar o novo total."],
    ["unsure", "Conexão caiu ao gravar", 720, "O servidor não respondeu. O resultado vira <b>Não sabemos se gravou</b>, com etapa tracejada e <b>Verificar agora</b>, para ninguém fechar duas vezes."],
    ["fail", "Falhou antes de gravar", 720, "Erro claro: nada foi gravado nem dividido. O mesmo botão vira <b>Tentar de novo</b>."]
  ];
  SIMS["pro:fechar"] = CLOSE_SIMS; SIMS["gm:fechar"] = CLOSE_SIMS;
  INFO["pro:fechar"] = "Fechar sem ajuda, em poucos toques, sabendo quanto vai receber. A profissional vê só a parte dela.";
  INFO["gm:fechar"] = "Mesmo componente de fechamento, mas a gestora vê a divisão completa: salão, fornecedora, executora e assistente.";

  ACTS["open-close"] = (t, { id }) => {
    const a = A(id);
    S.cl = { id, items: a.items.map(i => [...i]), on: a.items.map(() => true), tip: id === "a2" ? 30 : 0, method: null, phase: "edit", priced: false, failed: false, date: null, result: null };
    S.over[S.view] = "fechar"; S.sheet = null; S.fresh = true; render();
  };
  ACTS["cl-back"] = () => { S.over[S.view] = null; S.fresh = true; render(); };
  ACTS["cl-item"] = (t, { i }) => { S.cl.tech = document.getElementById("cltech")?.value || S.cl.tech; S.cl.on[i] = !S.cl.on[i]; render(); };
  ACTS["cl-tip"] = (t, { v }) => segMove(t, () => { S.cl.tech = document.getElementById("cltech")?.value || S.cl.tech; S.cl.tip = +v; render(); });
  ACTS["cl-method"] = (t, { v }) => { S.cl.tech = document.getElementById("cltech")?.value || S.cl.tech; S.cl.method = v; render(); };
  ACTS["cl-confirm"] = () => {
    const c = S.cl, sim = F3.getSim("pro:fechar".replace("pro", S.view));
    c.tech = document.getElementById("cltech")?.value || c.tech; c.phase = "busy"; render();
    setTimeout(() => {
      if (sim === "price" && !c.priced) { c.priced = true; c.items[1] = ["Hidratação", 35, 30]; c.phase = "edit"; render(); return; }
      if (sim === "fail" && !c.failed) { c.failed = true; c.phase = "fail"; render(); return; }
      c.result = sim === "unsure" ? "unsure" : "ok"; c.phase = "edit"; finish();
    }, 1100);
  };
  ACTS["cl-verify"] = () => { S.cl.phase = "busy"; render(); setTimeout(() => { S.cl.result = "ok"; S.cl.phase = "edit"; finish(); toast("Confirmado: a comanda foi gravada uma vez só."); }, 1200); };
  function finish() {
    const c = S.cl, me = split(c).find(s => s.me).v;
    if (c.result === "ok") { S.closedIds[c.id] = { me, total: total(c) }; if (S.view === "gm") S.gm.recv += total(c); }
    S.over[S.view] = "ok"; S.fresh = true; render();
  }
  ACTS["cl-date"] = (t, { v }) => { S.cl.date = v; render(); };
  ACTS["cl-done"] = () => { if (S.cl.date) toast(`Retorno da ${first(A(S.cl.id).client)} agendado para ${S.cl.date} às 10:30`); S.over[S.view] = null; S.fresh = true; render(); };

  const Back = (act = "cl-back") => `<button class="cbtn" data-act="${act}" aria-label="Voltar">${ic("chevR", 20, 2)}</button>`.replace("<svg", `<svg style="transform:rotate(180deg)"`);
  function Closing() {
    const c = S.cl, a = A(c.id), gm = role() === "gm", sp = split(c), me = sp.find(s => s.me), tot = total(c);
    const price = c.priced ? `<div class="ban"><span class="bi">${ic("alert", 18, 2)}</span><div class="grow"><b>O preço da Hidratação mudou</b><span class="s">Era ${brl(30)}, agora é ${brl(35)}. Confira o novo total antes de confirmar.</span></div></div>` : "";
    const fail = c.phase === "fail" ? `<div class="ban"><span class="bi" style="background:rgba(214,69,69,.12);color:var(--red)">${ic("x", 18, 2.2)}</span><div class="grow"><b>Não foi gravado</b><span class="s">Nada foi registrado nem dividido. Pode tentar de novo.</span></div></div>` : "";
    return `
      <div class="bar3">${Back()}<div class="grow"><b>Fechar comanda</b><span class="s">${a.client} · ${hm(a.start)}</span></div>${av(a.client, 42)}</div>
      ${price}${fail}
      <div class="sh"><h2>Itens</h2><button data-act="toast" data-msg="Adicionar item: lista de serviços e produtos do salão">+ Adicionar</button></div>
      <div class="tile grp">${c.items.map(([n, v, old], i) => `<div class="gr ${c.on[i] ? "" : "off"}"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic(i ? "spark" : "scissors", 17, 2)}</span><div class="grow"><b>${n}</b><span class="s">${i ? "Adicional" : "Serviço"}</span></div><span class="val ${old ? "up" : ""}">${old ? `<s>${brl(old)}</s>` : ""}${brl(v)}</span><button class="toggle3" role="switch" aria-checked="${c.on[i]}" aria-label="${n}" data-act="cl-item" data-i="${i}"></button></div>`).join("")}</div>
      <div class="sh"><h2>Gorjeta</h2><span style="font-size:12px;color:var(--ink-3)">100% para ${me.k}</span></div>
      ${Segc([[0, "Sem"], [10, "R$ 10"], [20, "R$ 20"], [30, "R$ 30"]], c.tip, "cl-tip")}
      <div class="sh" style="margin-top:14px"><h2>Pagamento</h2><span style="font-size:12px;color:var(--ink-3)">uma forma por comanda</span></div>
      <div class="picks">${[["Pix", "pix", "na hora"], ["Crédito", "card", "maquininha"], ["Débito", "card", "maquininha"], ["Dinheiro", "cash", "entra no caixa"]].map(([m, i, s]) => `<button class="tile pick" data-act="cl-method" data-v="${m}" aria-pressed="${c.method === m}"><span class="icirc">${ic(i, 18)}</span><div><b>${m}</b><div class="s">${s}</div></div>${c.method === m ? `<span class="chk">${ic("check", 13, 3)}</span>` : ""}</button>`).join("")}</div>
      <div class="sh"><h2>Para a próxima vez</h2><span style="font-size:12px;color:var(--ink-3)">opcional · só a equipe vê</span></div>
      <textarea id="cltech" class="ta3" rows="2" placeholder="Ex.: fórmula 7.1 + 20 vol, 35 min de pausa · franja mais curta">${c.tech || ""}</textarea>
      <div class="t-s" style="margin:6px 2px 0">Aparece no cartão da próxima visita de ${first(a.client)}, para quem for atender.</div>
      <div class="sh"><h2>${gm ? "Divisão" : "Você recebe"}</h2><span style="font-size:12px;color:var(--ink-3)">prévia do servidor</span></div>
      ${gm ? `<div class="tile"><div class="split3">${sp.map((s, i) => `<i style="flex:${s.v};background:${s.color};animation-delay:${i * 60}ms"></i>`).join("")}</div><div class="leg3">${sp.map(s => `<div class="${s.me ? "me" : ""}"><i style="background:${s.color}"></i><span>${s.k} <small style="color:var(--ink-3);font-weight:400">· ${s.who}</small></span><b>${brl(s.v)}</b></div>`).join("")}</div></div>`
        : `<div class="tile" style="display:flex;align-items:center;gap:14px"><span class="icirc" style="color:var(--purple-d)">${ic("wallet", 18)}</span><div class="grow"><div style="font-size:28px">${amt(me.v)}</div><div class="t-s">inclui a gorjeta de ${brl(c.tip)} · repasse hoje às 17:00</div></div></div>`}`;
  }
  Closing.foot = () => {
    const c = S.cl, tot = total(c), busy = c.phase === "busy";
    const label = busy ? `<span class="spin"></span>` : c.phase === "fail" ? `${ic("refresh", 18, 2)}Tentar de novo` : `Confirmar ${brl(tot)}`;
    return `<div class="foot3"><div class="tot"><small>Total</small>${amt(tot)}</div><button class="pbtn coral" data-act="cl-confirm" ${c.method && !busy ? "" : "disabled"}>${label}</button></div>`;
  };
  SCREENS["pro:fechar"] = Closing; SCREENS["gm:fechar"] = Closing;

  function Result() {
    const c = S.cl, a = A(c.id), gm = role() === "gm", ok = c.result === "ok", me = split(c).find(s => s.me).v, tot = total(c);
    const steps = ok ? `
        <div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Comanda fechada</b><span>28 out · ${hm(F3.NOW())} · ${c.method}</span></div>${Tag("finalizado")}</div>
        <div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Divisão gravada</b><span>${gm ? `${split(c).length} partes · soma ${brl(tot)}` : `Sua parte: ${brl(me)}`}</span></div></div>
        <div class="step cur"><span class="dt"></span><div><b>Repasse previsto</b><span>Hoje às 17:00 · Pix</span></div><span class="tag live2">Hoje</span></div>
        <div class="step"><span class="dt"></span><div><b>Recebido</b><span>Aparece no extrato</span></div></div>` : `
        <div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Comanda enviada</b><span>28 out · ${hm(F3.NOW())} · ${c.method}</span></div></div>
        <div class="step unsure"><span class="dt"></span><div><b>Gravação sem resposta</b><span>A conexão caiu antes da confirmação</span></div>${Tag("unsure")}</div>
        <div class="step"><span class="dt"></span><div><b>Divisão</b><span>Aguardando verificação</span></div></div>`;
    return `
      <div class="done3">
        <div class="mark3 ${ok ? "" : "unsure"}">${ok ? `<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>` : ic("help", 40, 2.2)}</div>
        <h2>${ok ? "Comanda fechada" : "Não sabemos se gravou"}</h2>
        <div class="psub">${ok ? `${a.client} · ${c.method}` : "Não feche de novo. Verifique primeiro para não cobrar duas vezes."}</div>
        ${ok ? `<div class="gain3">+ ${CU(gm ? "clgm" : "clme", gm ? tot : me)}</div><div class="t-s">${gm ? "recebidos no caixa de hoje" : "para você, já com a gorjeta"}</div>` : ""}
      </div>
      ${ok ? `<div class="confetti">${Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#907AD6", "#F28482", "#F3C9A0", "#C9B8F2"][i % 4]};animation-delay:${(i % 7) * 60}ms"></i>`).join("")}</div>` : ""}
      <div class="tile" style="margin-top:22px"><div class="steps">${steps}</div></div>
      ${ok ? `<div class="sh"><h2>Já agendar o retorno da ${first(a.client)}?</h2></div><div class="t-s" style="margin:-6px 2px 10px">Ela costuma voltar a cada 5 semanas</div>
      <div class="dchips">${[["Ter", "02 dez"], ["Qua", "03 dez"], ["Sáb", "06 dez"]].map(([d, n]) => `<button class="tile" data-act="cl-date" data-v="${n}" aria-pressed="${c.date === n}">${n}<small>${d} · 10:30</small></button>`).join("")}</div>` : ""}`;
  }
  Result.foot = () => {
    const c = S.cl;
    if (c.result !== "ok") return `<div class="foot3"><button class="pbtn dark" data-act="cl-verify" ${c.phase === "busy" ? "disabled" : ""}>${c.phase === "busy" ? `<span class="spin"></span>` : `${ic("refresh", 18, 2)}Verificar agora`}</button></div>`;
    return `<div class="foot3"><button class="pbtn ${c.date ? "purple" : "soft"}" data-act="cl-done">${c.date ? `Agendar ${c.date} e voltar` : "Voltar para o Hoje"}</button></div>`;
  };
  SCREENS["pro:ok"] = Result; SCREENS["gm:ok"] = Result;
  INFO["pro:ok"] = "Recompensa clara (quanto ganhou), onde o dinheiro está (etapas) e o próximo passo que traz receita (retorno da cliente).";
  INFO["gm:ok"] = INFO["pro:ok"];

  // ---------- Ganhos ----------
  S.gan = { per: "semana", verified: false };
  RESETS.push(() => { S.gan = { per: "semana", verified: false }; });
  ACTS["gan-per"] = (t, { v }) => segMove(t, () => { S.gan.per = v; render(); });
  ACTS["gan-verify"] = () => { S.gan.busy = true; render(); setTimeout(() => { S.gan.busy = false; S.gan.verified = true; render(); toast("Confirmado: o fechamento da Marina está gravado."); }, 1100); };
  const todayMe = () => 40 + (S.closedIds.a2?.me || 0);
  function Ganhos() {
    const g = S.gan, wk = g.per === "semana";
    const bars = wk ? D.proWeek.map(([d, v, t]) => [d, t ? todayMe() : v, t]) : [["S1", 820], ["S2", 960], ["S3", 740], ["S4", 425 + todayMe(), true]];
    const max = Math.max(...bars.map(b => b[1] || 0));
    const feed = [{ day: "Hoje", rows: [{ c: "Ana Ribeiro", s: "Corte", v: 40 }, ...(S.closedIds.a2 ? [{ c: "Carla Mendes", s: "Coloração + Hidratação", v: S.closedIds.a2.me }] : [])] }, ...D.proFeed.slice(1)];
    return `
      <div class="ptitle">Ganhos</div><div class="psub">Semana de 26 out a 1 nov</div>
      <div class="tile gl hero3 tall">
        <div class="t-h"><span class="lbl">A receber no próximo repasse</span><button class="ne" data-act="toast" data-msg="Como é calculado: soma das suas partes ainda não repassadas" aria-label="Como é calculado">${ic("help", 19)}</button></div>
        <div class="t-v">${CU("gsaldo", 425 + todayMe())}</div>
        <div class="gpills"><span class="gpill">${ic("clock", 13, 2)}Hoje às 17:00</span><span class="gpill">${ic("pix", 13, 2)}Pix</span></div>
      </div>
      <div class="tile over3">
        ${Segc([["semana", "Semana"], ["mes", "Mês"]], g.per, "gan-per")}
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin:6px 2px 14px"><span class="t-l" style="margin:0">${wk ? "Ganho por dia" : "Ganho por semana"}</span><b style="font-size:15px;font-weight:600">${brl(bars.reduce((t, b) => t + (b[1] || 0), 0))}</b></div>
        <div class="wbars">${bars.map(([d, v, t]) => `<div class="${t ? "today" : ""}"><span>${v ? Math.round(v) : ""}</span><i style="height:${v ? Math.max(8, v / max * 80) : 4}px"></i>${d}</div>`).join("")}</div>
      </div>
      ${g.verified ? "" : `<div class="ban"><span class="bi">${ic("help", 18, 2)}</span><div class="grow"><b>1 fechamento sem confirmação</b><span class="s">Marina Alves · Coloração · ontem · ${brl(95)}</span></div><button class="pbtn sm dark" data-act="gan-verify">${g.busy ? `<span class="spin2"></span>` : "Verificar"}</button></div>`}
      <div class="sh"><h2>Extrato</h2><button data-act="toast" data-msg="Filtro por período e exportar (depois do MVP)">Filtrar</button></div>
      ${feed.map(d => `<div class="dayh">${d.day}</div><div class="tile grp">${d.rows.map(r => Ledger(r, g.verified)).join("")}</div>`).join("")}`;
  }
  const Ledger = (r, verified) => {
    const tag = r.payout ? `<span class="tag conf">${ic("send", 12, 2.2)}Repasse</span>` : r.refund ? `<span class="tag bad">${ic("undo", 12, 2.2)}Estorno</span>` : r.warn && !verified ? Tag("unsure") : "";
    return `<div class="gr" data-act="rc" data-c="${r.c}" data-s="${r.s}" data-v="${r.v}" role="button" tabindex="0" style="cursor:pointer">${r.payout ? `<span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("send", 17, 2)}</span>` : av(r.c.replace("Estorno · ", ""), 38)}<div class="grow"><b>${r.c}</b><span class="s">${r.s}</span>${tag ? `<div style="margin-top:4px">${tag}</div>` : ""}</div><span class="val" style="${r.v < 0 ? "color:var(--ink-2)" : ""}">${r.v < 0 ? "−" : "+"} ${brl(Math.abs(r.v))}</span></div>`;
  };
  SCREENS["pro:ganhos"] = Ganhos;
  INFO["pro:ganhos"] = "Quanto vou receber e quando (destaque), como foi a semana, e cada real explicável até o atendimento. Pendência aparece antes do extrato.";

  // recibo (folha)
  ACTS["rc"] = (t, d) => { S.rc = d; S.sheet = "rc"; render(); };
  SHEETS["rc"] = () => {
    const r = S.rc, v = +r.v;
    return `<div style="display:flex;gap:12px;align-items:center">${av(r.c, 46)}<div><h3>${r.c}</h3><span style="font-size:12.5px;color:var(--ink-3)">${r.s} · 28 out</span></div></div>
      <div style="font-size:36px;margin:16px 0 6px">${amt(v)}</div><div class="t-s">${v < 0 ? "saída da sua conta" : "sua parte neste atendimento"}</div>
      <div class="tile" style="margin:16px 0 14px"><div class="steps"><div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Comanda fechada</b><span>Pix · gravada uma vez</span></div></div><div class="step done"><span class="dt">${ic("check", 14, 2.6)}</span><div><b>Divisão gravada</b><span>Sua parte ${brl(Math.abs(v))}</span></div></div><div class="step cur"><span class="dt"></span><div><b>Repasse previsto</b><span>Hoje às 17:00</span></div></div></div></div>
      <div class="col"><button class="pbtn soft" data-act="toast" data-msg="Compartilhar recibo em PDF (depois do MVP)">${ic("share", 17)}Compartilhar recibo</button><button class="pbtn line" data-act="sheet-x">Fechar</button></div>`;
  };

  // ---------- Histórico ----------
  S.hist = { f: "todos", q: "" };
  ACTS["hist-f"] = (t, { v }) => segMove(t, () => { S.hist.f = v; render(); });
  function Hist() {
    const h = S.hist;
    const rows = [
      { day: "Hoje", items: F3.mine().filter(a => a.items.length && a.start < F3.NOW() + 600).map(a => ({ c: a.client, s: a.items.map(i => i[0]).join(" + "), t: hm(a.start), st: S.closedIds[a.id] ? "finalizado" : a.status })) },
      { day: "Ontem", items: [{ c: "Marina Alves", s: "Coloração", t: "16:00", st: "unsure" }, { c: "Paula Santos", s: "Escova", t: "14:00", st: "finalizado" }, { c: "Rita Farias", s: "Corte + Barba", t: "11:00", st: "finalizado" }, { c: "Nina Duarte", s: "Corte", t: "09:30", st: "falta" }] },
      { day: "Segunda, 26", items: [{ c: "Sofia Prado", s: "Coloração", t: "15:00", st: "finalizado" }, { c: "Tânia Reis", s: "Corte", t: "10:00", st: "finalizado" }, { c: "Vera Lins", s: "Corte", t: "09:00", st: "cancelado" }] }
    ].map(d => ({ ...d, items: d.items.filter(i => h.f === "todos" || (h.f === "fechados" ? i.st === "finalizado" : ["cancelado", "falta"].includes(i.st))) })).filter(d => d.items.length);
    return `
      <div class="ptitle">Histórico</div><div class="psub">Seus atendimentos e recibos</div>
      <label class="tile search3">${ic("search", 18)}<input placeholder="Buscar cliente ou serviço" aria-label="Buscar"></label>
      ${Segc([["todos", "Todos"], ["fechados", "Fechados"], ["outros", "Faltas"]], h.f, "hist-f")}
      ${rows.map(d => `<div class="dayh">${d.day}</div><div class="tile grp">${d.items.map(i => `<div class="gr" ${i.st === "finalizado" ? `data-act="rc" data-c="${i.c}" data-s="${i.s}" data-v="40" role="button" tabindex="0" style="cursor:pointer"` : ""}>${av(i.c, 38)}<div class="grow"><b>${i.c}</b><span class="s">${i.t} · ${i.s}</span></div>${Tag(i.st)}</div>`).join("")}</div>`).join("")}`;
  }
  SCREENS["pro:hist"] = Hist;
  INFO["pro:hist"] = "Achar um atendimento antigo e abrir o recibo. Faltas e cancelamentos ficam visíveis, mas separados.";

  // ---------- Perfil ----------
  function Perfil() {
    const row = (i, b, s, msg, red) => `<div class="gr" data-act="toast" data-msg="${msg}" role="button" tabindex="0" style="cursor:pointer"><span class="bi" style="background:${red ? "rgba(214,69,69,.1)" : "var(--fill)"};color:${red ? "var(--red)" : "var(--ink-2)"}">${ic(i, 17, 2)}</span><div class="grow"><b style="${red ? "color:var(--red)" : ""}">${b}</b>${s ? `<span class="s">${s}</span>` : ""}</div>${red ? "" : `<span class="chev">${ic("chevR", 18)}</span>`}</div>`;
    return `
      <div style="text-align:center;padding-top:6px"><span class="av-ring" style="display:inline-block">${av("Bruna", 84)}</span><div style="font-size:22px;font-weight:600;margin-top:10px;letter-spacing:-.02em">Bruna</div><div class="psub">Cabelo · ${D.salon.name}</div></div>
      <div class="tile gl" style="margin-top:18px;padding:18px">
        <div class="t-h"><span class="lbl" style="font-size:13px;font-weight:500">Seu link de reserva</span>${ic("link", 18, 2)}</div>
        <div style="font-size:17px;font-weight:600;margin-top:12px;letter-spacing:-.01em">fechou.app/studio-exemplo/bruna</div>
        <div class="t-s" style="margin-top:4px">Clientes reservam com você sem criar conta</div>
        <div class="gpills"><button class="gpill" data-act="toast" data-msg="Link copiado">${ic("link", 13, 2)}Copiar</button><button class="gpill" data-act="toast" data-msg="Abriria o compartilhar do celular">${ic("share", 13, 2)}Compartilhar</button><button class="gpill" data-act="view" data-v="cli">${ic("eye", 13, 2)}Ver como cliente</button></div>
      </div>
      <div class="sh"><h2>Sua conta</h2></div>
      <div class="tile grp">${row("scissors", "Serviços que você faz", "Corte, Escova, Coloração e mais 2", "Lista de serviços (definida pela gestora)")}${row("clock", "Horários de trabalho", "Ter a Sáb · 9h às 18h", "Horários de trabalho")}${row("bell", "Notificações", "Nova reserva, cancelamento, repasse", "Notificações")}${row("help", "Ajuda", "", "Central de ajuda")}</div>
      <div class="tile grp" style="margin-top:12px">${row("x", "Sair da conta", "", "Sair pede confirmação", true)}</div>`;
  }
  SCREENS["pro:perfil"] = Perfil;
  INFO["pro:perfil"] = "O link pessoal de reserva é o destaque: é o que traz cliente nova. Ajustes ficam numa lista simples.";

  // ---------- bloquear horário (ação rápida do Início) ----------
  S.blq = { slot: "14:15 – 15:00", why: "Almoço" };
  ACTS["blq"] = () => { S.sheet = "blq"; render(); };
  ACTS["blq-slot"] = (t, { v }) => { S.blq.slot = v; render(); };
  ACTS["blq-why"] = (t, { v }) => { S.blq.why = v; render(); };
  ACTS["blq-ok"] = () => { S.sheet = null; showUT(`Horário ${S.blq.slot} bloqueado`, () => {}); render(); };
  SHEETS["blq"] = () => `<h3>Bloquear horário</h3><p>Ninguém consegue reservar nesse intervalo. Você pode desfazer.</p>
    <div class="t-l" style="margin:0 2px 8px">Quando</div>
    <div class="dchips" style="flex-wrap:wrap">${["Agora · 30 min", "14:15 – 15:00", "16:15 – 18:00"].map(v => `<button class="tile" data-act="blq-slot" data-v="${v}" aria-pressed="${S.blq.slot === v}" style="flex:1 1 30%">${v}</button>`).join("")}</div>
    <div class="t-l" style="margin:14px 2px 8px">Motivo</div>
    ${Segc([["Almoço", "Almoço"], ["Pessoal", "Pessoal"], ["Curso", "Curso"]], S.blq.why, "blq-why")}
    <button class="pbtn purple" style="width:100%;margin-top:6px" data-act="blq-ok">${ic("lock", 17, 2)}Bloquear ${S.blq.slot}</button>`;
})();
