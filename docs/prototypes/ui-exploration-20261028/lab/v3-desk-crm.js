// Fechou · lab v3 — bloco A no computador: Clientes (tabela + ficha) e Mensagens (para enviar, automáticas,
// campanhas, histórico). Regras: BR-CRM-001..004 (ciclo, sumidas, autonomia, trava anti-spam), BR-MSG-001..004
// (gatilhos, campanhas, registro de envios, wa.me como plano B), BR-CLI-006/007 (perfil e cuidados). Dados fictícios.
(() => {
  const { S, ic, av, brl, toast, render, getSim, Segc, SCREENS, ACTS, INFO, SIMS, RESETS } = window.F3;

  // ---------- dados de exemplo (hoje = qua 28 out 2026) ----------
  // last = dias desde a última visita concluída · cyc = ciclo médio (null = padrão do salão, menos de 2 visitas)
  // promo = dias desde a última reativação/promoção recebida · opt = não quer mensagens
  const PADRAO = 60;
  const CL = [
    { n: "Renata Costa", tel: "(47) 98450-9921", vis: 7, last: 58, cyc: 35, svc: "Coloração", pro: "Bruna", spent: 1890, orig: "Instagram", bday: "14/03" },
    { n: "Bianca Rocha", tel: "(47) 99601-3348", vis: 4, last: 56, cyc: 40, svc: "Esmaltação em gel", pro: "Camila", spent: 410, orig: "Indicação", bday: "02/07" },
    { n: "Helena Dias", tel: "(47) 99702-1187", vis: 6, last: 52, cyc: 48, svc: "Escova", pro: "Bruna", spent: 520, orig: "Google", bday: "21/01" },
    { n: "Vitória Nunes", tel: "(47) 98823-0045", vis: 3, last: 31, cyc: 30, svc: "Manicure", pro: "Camila", spent: 160, orig: "Instagram", bday: "09/12" },
    { n: "Fernanda Lima", tel: "(47) 99188-7713", vis: 1, last: 62, cyc: null, svc: "Corte", pro: "Bruna", spent: 80, orig: "Passei na frente", bday: "", falta: 1 },
    { n: "Patrícia Lima", tel: "(47) 98911-2290", vis: 9, last: 71, cyc: 45, svc: "Progressiva", pro: "Dani", spent: 2140, orig: "Indicação", bday: "30/05", promo: 6, falta: 2 },
    { n: "Aline Martins", tel: "(47) 99540-6621", vis: 12, last: 33, cyc: 30, svc: "Corte", pro: "Bruna", spent: 1320, orig: "Instagram", bday: "11/08", opt: true },
    { n: "Gabi Fontes", tel: "", vis: 8, last: 38, cyc: 36, svc: "Manicure", pro: "Camila", spent: 390, orig: "Indicação", bday: "", falta: 1 },
    { n: "Juliana Prado", tel: "(47) 99355-4410", vis: 3, last: 49, cyc: 42, svc: "Hidratação", pro: "Bruna", spent: 270, orig: "Google", bday: "17/04", next: "Sex, 30 out · 14:00" },
    { n: "Carla Mendes", tel: "(47) 99812-4410", vis: 9, last: 28, cyc: 30, svc: "Coloração", pro: "Bruna", spent: 1780, orig: "Instagram", bday: "01/11", next: "Hoje · 10:30", care: "Couro cabeludo sensível" },
    { n: "Kátia Moura", tel: "(47) 99135-6672", vis: 6, last: 105, cyc: 70, svc: "Botox capilar", pro: "Dani", spent: 1080, orig: "Instagram", bday: "25/09", next: "Hoje · 11:00" },
    { n: "Débora Souza", tel: "(47) 99277-5540", vis: 15, last: 16, cyc: 21, svc: "Escova", pro: "Bruna", spent: 960, orig: "Indicação", bday: "06/06", next: "Hoje · 13:30" },
    { n: "Luana Ribeiro", tel: "(47) 98760-3321", vis: 5, last: 26, cyc: 30, svc: "Pedicure", pro: "Camila", spent: 240, orig: "Instagram", bday: "02/11" },
    { n: "Marina Alves", tel: "(47) 98877-1203", vis: 11, last: 1, cyc: 35, svc: "Coloração", pro: "Bruna", spent: 2020, orig: "Google", bday: "19/02" },
    { n: "Sofia Andrade", tel: "(47) 99021-8876", vis: 2, last: 12, cyc: 50, svc: "Corte", pro: "Bruna", spent: 160, orig: "Instagram", bday: "29/10" },
    { n: "Tatiane Rocha", tel: "(47) 98334-1209", vis: 1, last: 9, cyc: null, svc: "Esmaltação em gel", pro: "Camila", spent: 90, orig: "Instagram", bday: "28/10" }
  ];
  const cycOf = c => c.cyc || PADRAO;
  F3.faltasOf = n => CL.find(c => c.n === n)?.falta || 0;
  const Falta = c => c.falta ? `<span class="tag warn">${ic("userx", 12, 2.2)}${c.falta} falta${c.falta > 1 ? "s" : ""} em 6 meses</span>` : "";
  const rc = () => F3.isRecep?.();
  const HOJE = "28/10", AMANHA = "29/10", SEMANA = ["28/10", "29/10", "30/10", "31/10", "01/11", "02/11", "03/11"];
  // situação de retorno (BR-CRM-001/002) e trava anti-spam (BR-CRM-004)
  const stOf = c => c.next ? "agendada" : c.last >= cycOf(c) ? "sumida" : c.last >= cycOf(c) * .8 ? "breve" : "emdia";
  const blockOf = c => c.opt ? "Não quer receber mensagens" : !c.tel ? "Sem WhatsApp cadastrado" : c.next ? `Já tem horário marcado (${c.next})` : c.promo != null && c.promo < 15 ? `Recebeu mensagem há ${c.promo} dias (trava de 15)` : null;
  const isNew = c => c.vis === 1 && c.last <= 30;
  const ST = {
    agendada: c => `<span class="tag conf">${ic("cal", 12, 2.2)}${c.next.split(" · ")[0]}</span>`,
    sumida: c => `<span class="tag warn">${ic("clock", 12, 2.2)}Para chamar</span>`,
    breve: c => `<span class="tag wait">Volta em ~${cycOf(c) - c.last} dias</span>`,
    emdia: () => `<span class="tag ok">${ic("check", 12, 2.2)}Em dia</span>`
  };
  const fmtLast = d => d === 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;

  // ---------- mensagens: modelos e envio ----------
  const VARS = [["{nome}", "nome"], ["{servico}", "serviço"], ["{profissional}", "profissional"], ["{data}", "data"], ["{hora}", "hora"], ["{link}", "link de agendar"]];
  const TPL = {
    conf: "Oi {nome}! Seu horário está confirmado: {servico} com {profissional}, {data} às {hora}. Para remarcar: {link}",
    lem: "Oi {nome}, passando para lembrar do seu horário {data} às {hora} com {profissional}. Até lá!",
    alt: "Oi {nome}, seu horário mudou para {data} às {hora} com {profissional}. Qualquer dúvida é só responder aqui.",
    pos: "Obrigada pela visita, {nome}! Foi um prazer cuidar de você. Quando quiser voltar, é só tocar e marcar de novo: {link}",
    bday: "Feliz aniversário, {nome}! Neste mês você ganha 10% em qualquer serviço. É só agendar: {link}",
    reat: "Oi {nome}, sentimos sua falta! Já faz um tempinho desde sua última {servico} com {profissional}. Que tal marcar? {link}",
    livre: "Oi {nome}, tudo bem? "
  };
  const fill = (t, c = CL[0]) => t.replace(/\{nome\}/g, c.n.split(" ")[0]).replace(/\{servico\}/g, c.svc.toLowerCase()).replace(/\{profissional\}/g, c.pro)
    .replace(/\{data\}/g, "amanhã").replace(/\{hora\}/g, "14:00").replace(/\{link\}/g, "fechou.app/espacodelas");
  const mode = () => getSim("desk:msg") || "manual"; // manual = sem integração (wa.me) · hook = WhatsApp conectado · fail = integração falhando
  const AUTO = [
    ["conf", "Confirmação ao marcar", "Na hora em que o horário é marcado", "check", 182],
    ["lem", "Lembrete antes do horário", "", "bell", 164],
    ["alt", "Remarcação ou cancelamento", "Na hora da mudança", "refresh", 21],
    ["pos", "Agradecimento depois do atendimento", "Quando a comanda é fechada", "spark", 151],
    ["bday", "Aniversário", "No dia, às 9:00 · só quem informou a data", "user", 9],
    ["reat", "Chamar de volta automaticamente", "Quando passa do ritmo de visitas da cliente", "send", 0]
  ];
  const LEM = [["2h", "2 horas antes"], ["24h", "1 dia antes"], ["48h", "2 dias antes"]];
  const AUD = {
    todas: ["Todas as clientes ativas", 186, [31, 12, 4, 3]],
    servico: ["Quem já fez um serviço", 64, [11, 5, 1, 1]],
    sumidas: ["Sumidas (passaram do ritmo)", 23, [0, 3, 1, 1]],
    bday: ["Aniversariantes do mês", 14, [3, 1, 0, 0]],
    noventa: ["Sem visita há mais de 90 dias", 17, [0, 2, 1, 2]]
  };
  const BLK = ["já têm horário marcado", "receberam mensagem há menos de 15 dias", "não querem mensagens", "sem WhatsApp"];

  const init = () => ({ f: "todas", tab: "fila", panel: null, sent: {}, auto: { conf: true, lem: true, alt: true, pos: true, bday: true, reat: false }, lem: "24h", tpl: { ...TPL },
    draft: "", aud: "todas", svcAud: "Coloração", when: "agora", camps: [["Semana do cabelo · hidratação 20% off", "Todas as clientes ativas", 128, "12 out", 9], ["Volta das sumidas · setembro", "Sumidas", 21, "15 set", 6]], hist: "todas", run: null });
  S.cr = init();
  RESETS.push(() => { S.cr = init(); });
  SIMS["desk:msg"] = [
    ["manual", "WhatsApp sem integração", 620, "Sem integração, nada sai sozinho: as automáticas viram uma <b>fila de 1 clique</b> e cada envio abre a conversa no WhatsApp com a mensagem pronta (link wa.me)."],
    ["hook", "WhatsApp conectado", 620, "Com a integração ligada, confirmações, lembretes e agradecimentos saem sozinhos. A fila fica só com o que pede decisão: chamar de volta e aniversário."],
    ["fail", "Integração falhando", 620, "A integração caiu: os envios que falharam aparecem no topo com <b>Reenviar pelo WhatsApp</b>, sem perder nenhuma mensagem."]
  ];
  SIMS["desk:clientes"] = [["ok", "Salão com clientes", 620, "Clientes com situação de retorno, faltas e mensagens."], ["empty", "Salão novo, sem clientes", 620, "Lista vazia que explica de onde as clientes vêm e oferece o link do salão."], ["error", "Não carregou", 620, "Erro de leitura nunca vira lista vazia: avisa e oferece tentar de novo."]];
  INFO["desk:clientes"] = "Tabela larga com busca e filtros por situação de retorno. Clique numa cliente para a ficha no painel: perfil, cuidados (com aceite), ritmo de visitas, histórico e mensagens, com Mandar mensagem e Marcar horário.";

  // fila "Para enviar": chamar de volta + aniversário de hoje + (sem integração) lembretes de amanhã + (falha) reenvios
  const queue = () => {
    const m = mode(), g = [];
    if (m === "fail") g.push(["fail", "Falharam ao enviar", "A integração não respondeu. Reenvie pelo WhatsApp.", [["Sofia Andrade", "Confirmação · amanhã 09:00"], ["Luana Ribeiro", "Lembrete · amanhã 15:00"]].map(([n, s]) => ({ c: CL.find(x => x.n === n), s, k: "conf" }))]);
    g.push(["reat", "Chamar de volta", "Passaram do ritmo de visitas e não têm horário marcado", CL.filter(c => stOf(c) === "sumida" && !blockOf(c)).map(c => ({ c, s: `${c.last - cycOf(c) === 1 ? "1 dia" : `${c.last - cycOf(c)} dias`} além do ritmo · última: ${c.svc} com ${c.pro}`, k: "reat" }))]);
    if (S.cr.auto.bday) g.push(["bday", "Aniversário hoje", "Mensagem com o presente do mês", CL.filter(c => c.bday === HOJE && !blockOf(c)).map(c => ({ c, s: "faz aniversário hoje", k: "bday" }))]);
    if (m !== "hook" && S.cr.auto.lem) g.push(["lem", "Lembretes de amanhã", "Sem integração, os lembretes automáticos esperam seu clique", [["Sofia Andrade", "Corte · 09:00 com Bruna"], ["Luana Ribeiro", "Pedicure · 15:00 com Camila"], ["Juliana Prado", "Hidratação · 16:30 com Bruna"]].map(([n, s]) => ({ c: CL.find(x => x.n === n), s, k: "lem" }))]);
    return g.filter(([, , , l]) => l.length);
  };
  const pend = () => queue().reduce((t, [k, , , l]) => t + l.filter(x => !S.cr.sent[k + x.c.n]).length, 0);
  F3.msgCount = pend;
  F3.crQueue = queue; F3.crFill = fill; F3.crCL = CL;

  // ---------- ações ----------
  const keep = () => { const t = document.getElementById("crtxt"); if (t) S.cr.draft = t.value; };
  ACTS["cr-f"] = (t, { v }) => { S.cr.f = v; render(); };
  ACTS["cr-tab"] = (t, { v }) => { S.cr.tab = v; S.cr.panel = null; render(); };
  ACTS["cr-x"] = () => { S.cr.panel = null; S.cr.run = null; render(); };
  ACTS["cr-ficha"] = (t, { v }) => { S.cr.panel = { k: "ficha", c: +v }; render(); };
  ACTS["cr-compose"] = (t, { v, tpl }) => { const c = CL[+v]; S.cr.draft = fill(S.cr.tpl[tpl || (stOf(c) === "sumida" ? "reat" : "livre")], c); S.cr.panel = { k: "msg", c: +v, back: S.cr.panel?.k === "ficha" }; render(); };
  ACTS["cr-tpl"] = (t, { v }) => { const c = CL[S.cr.panel.c]; S.cr.draft = fill(S.cr.tpl[v], c); render(); };
  ACTS["cr-send"] = () => { keep(); const c = CL[S.cr.panel.c], m = mode();
    S.cr.panel = S.cr.panel.back ? { k: "ficha", c: S.cr.panel.c, sentNow: true } : null; render();
    toast(m === "hook" ? `Mensagem enviada para ${c.n.split(" ")[0]}` : `Abriria o WhatsApp de ${c.n.split(" ")[0]} com a mensagem pronta`); };
  ACTS["cr-one"] = (t, { k, n }) => { const m = mode(); S.cr.sent[k + n] = true; render(); toast(m === "hook" ? `Enviada para ${n.split(" ")[0]}` : `WhatsApp de ${n.split(" ")[0]} aberto · registrada como “Aberta no WhatsApp”`); };
  ACTS["cr-undo"] = (t, { k, n }) => { delete S.cr.sent[k + n]; render(); };
  // envio em lote: com integração sai tudo; sem integração abre uma conversa por vez, em sequência guiada
  ACTS["cr-all"] = (t, { k }) => { const g = queue().find(x => x[0] === k), l = g[3].filter(x => !S.cr.sent[k + x.c.n]);
    if (mode() === "hook") { l.forEach(x => { S.cr.sent[k + x.c.n] = true; }); render(); toast(`${l.length} mensagens enviadas`); return; }
    S.cr.run = { k, l: l.map(x => x.c.n), i: 0 }; S.cr.panel = { k: "run" }; render(); };
  ACTS["cr-run"] = (t, { v }) => { const r = S.cr.run, n = r.l[r.i]; if (v === "send") S.cr.sent[r.k + n] = true; r.i++;
    if (r.i >= r.l.length) { const done = r.l.filter(x => S.cr.sent[r.k + x]).length; S.cr.run = null; S.cr.panel = null; render(); toast(`Fila concluída · ${done} de ${r.l.length} enviadas`); return; }
    render(); };
  ACTS["cr-auto"] = (t, { v }) => { if (v === "reat" && mode() !== "hook" && !S.cr.auto.reat) { toast("Chamar de volta automático precisa do WhatsApp conectado"); return; } S.cr.auto[v] = !S.cr.auto[v]; render(); };
  ACTS["cr-lem"] = (t, { v }) => { S.cr.lem = v; render(); };
  ACTS["cr-edit"] = (t, { v }) => { S.cr.draft = S.cr.tpl[v]; S.cr.panel = { k: "auto", id: v }; render(); };
  ACTS["cr-save"] = () => { keep(); S.cr.tpl[S.cr.panel.id] = S.cr.draft; S.cr.panel = null; render(); toast("Mensagem salva"); };
  ACTS["cr-camp"] = () => { S.cr.draft = "Oi {nome}! Novembro chegou com 15% em hidratação até o dia 15. Garanta seu horário: {link}"; S.cr.aud = "todas"; S.cr.when = "agora"; S.cr.panel = { k: "camp" }; render(); };
  ACTS["cr-aud"] = (t, { v }) => { keep(); S.cr.aud = v; render(); };
  ACTS["cr-svcaud"] = (t, { v }) => { keep(); S.cr.svcAud = v; render(); };
  ACTS["cr-when"] = (t, { v }) => { keep(); S.cr.when = v; render(); };
  ACTS["cr-camp-ok"] = () => { keep(); const [l, n, b] = AUD[S.cr.aud], ok = n - b.reduce((a, x) => a + x, 0);
    S.cr.camps.unshift([S.cr.draft.slice(0, 42).replace(/\{\w+\}/g, "").trim() + "…", S.cr.aud === "servico" ? `Quem já fez ${S.cr.svcAud}` : l, ok, S.cr.when === "agora" ? "agora" : "sáb 31 out, 09:00", null]);
    S.cr.panel = null; render(); toast(mode() === "hook" ? `Campanha ${S.cr.when === "agora" ? "enviando" : "agendada"} para ${ok} clientes` : `Fila criada com ${ok} envios de 1 clique`); };
  ACTS["cr-hist"] = (t, { v }) => { S.cr.hist = v; render(); };
  // variáveis e prévia mexem só no DOM, para não perder o cursor do campo
  F3.crIns = v => { const t = document.getElementById("crtxt"); if (!t) return; const a = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, a) + v + t.value.slice(t.selectionEnd ?? a); t.focus(); t.selectionStart = t.selectionEnd = a + v.length; F3.crPrev(); };
  F3.crPrev = () => { const t = document.getElementById("crtxt"), p = document.getElementById("crprev"); if (t && p) p.textContent = fill(t.value, S.cr.panel?.c != null ? CL[S.cr.panel.c] : CL[0]); };
  F3.crFind = q => { const k = q.trim().toLowerCase(); document.querySelectorAll("[data-crrow]").forEach(r => { r.style.display = !k || r.dataset.crrow.includes(k) ? "" : "none"; }); };

  // ---------- peças ----------
  const Head = (eyebrow, title, right) => `<div class="dtop3"><div class="grow"><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div>${right}</div>`;
  const Chan = () => { const m = mode();
    return `<div class="chan3"><span class="${m === "hook" ? "on" : m === "fail" ? "bad" : ""}">${ic("wa", 15, 2)}WhatsApp · ${m === "hook" ? "conectado" : m === "fail" ? "falhando" : "sem integração"}</span><span class="on">${ic("send", 14, 2)}E-mail · ativo</span></div>`; };
  const Bubble = (txt, c) => `<div class="wa3"><div class="wa3h">${av(c.n, 28)}<b>${c.n}</b><span>${c.tel || "sem WhatsApp"}</span></div><div class="wa3b"><p id="crprev">${fill(txt, c)}</p><small>14:02 ✓✓</small></div></div>`;
  const Editor = (c, hint = "") => `<div class="vars3">${VARS.map(([v, l]) => `<button type="button" onclick="F3.crIns('${v}')">${l}</button>`).join("")}</div>
    <textarea id="crtxt" class="ta3" rows="4" oninput="F3.crPrev()">${S.cr.draft}</textarea>${hint ? `<div class="t-s" style="margin-top:6px">${hint}</div>` : ""}
    <div class="t-l" style="margin:14px 2px 8px">Como ela vai ver</div>${Bubble(S.cr.draft, c)}`;
  const PanelHead = (t, s, back) => `<div class="bar3" style="margin-bottom:10px">${back ? `<button class="cbtn" data-act="cr-ficha" data-v="${back}" aria-label="Voltar">${ic("chevR", 18, 2).replace("<svg", `<svg style="transform:rotate(180deg)"`)}</button>` : ""}<div class="grow" style="text-align:left"><b>${t}</b>${s ? `<span class="s">${s}</span>` : ""}</div><button class="cbtn" data-act="cr-x" aria-label="Fechar">${ic("x", 18)}</button></div>`;

  function Ficha(i) {
    const c = CL[i], st = stOf(c), b = blockOf(c), pct = Math.min(100, Math.round(c.last / cycOf(c) * 100));
    const visits = [[c.last, c.svc, c.pro, c.spent / c.vis]].concat(c.vis > 1 ? [[c.last + cycOf(c), c.svc, c.pro, c.spent / c.vis], [c.last + cycOf(c) * 2, "Hidratação", c.pro, 30]].slice(0, c.vis - 1) : []);
    const msgs = [S.cr.panel.sentNow ? ["agora", "Mensagem direta", "ok", "Enviada"] : null, c.promo ? [`há ${c.promo} dias`, "Campanha · Semana do cabelo", "ok", "Enviada"] : null, [`há ${c.last} dias`, "Agradecimento depois do atendimento", "ok", "Enviada"], [`há ${c.last + 1} dias`, "Lembrete", "ok", "Enviada"]].filter(Boolean);
    return `${PanelHead("Ficha da cliente", "")}
      <div style="display:flex;gap:14px;align-items:center">${av(c.n, 56)}<div><h3 style="margin:0;font-size:19px">${c.n}</h3><div class="t-s">${c.tel || "sem WhatsApp"} · ${c.vis} visita${c.vis > 1 ? "s" : ""}${rc() ? "" : ` · ${brl(c.spent).replace(",00", "")} no total`}</div>
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">${ST[st](c)}${Falta(c)}${isNew(c) ? `<span class="tag live2">Nova</span>` : ""}${c.opt ? `<span class="tag bad">Não quer mensagens</span>` : ""}</div></div></div>
      <div class="tile" style="margin-top:14px;padding:14px"><div class="t-h"><span class="t-l" style="margin:0">Ritmo de visitas</span><span class="t-s">${c.cyc ? `média de ${c.cyc} dias` : `padrão do salão (${PADRAO} dias)`}</span></div>
        <div class="rbar3"><i style="width:${pct}%;background:${st === "sumida" ? "var(--amber)" : "var(--purple)"}"></i></div>
        <div class="t-s">Última visita ${fmtLast(c.last)}${st === "sumida" ? ` · ${c.last - cycOf(c)} dias além do ritmo` : st === "agendada" ? ` · próxima: ${c.next}` : ` · deve voltar em ~${Math.max(0, cycOf(c) - c.last)} dias`}</div></div>
      <div class="sh"><h2>Perfil</h2></div>
      <div class="tile grp">${[["user", "Aniversário", c.bday || "não informado"], ["send", "E-mail", c.vis > 3 ? c.n.split(" ")[0].toLowerCase() + "@email.com" : "não informado"], ["spark", "Como conheceu", c.orig]].map(([i, l, v]) => `<div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic(i, 16, 2)}</span><div class="grow"><b>${l}</b></div><span class="t-s">${v}</span></div>`).join("")}</div>
      ${c.care ? `<div class="sh"><h2>Cuidados</h2></div><div class="tile grp"><div class="gr"><span class="bi" style="background:var(--amber-50);color:var(--amber)">${ic("alert", 16, 2)}</span><div class="grow"><b>${c.care}</b><span class="s">Autorizado pela cliente em 30 set, na confirmação da reserva</span></div></div></div>` : ""}
      <div class="sh"><h2>Últimas visitas</h2></div>
      <div class="tile grp">${visits.map(([d, s, p, v]) => `<div class="gr"><div class="grow"><b>${s}</b><span class="s">com ${p} · ${fmtLast(d)}</span></div><span class="val" style="font-size:14px">${brl(v)}</span></div>`).join("")}</div>
      <div class="sh"><h2>Mensagens</h2></div>
      <div class="tile grp">${msgs.map(([w, t, k, l]) => `<div class="gr"><div class="grow"><b>${t}</b><span class="s">${w} · WhatsApp</span></div><span class="tag ${k}">${l}</span></div>`).join("")}</div>
      <div class="foot3 two3"><button class="pbtn soft" data-act="toast" data-msg="Abre Marcar horário com ${c.n.split(" ")[0]} já escolhida">${ic("calplus", 17, 2)}Marcar horário</button><button class="pbtn purple" data-act="cr-compose" data-v="${i}" ${c.opt || !c.tel ? "disabled" : ""}>${ic("wa", 17, 2)}${c.opt ? "Não quer mensagens" : !c.tel ? "Sem WhatsApp" : "Mandar mensagem"}</button></div>
      ${b && !c.opt && c.tel ? `<div class="t-s" style="margin-top:8px;text-align:center">${b}. Mensagem direta é permitida; campanhas e chamar de volta respeitam a trava.</div>` : ""}`;
  }
  function Compose() {
    const p = S.cr.panel, c = CL[p.c], m = mode(), recent = c.promo != null && c.promo < 15;
    return `${PanelHead("Mandar mensagem", c.n, p.back ? String(p.c) : "")}
      <div class="chips3" style="margin-bottom:12px">${[["reat", "Chamar de volta"], ["bday", "Aniversário"], ["livre", "Escrever do zero"]].map(([k, l]) => `<button class="tile" data-act="cr-tpl" data-v="${k}">${l}</button>`).join("")}</div>
      ${Editor(c, recent ? `Ela recebeu uma promoção há ${c.promo} dias. Mensagem direta não entra na trava, mas evite exagerar.` : "")}
      <div class="foot3"><button class="pbtn ${m === "hook" ? "purple" : "coral"}" data-act="cr-send">${ic(m === "hook" ? "send" : "wa", 17, 2)}${m === "hook" ? "Enviar agora" : "Abrir no WhatsApp"}</button></div>
      <div class="t-s" style="text-align:center;margin-top:8px">${m === "hook" ? "Sai pela integração e fica no histórico." : "Abre a conversa com o texto pronto; você só aperta enviar."}</div>`;
  }
  function Run() {
    const r = S.cr.run, c = CL.find(x => x.n === r.l[r.i]), k = r.k;
    return `${PanelHead("Enviar em sequência", `${r.i + 1} de ${r.l.length}`)}
      <div class="rbar3" style="margin:2px 0 16px"><i style="width:${r.i / r.l.length * 100}%;background:var(--coral)"></i></div>
      ${Bubble(S.cr.tpl[k], c)}
      <div class="t-s" style="margin-top:10px">Sem integração, o WhatsApp abre uma conversa por vez com a mensagem pronta. Você aperta enviar lá e volta para a próxima.</div>
      <div class="foot3 two3"><button class="pbtn soft" data-act="cr-run" data-v="skip">Pular</button><button class="pbtn coral" data-act="cr-run" data-v="send">${ic("wa", 17, 2)}Abrir e ir para a próxima</button></div>`;
  }
  function AutoEdit() {
    const id = S.cr.panel.id, a = AUTO.find(x => x[0] === id);
    return `${PanelHead("Editar mensagem", a[1])}${Editor(CL[9], "As palavras em chaves são trocadas pelos dados de cada cliente.")}
      <div class="foot3"><button class="pbtn purple" data-act="cr-save">Salvar mensagem</button></div>`;
  }
  function Camp() {
    const m = mode(), [l, n, b] = AUD[S.cr.aud], blocked = b.reduce((a, x) => a + x, 0), ok = n - blocked;
    return `${PanelHead("Nova campanha", "promoção para um grupo de clientes")}
      <div class="t-l" style="margin:4px 2px 8px">Para quem</div>
      <div class="chips3">${Object.entries(AUD).map(([k, [lb]]) => `<button class="tile" data-act="cr-aud" data-v="${k}" aria-pressed="${S.cr.aud === k}">${lb}</button>`).join("")}</div>
      ${S.cr.aud === "servico" ? `<div class="chips3" style="margin-top:8px">${["Coloração", "Corte", "Esmaltação em gel", "Progressiva"].map(v => `<button class="tile" data-act="cr-svcaud" data-v="${v}" aria-pressed="${S.cr.svcAud === v}">${v}</button>`).join("")}</div>` : ""}
      <div class="tile aud3"><div class="aud3n"><b>${ok}</b><span>recebem</span></div><div class="grow"><div class="t-s">${n} no grupo · ${blocked} ficam de fora pela trava:</div>
        <ul>${b.map((x, j) => x ? `<li>${x} ${BLK[j]}</li>` : "").join("")}</ul></div></div>
      <div class="t-l" style="margin:16px 2px 8px">Mensagem</div>
      ${Editor(CL[0])}
      <div class="t-l" style="margin:16px 2px 8px">Canal</div>
      <div class="chips3"><button class="tile" aria-pressed="true">${ic("wa", 14, 2)}WhatsApp</button><button class="tile" aria-pressed="true">${ic("send", 14, 2)}E-mail · só quem tem e-mail</button></div>
      <div class="t-l" style="margin:16px 2px 8px">Quando</div>
      <div class="chips3">${[["agora", "Agora"], ["agendar", "Sáb, 31 out · 09:00"]].map(([k, lb]) => `<button class="tile" data-act="cr-when" data-v="${k}" aria-pressed="${S.cr.when === k}">${lb}</button>`).join("")}</div>
      ${m !== "hook" && ok > 20 ? `<div class="ban" style="margin-top:14px"><span class="bi">${ic("alert", 18, 2)}</span><div class="grow"><b>${ok} envios de 1 clique</b><span class="s">Sem integração, cada mensagem abre no WhatsApp. Para campanhas grandes, conecte o WhatsApp.</span></div></div>` : ""}
      <div class="foot3"><button class="pbtn purple" data-act="cr-camp-ok">${m === "hook" ? (S.cr.when === "agora" ? `Enviar para ${ok}` : `Agendar para ${ok}`) : `Criar fila com ${ok} envios`}</button></div>`;
  }
  const Panel = () => { const p = S.cr.panel; if (!p) return "";
    const body = p.k === "ficha" ? Ficha(p.c) : p.k === "msg" ? Compose() : p.k === "run" ? Run() : p.k === "auto" ? AutoEdit() : Camp();
    return `<div class="scrimd" data-act="cr-x"></div><aside class="tile paneld ${p.k === "camp" ? "wide" : ""}" role="dialog" aria-modal="true">${body}</aside>`; };

  // ---------- Clientes ----------
  const FILTERS = [["todas", "Todas", c => true], ["chamar", "Para chamar", c => stOf(c) === "sumida"], ["breve", "Voltam em breve", c => stOf(c) === "breve"], ["bday", "Aniversário", c => SEMANA.includes(c.bday)], ["novas", "Novas", isNew]];
  function Clientes() {
    const list = CL.map((c, i) => [c, i]).filter(([c]) => FILTERS.find(f => f[0] === S.cr.f)[2](c));
    const chamar = CL.filter(c => stOf(c) === "sumida" && !blockOf(c)).length, bdays = CL.filter(c => SEMANA.includes(c.bday)).length;
    return `<div class="desk3">${F3.deskSide("clientes")}
      <div class="dmain3">
        ${Head("186 clientes ativas · 16 no exemplo", "Clientes", `<label class="tile dsearch">${ic("search", 17)}<input placeholder="Buscar por nome ou WhatsApp" oninput="F3.crFind(this.value)" aria-label="Buscar cliente"></label><button class="pbtn purple" style="height:42px" data-act="toast" data-msg="Nova cliente: nome e WhatsApp; o resto ela completa depois">${ic("plus", 18, 2.2)}Nova cliente</button>`)}
        <div class="kpis3 k3">
          <button class="tile gl" data-act="tab" data-v="msg"><div class="t-h"><span class="icirc">${ic("send", 18)}</span><span class="ne">${ic("ne", 18)}</span></div><div class="t-v">${chamar}</div><div class="t-l">Para chamar de volta hoje</div></button>
          <div class="tile"><div class="t-h"><span class="icirc">${ic("refresh", 18)}</span></div><div class="t-v">31</div><div class="t-l">Voltaram este mês · 9 depois de mensagem</div></div>
          <div class="tile"><div class="t-h"><span class="icirc">${ic("user", 18)}</span></div><div class="t-v">${bdays}</div><div class="t-l">Aniversariantes nesta semana</div></div>
        </div>
        ${getSim("desk:clientes") === "empty" ? `<div class="tile" style="flex:none">${F3.St("empty", { i: "users", t: "Nenhuma cliente ainda", s: "As clientes aparecem aqui depois da primeira reserva pelo link ou de um horário marcado por você.", a: ["Copiar link do salão", "toast"] })}</div>` : getSim("desk:clientes") === "error" ? `<div class="tile" style="flex:none">${F3.St("error", { t: "A lista de clientes não carregou" })}</div>` : `${Segc(FILTERS.map(([k, l, f]) => [k, l, CL.filter(f).length]), S.cr.f, "cr-f")}
        <div class="tile dtab3"><table><thead><tr><th>Cliente</th><th>Última visita</th><th>Ritmo</th><th>Situação</th><th class="r">Visitas</th>${rc() ? "" : `<th class="r">Total gasto</th>`}<th></th></tr></thead><tbody>
          ${list.map(([c, i]) => `<tr data-act="cr-ficha" data-v="${i}" data-crrow="${c.n.toLowerCase()} ${c.tel.replace(/\D/g, "")}" tabindex="0">
            <td><div class="who3">${av(c.n, 34)}<div><b>${c.n}</b><span>${c.tel || "sem WhatsApp"}</span></div></div></td>
            <td><b>${fmtLast(c.last)}</b><span>${c.svc} · ${c.pro}</span></td>
            <td>${c.cyc ? `a cada ~${c.cyc} dias` : `<span class="t-s">padrão · ${PADRAO} dias</span>`}</td>
            <td><div class="tg3">${ST[stOf(c)](c)}${c.falta ? `<span class="tag warn">${c.falta} falta${c.falta > 1 ? "s" : ""}</span>` : ""}${isNew(c) ? `<span class="tag live2">Nova</span>` : ""}${c.bday === HOJE ? `<span class="tag conf">Aniversário hoje</span>` : c.bday === AMANHA ? `<span class="tag wait">Aniversário amanhã</span>` : ""}</div></td>
            <td class="r">${c.vis}</td>${rc() ? "" : `<td class="r">${brl(c.spent).replace(",00", "")}</td>`}
            <td class="r">${c.opt ? `<span class="t-s" title="Não quer mensagens">${ic("ban", 16, 2)}</span>` : c.tel ? `<button class="cbtn sm3" data-act="cr-compose" data-v="${i}" aria-label="Mandar mensagem para ${c.n}">${ic("wa", 16, 2)}</button>` : ""}</td></tr>`).join("")}
        </tbody></table></div>`}
      </div>
      ${Panel()}
    </div>`;
  }
  SCREENS["desk:clientes"] = Clientes;

  // ---------- Mensagens ----------
  function Fila() {
    const m = mode(), g = queue();
    const autoNote = m === "hook" ? `<div class="ban ok"><span class="bi">${ic("check", 18, 2.2)}</span><div class="grow"><b>Saíram sozinhas hoje: 14 confirmações, 9 lembretes e 6 agradecimentos</b><span class="s">Veja tudo no Histórico.</span></div></div>` : "";
    return `${autoNote}${g.map(([k, t, sub, l]) => { const left = l.filter(x => !S.cr.sent[k + x.c.n]).length;
      return `<div class="qg3"><div class="qh3"><div><h3>${t} <em>${left}</em></h3><span>${sub}</span></div>${left ? `<button class="pbtn sm ${m === "hook" ? "purple" : "coral"}" data-act="cr-all" data-k="${k}">${m === "hook" ? `Enviar ${left}` : `Enviar em sequência (${left})`}</button>` : `<span class="tag ok">${ic("check", 12, 2.2)}Tudo enviado</span>`}</div>
        <div class="tile grp">${l.map(x => { const i = CL.indexOf(x.c), done = S.cr.sent[k + x.c.n];
          return `<div class="gr ${done ? "off" : ""}">${av(x.c.n, 38)}<div class="grow"><b>${x.c.n}</b><span class="s">${x.s}</span></div>
            <span class="qp3">${fill(S.cr.tpl[k], x.c)}</span>
            ${done ? `<span class="tag ok">${ic("check", 12, 2.2)}${m === "hook" ? "Enviada" : "Aberta no WhatsApp"}</span><button class="linkbtn3" data-act="cr-undo" data-k="${k}" data-n="${x.c.n}">desfazer</button>`
              : `<button class="cbtn sm3" data-act="cr-compose" data-v="${i}" data-tpl="${k === "fail" ? "conf" : k}" aria-label="Revisar mensagem">${ic("eye", 16, 2)}</button><button class="pbtn sm ${m === "hook" ? "purple" : "soft"}" data-act="cr-one" data-k="${k}" data-n="${x.c.n}">${m === "hook" ? "Enviar" : `${ic("wa", 15, 2)}Abrir`}</button>`}</div>`; }).join("")}</div></div>`; }).join("")}
      <div class="qg3"><div class="qh3"><div><h3>Ficaram de fora hoje <em>${CL.filter(c => stOf(c) === "sumida" || (c.next && c.last >= cycOf(c))).filter(blockOf).length}</em></h3><span>Passaram do ritmo, mas a trava anti-spam não deixa chamar</span></div></div>
        <div class="tile grp">${CL.filter(c => (stOf(c) === "sumida" || (c.next && c.last >= cycOf(c))) && blockOf(c)).map(c => `<div class="gr">${av(c.n, 34)}<div class="grow"><b>${c.n}</b><span class="s">${blockOf(c)}</span></div><span class="tag wait">${ic("shield", 12, 2.2)}Protegida</span></div>`).join("")}</div></div>`;
  }
  function Autos() {
    const m = mode();
    return `${m !== "hook" ? `<div class="ban"><span class="bi">${ic("wifioff", 18, 2)}</span><div class="grow"><b>Sem integração, nada sai sozinho</b><span class="s">As automáticas ligadas entram em “Para enviar” e você manda com 1 clique. Conectar o WhatsApp faz elas saírem sozinhas.</span></div><button class="pbtn sm soft" data-act="toast" data-msg="Configurar integração: n8n, Evolution API, Z-API ou WhatsApp Cloud API">Conectar</button></div>` : ""}
      <div class="autos3">${AUTO.map(([k, t, when, i, n]) => { const on = S.cr.auto[k], lock = k === "reat" && m !== "hook";
        return `<div class="tile auto3 ${on ? "" : "off"}"><div class="t-h"><span class="icirc">${ic(i, 17, 2)}</span><button class="toggle3 ${on ? "on" : ""}" data-act="cr-auto" data-v="${k}" role="switch" aria-checked="${on}" aria-label="${t}" ${lock && !on ? "aria-disabled=\"true\"" : ""}></button></div>
          <b>${t}</b><span class="t-s">${k === "lem" ? `<span class="segs3">${LEM.map(([v, l]) => `<button data-act="cr-lem" data-v="${v}" aria-pressed="${S.cr.lem === v}">${l}</button>`).join("")}</span>` : when}</span>
          <p class="qp3 wrap3">${fill(S.cr.tpl[k])}</p>
          <div class="auto3f"><span>${lock ? "precisa do WhatsApp conectado" : on ? `${n} em 30 dias${["conf", "lem", "alt", "pos"].includes(k) ? " · WhatsApp e e-mail" : ""}` : "desligada"}${k === "bday" || k === "reat" ? " · respeita a trava" : ""}</span><button class="linkbtn3" data-act="cr-edit" data-v="${k}">Editar mensagem</button></div></div>`; }).join("")}</div>`;
  }
  function Camps() {
    return `<div class="qh3" style="margin-top:4px"><div><h3>Campanhas</h3><span>Promoções para um grupo. A trava de 15 dias e quem já tem horário marcado ficam de fora sozinhos.</span></div><button class="pbtn sm purple" data-act="cr-camp">${ic("plus", 15, 2.2)}Nova campanha</button></div>
      <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Campanha</th><th>Para quem</th><th class="r">Receberam</th><th>Quando</th><th class="r" title="Aproximado: inclui quem marcaria de qualquer jeito">Marcaram em 7 dias*</th></tr></thead><tbody>
        ${S.cr.camps.map(([t, a, n, w, b]) => `<tr><td><b>${t}</b></td><td>${a}</td><td class="r">${n}</td><td>${w}</td><td class="r">${b == null ? `<span class="t-s">aguardando</span>` : `<b>${b}</b> <span class="t-s">· ${Math.round(b / n * 100)}%</span>`}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="t-s" style="margin-top:8px">* Clientes da campanha que marcaram horário em até 7 dias depois de receber. É aproximado: inclui quem viria de qualquer jeito.</div>`;
  }
  const HIST = [["10:31", "Carla Mendes", "Lembrete", "ok"], ["10:12", "Débora Souza", "Lembrete", "ok"], ["09:58", "Sofia Andrade", "Confirmação", "fail"], ["09:40", "Patrícia Lima", "Chamar de volta", "blk", "recebeu mensagem há 6 dias"], ["09:40", "Aline Martins", "Chamar de volta", "blk", "não quer mensagens"], ["09:00", "Tatiane Rocha", "Aniversário", "pend"], ["ontem 18:22", "Marina Alves", "Agradecimento", "ok"], ["ontem 17:05", "Kátia Moura", "Confirmação", "ok"], ["ontem 15:40", "Luana Ribeiro", "Mensagem direta", "ok"]];
  const HS = { ok: ["ok", "Enviada"], open: ["conf", "Aberta no WhatsApp"], fail: ["bad", "Falhou"], blk: ["wait", "Bloqueada"], pend: ["conf", "Na fila"] };
  function Hist() {
    const m = mode(), rows = HIST.filter(h => S.cr.hist === "todas" || h[3] === S.cr.hist);
    return `${Segc([["todas", "Todas"], ["ok", "Enviadas ou abertas"], ["fail", "Falharam"], ["blk", "Bloqueadas"], ["pend", "Na fila"]], S.cr.hist, "cr-hist")}
      <div class="tile dtab3" style="flex:none;margin-top:12px"><table><thead><tr><th>Quando</th><th>Cliente</th><th>Tipo</th><th>Canal</th><th>Situação</th><th></th></tr></thead><tbody>
        ${rows.map(([w, n, t, s, why]) => `<tr><td>${w}</td><td><div class="who3">${av(n, 28)}<b>${n}</b></div></td><td>${t}</td><td>${t === "Confirmação" && n === "Kátia Moura" ? "E-mail" : m === "hook" ? "WhatsApp · integração" : "WhatsApp · 1 clique"}</td><td><span class="tag ${HS[s === "ok" && m !== "hook" && !(t === "Confirmação" && n === "Kátia Moura") ? "open" : s][0]}">${HS[s === "ok" && m !== "hook" && !(t === "Confirmação" && n === "Kátia Moura") ? "open" : s][1]}</span>${why ? `<span class="t-s" style="margin-left:6px">${why}</span>` : ""}</td>
          <td class="r">${s === "fail" ? `<button class="pbtn sm soft" data-act="toast" data-msg="Abriria o WhatsApp de ${n.split(" ")[0]} com a mesma mensagem">${ic("wa", 15, 2)}Reenviar</button>` : ""}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="t-s" style="margin-top:10px">Cada envio fica registrado uma vez só, com tipo, canal e situação. Bloqueadas mostram o motivo da trava.</div>`;
  }
  function Msg() {
    const n = pend(), tab = S.cr.tab;
    return `<div class="desk3">${F3.deskSide("msg")}
      <div class="dmain3">
        ${Head("Comunicação com as clientes", "Mensagens", Chan())}
        ${Segc(rc() ? [["fila", "Para enviar", n], ["hist", "Histórico"]] : [["fila", "Para enviar", n], ["auto", "Automáticas"], ["camp", "Campanhas"], ["hist", "Histórico"]], rc() && ["auto", "camp"].includes(tab) ? "fila" : tab, "cr-tab")}
        <div class="dscroll3">${tab === "fila" || (rc() && ["auto", "camp"].includes(tab)) ? Fila() : tab === "auto" ? Autos() : tab === "camp" ? Camps() : Hist()}</div>
      </div>
      ${Panel()}
    </div>`;
  }
  SCREENS["desk:msg"] = Msg;
  INFO["desk:msg"] = "O maior ganho do computador. <b>Para enviar</b> junta o que pede decisão (chamar de volta, aniversário) e, sem integração, as automáticas. <b>Automáticas</b> liga e edita cada mensagem. <b>Campanhas</b> mostra quantas recebem depois da trava anti-spam. E-mail aparece como “em breve” (depende do Resend).";
})();
