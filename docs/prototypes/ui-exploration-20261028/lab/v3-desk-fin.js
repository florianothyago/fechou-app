// Fechou · lab v3 — bloco C no computador: Financeiro com Dia (caixa e fechamento), Repasses e Mês.
// Regras: BR-FIN-009 (visão dia/mês), BR-FIN-002 (uma forma por comanda), BR-FIN-004 (gorjeta da executora),
// BR-FIN-005..008 (saldo, repasse pela gestora, concorrência, estorno compensatório). Conferência de caixa segue a
// recomendação da decisão D-02 (ainda em aberto): por forma, esperado/informado/diferença, registro imutável. Dados fictícios.
(() => {
  const { S, ic, av, amt, brl, toast, render, Segc, SCREENS, ACTS, INFO, SIMS, RESETS } = window.F3;

  // ---------- dados de exemplo (qua 28 out 2026) ----------
  // comandas fechadas hoje: [hora, cliente, serviço, profissional, forma, valor, gorjeta]
  const COM = [
    ["09:45", "Ana Ribeiro", "Corte", "Bruna", "Pix", 80, 10], ["10:02", "Laís Moraes", "Manicure", "Camila", "Dinheiro", 45, 0],
    ["11:00", "Helena Vaz", "Pé e mão", "Camila", "Débito", 70, 0], ["12:05", "Carla Mendes", "Coloração + Hidratação", "Bruna", "Crédito", 200, 30],
    ["13:35", "Kátia Moura", "Progressiva", "Dani", "Pix", 250, 0], ["14:20", "Débora Souza", "Escova", "Bruna", "Dinheiro", 60, 0],
    ["14:50", "Íris Campos", "Manicure", "Camila", "Pix", 45, 0], ["15:50", "Lia Barros", "Corte", "Dani", "Crédito", 80, 0],
    ["16:20", "Elisa Torres", "Corte + Finalização", "Bruna", "Débito", 100, 10], ["17:05", "Júlia Neves", "Pé e mão", "Camila", "Dinheiro", 70, 0]
  ];
  const FORMS = [["Dinheiro", "cash", "conte a gaveta"], ["Pix", "pix", "confira no extrato do banco"], ["Débito", "card", "confira no relatório da maquininha"], ["Crédito", "card", "confira no relatório da maquininha"]];
  const TROCO = 100;
  // despesas do mês: [dia, descrição, categoria, tipo, saiu de, valor, lançada pela recorrente]
  const MONTH = () => [["05", "Aluguel", "Aluguel", "Fixa", "Pix", 2800, true], ["06", "Produtos · Loja da Beleza", "Produtos", "Variável", "Cartão", 980, false], ["10", "Contador", "Contador", "Fixa", "Pix", 400, true],
    ["12", "Luz (Celesc)", "Luz e água", "Fixa", "Pix", 470, false], ["14", "Água (Samae)", "Luz e água", "Fixa", "Pix", 150, false], ["15", "Internet e Fechou", "Internet e sistema", "Fixa", "Cartão", 380, true],
    ["20", "Produtos · coloração", "Produtos", "Variável", "Pix", 492, false], ["22", "Limpeza e café", "Limpeza e café", "Variável", "Dinheiro", 428, false], ["28", "Café e água", "Limpeza e café", "Variável", "Dinheiro", 32, false], ["28", "Reposição de algodão", "Produtos", "Variável", "Pix", 48, false]];
  // recorrentes: [descrição, categoria, valor (null = varia, só lembra), dia do mês, saiu de]
  const REC = () => [["Aluguel", "Aluguel", 2800, 5, "Pix"], ["Contador", "Contador", 400, 10, "Pix"], ["Internet e Fechou", "Internet e sistema", 380, 15, "Cartão"], ["Luz (Celesc)", "Luz e água", null, 12, "Pix"], ["Água (Samae)", "Luz e água", null, 14, "Pix"]];
  const CATS = ["Aluguel", "Produtos", "Luz e água", "Internet e sistema", "Contador", "Limpeza e café", "Outros"];
  const init = () => ({ tab: "painel", panel: null, month: MONTH(), rec: REC(), dcat: "todas", desp: [["Café e água", 32, "Dinheiro", "Variável"], ["Reposição de algodão", 48, "Pix", "Variável"]], closed: null, paid: {}, est: {}, m: 0 });
  S.fn = init();
  RESETS.push(() => { S.fn = init(); });
  SIMS["desk:fin"] = [
    ["ok", "Caixa bate", 620, "Fim do dia: tudo que entrou por forma de pagamento confere. Fechar o caixa grava um registro que não muda mais."],
    ["dif", "Falta dinheiro na gaveta", 620, "O dinheiro contado é R$ 20 menor que o esperado. A diferença aparece na hora e o fechamento pede o motivo."],
    ["late", "Pagamento depois do fechamento", 620, "Um Pix entrou às 19:40, depois do caixa fechado. Ele aparece identificado e vai para o caixa de amanhã, sem reabrir o de hoje."],
    ["race", "Repasse em duas telas", 620, "Duas pessoas tentam registrar o mesmo repasse. A segunda vê que já foi pago e nada é duplicado (saldo nunca fica negativo)."]
  ];
  const sim = () => F3.getSim("desk:fin") || "ok";
  const byForm = f => COM.filter(c => c[4] === f).reduce((t, c) => t + c[5] + c[6], 0);
  const despCash = () => S.fn.desp.filter(d => d[2] === "Dinheiro").reduce((t, d) => t + d[1], 0);
  const expected = f => f === "Dinheiro" ? TROCO + byForm(f) - despCash() : byForm(f);
  const total = () => COM.reduce((t, c) => t + c[5] + c[6], 0);
  const tips = () => COM.reduce((t, c) => t + c[6], 0);
  const PROS = [
    { n: "Bruna", v: "Comissionada", saldo: 345, de: "3 atendimentos de hoje + gorjetas", last: "ontem · R$ 410", rule: "Diário · 17:00 · Pix", chave: "bruna@pix.com" },
    { n: "Camila", v: "Comissionada", saldo: 210, de: "desde sex, 23 out", last: "sex, 23 out · R$ 380", rule: "Semanal · sexta · Pix", chave: "(47) 98811-2200" },
    { n: "Lia", v: "Assistente", saldo: 45, de: "3 assistências", last: "sex, 23 out · R$ 60", rule: "Semanal · sexta · Pix", chave: "lia.barros@pix.com" },
    { n: "Dani", v: "Sublocada", saldo: 0, de: "recebe direto da cliente", last: "—", rule: "Paga aluguel ao salão", chave: "", rent: 800 }
  ];
  const EXT = { Bruna: [["hoje 16:20", "Elisa Torres · Corte + Finalização", 60, "credito"], ["hoje 16:20", "Gorjeta · Elisa Torres", 10, "gorjeta"], ["hoje 14:20", "Débora Souza · Escova", 36, "credito"], ["hoje 12:05", "Carla Mendes · Coloração + Hidratação", 115, "credito"], ["hoje 12:05", "Gorjeta · Carla Mendes", 30, "gorjeta"], ["hoje 09:45", "Ana Ribeiro · Corte", 48, "credito"], ["hoje 09:45", "Gorjeta · Ana Ribeiro", 10, "gorjeta"], ["ontem 17:00", "Repasse · Pix", -410, "repasse"]] };

  // ---------- ações ----------
  ACTS["fc-tab"] = (t, { v }) => { S.fn.tab = v; S.fn.panel = null; render(); };
  ACTS["fc-x"] = () => { S.fn.panel = null; render(); };
  ACTS["fc-close"] = () => { S.fn.panel = { k: "caixa", why: null }; render(); setTimeout(F3.fcDiff, 0); };
  ACTS["fc-why"] = (t, { v }) => { const vals = {}; document.querySelectorAll("[data-fcin]").forEach(i => vals[i.dataset.fcin] = i.value); S.fn.panel.why = v; S.fn.panel.vals = vals; render(); setTimeout(F3.fcDiff, 0); };
  const num = v => +String(v || "").replace(/\./g, "").replace(",", ".") || 0;
  const money = v => v.toFixed(2).replace(".", ",");
  // diferença por forma calculada ao digitar, sem redesenhar
  F3.fcDiff = () => { let dif = 0;
    document.querySelectorAll("[data-fcin]").forEach(i => { const f = i.dataset.fcin, d = num(i.value) - expected(f), o = document.getElementById("fcd-" + f); dif += i.value === "" ? 0 : d;
      if (o) { o.textContent = i.value === "" ? "—" : d === 0 ? "confere" : `${d > 0 ? "sobra" : "falta"} ${brl(Math.abs(d))}`; o.className = "fcd " + (i.value === "" ? "" : d === 0 ? "ok" : "bad"); } });
    const w = document.getElementById("fcwhy"); if (w) w.style.display = dif ? "" : "none";
    const b = document.getElementById("fcok"), empty = [...document.querySelectorAll("[data-fcin]")].some(i => i.value === "");
    if (b) { b.disabled = empty || (dif !== 0 && !S.fn.panel?.why); b.textContent = empty ? "Informe o que foi contado" : dif && !S.fn.panel?.why ? "Escolha o motivo da diferença" : "Fechar o caixa de hoje"; } };
  ACTS["fc-ok"] = () => { const vals = {}; let dif = 0; document.querySelectorAll("[data-fcin]").forEach(i => { vals[i.dataset.fcin] = num(i.value); dif += num(i.value) - expected(i.dataset.fcin); });
    S.fn.closed = { at: "19:12", by: "Rose", vals, dif, why: S.fn.panel.why }; S.fn.panel = null; render(); toast("Caixa de 28 out fechado. O registro não muda mais."); };
  ACTS["fc-desp"] = (t, d = {}) => { S.fn.panel = { k: "desp", forma: "Dinheiro", tipo: "Variável", cat: "Limpeza e café", rep: false, ...(d.rec ? { tipo: "Fixa", forma: "Pix", cat: "Aluguel", rep: true } : {}) }; render(); };
  ACTS["fc-dcat"] = (t, { v }) => { S.fn.dcat = v; render(); };
  ACTS["fc-desp-f"] = (t, { v, k }) => { S.fn.panel[k] = k === "rep" ? !S.fn.panel.rep : v; const d = document.getElementById("fcdd"), val = document.getElementById("fcdv"); S.fn.panel.d = d?.value; S.fn.panel.v = val?.value; render(); };
  ACTS["fc-desp-ok"] = () => { const d = document.getElementById("fcdd").value.trim(), v = num(document.getElementById("fcdv").value);
    if (!d || !v) return toast("Preencha descrição e valor"); const p = S.fn.panel, fo = p.forma;
    S.fn.desp.push([d, v, fo, p.tipo]); S.fn.month.push(["28", d, p.cat, p.tipo, fo === "Dinheiro" ? "Dinheiro" : fo, v, false]); if (p.rep) S.fn.rec.push([d, p.cat, v, 28, fo]);
    S.fn.panel = null; render(); toast(`Despesa de ${brl(v)} lançada${p.rep ? " · repete todo dia 28" : ""}${fo === "Dinheiro" ? " · sai do dinheiro esperado na gaveta" : ""}`); };
  ACTS["fc-pay"] = (t, { v }) => { S.fn.panel = { k: "pay", n: v }; render(); };
  ACTS["fc-pay-ok"] = () => { const p = PROS.find(x => x.n === S.fn.panel.n), val = num(document.getElementById("fcpv").value);
    if (sim() === "race" && !S.fn.raced) { S.fn.raced = true; S.fn.paid[p.n] = p.saldo; S.fn.panel = { k: "race", n: p.n }; render(); return; }
    if (val <= 0 || val > p.saldo - (S.fn.paid[p.n] || 0)) return toast(`O valor precisa estar entre R$ 0,01 e ${brl(p.saldo - (S.fn.paid[p.n] || 0))}`);
    S.fn.paid[p.n] = (S.fn.paid[p.n] || 0) + val; S.fn.panel = null; render(); toast(`Repasse de ${brl(val)} para ${p.n} registrado · Pix`); };
  ACTS["fc-ext"] = (t, { v }) => { S.fn.panel = { k: "ext", n: v }; render(); };
  ACTS["fc-est"] = (t, { v }) => { S.fn.est[v] = true; render(); toast("Estorno lançado como nova linha. A original continua no extrato."); };
  ACTS["fc-m"] = (t, { v }) => { S.fn.m = Math.min(0, S.fn.m + +v); render(); };

  // ---------- painéis ----------
  const head = (t, s) => `<div class="bar3" style="margin-bottom:12px"><div class="grow" style="text-align:left"><b>${t}</b>${s ? `<span class="s">${s}</span>` : ""}</div><button class="cbtn" data-act="fc-x" aria-label="Fechar">${ic("x", 18)}</button></div>`;
  function Caixa() {
    const p = S.fn.panel, dif = sim() === "dif", val = f => p.vals?.[f] ?? (f === "Dinheiro" ? (dif ? money(expected(f) - 20) : "") : money(expected(f)));
    return `${head("Fechar o caixa", "quarta, 28 de outubro")}
      <div class="ban"><span class="bi" style="background:var(--coral-50);color:var(--coral-d)">${ic("receipt", 17, 2)}</span><div class="grow"><b>1 comanda sem fechamento</b><span class="s">Gabi Fontes · Camila · 09:30. Feche antes ou ela fica marcada como pendente no registro do dia.</span></div><button class="pbtn sm soft" data-act="toast" data-msg="Abriria o fechamento da comanda da Gabi">Fechar agora</button></div>
      <div class="t-l" style="margin:16px 2px 8px">Conferência por forma de pagamento</div>
      <div class="tile fc3">${FORMS.map(([f, i, hint]) => `<div class="fcr"><span class="bi">${ic(i, 16, 2)}</span><div class="grow"><b>${f}</b><span class="s">${hint}${f === "Dinheiro" ? ` · troco inicial ${brl(TROCO)}` : ""}</span></div>
        <div class="fce"><small>esperado</small><b>${brl(expected(f))}</b></div>
        <label class="fci"><small>${f === "Dinheiro" ? "contado" : "informado"}</small><input data-fcin="${f}" inputmode="decimal" value="${val(f)}" placeholder="0,00" oninput="F3.fcDiff()"></label>
        <span class="fcd" id="fcd-${f}">—</span></div>`).join("")}</div>
      <div id="fcwhy" style="display:none"><div class="t-l" style="margin:16px 2px 8px">Motivo da diferença</div>
        <div class="chips3">${["Troco errado", "Despesa não lançada", "Pagamento em outra forma", "Não sei"].map(w => `<button class="tile" data-act="fc-why" data-v="${w}" aria-pressed="${p.why === w}">${w}</button>`).join("")}</div>
        <div class="t-s" style="margin-top:8px">A diferença fica registrada no fechamento com o motivo. Nada é corrigido escondido.</div></div>
      <div class="ban" style="margin-top:14px"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("lock", 17, 2)}</span><div class="grow"><b>Depois de fechado, o registro não muda</b><span class="s">Pagamento lançado depois entra identificado no caixa de amanhã. Correção vira ajuste, nunca edição.</span></div></div>
      <div class="foot3"><button class="pbtn purple" id="fcok" data-act="fc-ok" disabled>Informe o que foi contado</button></div>`;
  }
  function Desp() {
    const p = S.fn.panel;
    return `${head("Lançar despesa", "saída de dinheiro do salão")}
      <label class="field3" style="margin-top:0"><span>Descrição</span><input id="fcdd" placeholder="Ex.: produtos, café, conserto" value="${p.d || ""}"></label>
      <label class="field3"><span>Valor</span><input id="fcdv" inputmode="decimal" placeholder="0,00" value="${p.v || ""}"></label>
      <div class="t-l" style="margin:14px 2px 8px">Saiu de onde</div>
      <div class="chips3">${["Dinheiro", "Pix", "Cartão"].map(v => `<button class="tile" data-act="fc-desp-f" data-k="forma" data-v="${v}" aria-pressed="${p.forma === v}">${v === "Dinheiro" ? "Dinheiro da gaveta" : v}</button>`).join("")}</div>
      <div class="t-l" style="margin:14px 2px 8px">Categoria</div>
      <div class="chips3">${CATS.map(v => `<button class="tile" data-act="fc-desp-f" data-k="cat" data-v="${v}" aria-pressed="${p.cat === v}">${v}</button>`).join("")}</div>
      <div class="t-l" style="margin:14px 2px 8px">Tipo</div>
      <div class="chips3">${[["Fixa", "aluguel, luz, internet"], ["Variável", "produtos, café, limpeza"]].map(([v, s]) => `<button class="tile" data-act="fc-desp-f" data-k="tipo" data-v="${v}" aria-pressed="${p.tipo === v}">${v} · ${s}</button>`).join("")}</div>
      ${p.forma === "Dinheiro" ? `<div class="t-s" style="margin-top:10px">Sai do dinheiro esperado na gaveta no fechamento do caixa.</div>` : ""}
      <div class="tile cfgr3" style="margin-top:14px;padding:12px 14px"><div class="grow"><b>Repetir todo mês</b><span class="s">${p.rep ? "lançada sozinha todo dia 28; você pode mudar o valor quando variar" : "para aluguel, contador, internet e outras contas fixas"}</span></div><button class="toggle3" role="switch" aria-checked="${!!p.rep}" data-act="fc-desp-f" data-k="rep" data-v="1" aria-label="Repetir todo mês"></button></div>
      <div class="foot3"><button class="pbtn purple" data-act="fc-desp-ok">${p.rep ? "Lançar e repetir todo mês" : "Lançar despesa"}</button></div>`;
  }
  function Pay() {
    const p = PROS.find(x => x.n === S.fn.panel.n), left = p.saldo - (S.fn.paid[p.n] || 0);
    return `${head(`Pagar ${p.n}`, `${p.v} · ${p.rule}`)}
      <div class="tile aud3"><div class="aud3n"><b>${brl(left).replace(",00", "")}</b><span>a pagar</span></div><div class="grow"><div class="t-s">${p.de}</div><div class="t-s">Último repasse: ${p.last}</div></div></div>
      <label class="field3"><span>Valor do repasse</span><input id="fcpv" inputmode="decimal" value="${money(left)}"><small>Pode pagar parte. O saldo nunca fica negativo.</small></label>
      <div class="tile grp" style="margin-top:12px"><div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic("pix", 16, 2)}</span><div class="grow"><b>Pix</b><span class="s">chave ${p.chave}</span></div><button class="pbtn sm soft" data-act="toast" data-msg="Chave Pix copiada">Copiar chave</button></div></div>
      <div class="t-s" style="margin-top:10px">O Fechou registra o repasse; o Pix você faz no app do banco.</div>
      <div class="foot3 two3"><button class="pbtn soft" data-act="fc-ext" data-v="${p.n}">Ver extrato</button><button class="pbtn purple" data-act="fc-pay-ok">${ic("check", 17, 2.2)}Registrar repasse</button></div>`;
  }
  function Race() {
    const p = PROS.find(x => x.n === S.fn.panel.n);
    return `${head(`Pagar ${p.n}`, "")}
      <div class="done3" style="padding-top:24px"><div class="mark3" style="background:var(--amber)"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M12 8v5M12 17h.01"/></svg></div><h2>Esse repasse já foi registrado</h2><div class="psub">Outra pessoa registrou ${brl(p.saldo)} para ${p.n} há 1 minuto. Nada foi duplicado e o saldo está em ${brl(0)}.</div></div>
      <div class="foot3"><button class="pbtn soft" data-act="fc-ext" data-v="${p.n}">Ver extrato</button></div>`;
  }
  function Ext() {
    const n = S.fn.panel.n, rows = EXT[n] || [["sex, 23 out", "Repasse · Pix", -380, "repasse"], ["hoje", "Atendimentos de hoje", 210, "credito"]];
    return `${head(`Extrato · ${n}`, "cada linha é um registro; nada é apagado")}
      <div class="tile grp">${rows.flatMap(([w, d, v, k], i) => { const id = n + i, e = S.fn.est[id];
        const row = `<div class="gr ${e ? "off" : ""}"><div class="grow"><b style="font-weight:500">${d}</b><span class="s">${w} · ${{ credito: "comissão", gorjeta: "gorjeta (100% dela)", repasse: "repasse" }[k]}</span></div><span class="val" style="font-size:14px;color:${v < 0 ? "var(--ink-2)" : "var(--ink)"}">${v < 0 ? "−" : "+"} ${brl(Math.abs(v))}</span>${k === "credito" && !e ? `<button class="linkbtn3" style="margin:0 0 0 8px" data-act="fc-est" data-v="${id}">estornar</button>` : ""}</div>`;
        return e ? [row, `<div class="gr"><div class="grow"><b style="font-weight:500">Estorno · ${d.split(" · ")[0]}</b><span class="s">agora · ajuste lançado por Rose</span></div><span class="val" style="font-size:14px;color:var(--red)">− ${brl(v)}</span></div>`] : [row]; }).join("")}</div>
      <div class="t-s" style="margin-top:10px">Estornar cria uma linha nova que compensa a original. O histórico continua completo.</div>`;
  }
  const Panel = () => { const p = S.fn.panel; if (!p) return "";
    return `<div class="scrimd" data-act="fc-x"></div><aside class="tile paneld ${p.k === "caixa" ? "wide" : ""}" role="dialog" aria-modal="true">${{ caixa: Caixa, desp: Desp, pay: Pay, race: Race, ext: Ext }[p.k]()}</aside>`; };

  // ---------- abas ----------
  function Dia() {
    const c = S.fn.closed, late = sim() === "late" && c;
    return `<div class="kpis3">
        <div class="tile gl"><div class="t-h"><span class="icirc">${ic("wallet", 18)}</span></div><div class="t-v">${amt(total())}</div><div class="t-l">Recebido hoje · 10 comandas</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("cash", 18)}</span></div><div class="t-v">${amt(expected("Dinheiro"))}</div><div class="t-l">Dinheiro esperado na gaveta</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("receipt", 18)}</span></div><div class="t-v">${amt(S.fn.desp.reduce((t, d) => t + d[1], 0))}</div><div class="t-l">Despesas do dia</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("spark", 18)}</span></div><div class="t-v">${amt(tips())}</div><div class="t-l">Gorjetas · 100% das profissionais</div></div>
      </div>
      ${c ? `<div class="ban ${c.dif ? "" : "ok"}"><span class="bi">${ic(c.dif ? "alert" : "lock", 18, 2)}</span><div class="grow"><b>Caixa de hoje fechado às ${c.at} por ${c.by}${c.dif ? ` · ${c.dif < 0 ? "faltaram" : "sobraram"} ${brl(Math.abs(c.dif))}` : " · tudo conferido"}</b><span class="s">${c.dif ? `Motivo: ${c.why}. ` : ""}O registro não muda mais; correção vira ajuste.</span></div></div>`
        : `<div class="ban"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("cash", 18, 2)}</span><div class="grow"><b>Caixa de hoje aberto</b><span class="s">No fim do dia, confira cada forma de pagamento e feche.</span></div><button class="pbtn sm purple" data-act="fc-close">Fechar o caixa</button></div>`}
      ${late ? `<div class="ban"><span class="bi">${ic("clock", 18, 2)}</span><div class="grow"><b>Pix de ${brl(45)} lançado às 19:40, depois do fechamento</b><span class="s">Íris Campos · Manicure. Entra identificado no caixa de amanhã; o de hoje continua como foi fechado.</span></div></div>` : ""}
      <div class="fgrid3">
        <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Hora</th><th>Cliente</th><th>Profissional</th><th>Forma</th><th class="r">Valor</th><th class="r">Gorjeta</th></tr></thead><tbody>
          ${COM.map(([h, cl, sv, p, f, v, g]) => `<tr><td>${h}</td><td><b>${cl}</b><span>${sv}</span></td><td>${p}</td><td>${f}</td><td class="r">${brl(v)}</td><td class="r">${g ? brl(g) : "—"}</td></tr>`).join("")}
          <tr class="pend3"><td>09:30</td><td><b>Gabi Fontes</b><span>Manicure</span></td><td>Camila</td><td colspan="3"><span class="tag live2">Sem fechamento</span></td></tr>
        </tbody></table></div>
        <div class="fside3">
          <div class="tile"><div class="t-l" style="margin:0 0 10px">Por forma de pagamento</div>${FORMS.map(([f, i]) => { const v = byForm(f); return `<div class="frow3"><span>${ic(i, 15, 2)}${f}</span><b>${brl(v)}</b><i><em style="width:${v / total() * 100}%"></em></i></div>`; }).join("")}</div>
          <div class="tile grp"><div class="gr" style="padding-bottom:6px"><div class="grow"><b>Despesas do dia</b></div><button class="pbtn sm soft" data-act="fc-desp">${ic("plus", 14, 2.2)}Lançar</button></div>${S.fn.desp.map(([d, v, f, t]) => `<div class="gr"><div class="grow"><b style="font-weight:500">${d}</b><span class="s">${f === "Dinheiro" ? "dinheiro da gaveta" : f} · ${t.toLowerCase()}</span></div><span class="val" style="font-size:14px">− ${brl(v)}</span></div>`).join("")}</div>
          <div class="tile grp"><div class="gr"><div class="grow"><b>Repasse pago hoje</b><span class="s">Bruna · Pix · 17:00 · não sai da gaveta</span></div><span class="val" style="font-size:14px">${brl(300)}</span></div></div>
        </div>
      </div>`;
  }
  function Rep() {
    const due = PROS.reduce((t, p) => t + Math.max(0, p.saldo - (S.fn.paid[p.n] || 0)), 0);
    return `<div class="qh3" style="margin-top:2px"><div><h3>A pagar às profissionais <em>${brl(due)}</em></h3><span>Saldo de cada uma vem das comandas fechadas. Você registra o repasse depois de fazer o Pix.</span></div></div>
      <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Profissional</th><th>Vínculo</th><th class="r">A pagar</th><th>Vem de</th><th>Último repasse</th><th>Regra</th><th></th></tr></thead><tbody>
        ${PROS.map(p => { const left = p.saldo - (S.fn.paid[p.n] || 0);
          return `<tr><td><div class="who3">${av(p.n, 32)}<b>${p.n}</b></div></td><td>${p.v}</td><td class="r"><b>${p.rent ? "—" : brl(left)}</b></td><td>${p.rent ? `aluguel de ${brl(p.rent)}/mês ao salão` : p.de}</td><td>${S.fn.paid[p.n] ? `hoje · ${brl(S.fn.paid[p.n])}` : p.last}</td><td>${p.rule}</td>
            <td class="r">${p.rent ? `<span class="tag ok">Aluguel de out pago</span>` : left > 0 ? `<button class="pbtn sm purple" data-act="fc-pay" data-v="${p.n}">Pagar</button>` : `<span class="tag ok">${ic("check", 12, 2.2)}Em dia</span>`}</td></tr>`; }).join("")}
      </tbody></table></div>
      <div class="t-s">Clique em Pagar para ver o extrato da profissional. Gorjeta é 100% de quem atendeu. Sublocada recebe direto da cliente e paga aluguel ao salão.</div>`;
  }
  function DespTab() {
    const m = S.fn.month, cat = S.fn.dcat, list = m.filter(x => cat === "todas" || x[2] === cat).sort((a, b) => +b[0] - +a[0]);
    const tot = m.reduce((t, x) => t + x[5], 0), fix = m.filter(x => x[3] === "Fixa").reduce((t, x) => t + x[5], 0);
    return `<div class="qh3" style="margin-top:2px"><div><h3>Despesas de outubro <em>${brl(tot)}</em></h3><span>fixas ${brl(fix)} · variáveis ${brl(tot - fix)} · entram no resultado do mês e na Visão geral</span></div><button class="pbtn sm purple" data-act="fc-desp">${ic("plus", 15, 2.2)}Lançar despesa</button></div>
      <div class="fgrid3">
        <div style="display:flex;flex-direction:column;gap:10px;min-width:0">
          <div class="chips3">${["todas", ...CATS.slice(0, 6)].map(v => `<button class="tile" data-act="fc-dcat" data-v="${v}" aria-pressed="${cat === v}">${v === "todas" ? "Todas" : v}</button>`).join("")}</div>
          <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Dia</th><th>Descrição</th><th>Categoria</th><th>Saiu de</th><th class="r">Valor</th></tr></thead><tbody>
            ${list.map(([d, n, c, t, f, v, auto]) => `<tr><td>${d}/10</td><td><b>${n}</b><span>${t}${auto ? " · lançada pela recorrente" : ""}</span></td><td>${c}</td><td>${f === "Dinheiro" ? "Dinheiro da gaveta" : f}</td><td class="r"><b>${brl(v)}</b></td></tr>`).join("") || `<tr><td colspan="5" class="t-s">Nenhuma despesa nesta categoria em outubro.</td></tr>`}
          </tbody></table></div>
        </div>
        <div class="fside3">
          <div class="tile grp rec4"><div class="gr" style="padding-bottom:6px"><div class="grow"><b>Recorrentes</b><span class="s">lançadas sozinhas todo mês</span></div><button class="pbtn sm soft" data-act="fc-desp" data-rec="1">${ic("plus", 14, 2.2)}Nova</button></div>
            ${S.fn.rec.map(([n, c, v, d]) => `<div class="gr"><span class="dt4"><b>${d}</b><small>todo mês</small></span><div class="grow"><b style="font-weight:500">${n}</b><span class="s">${v ? `${brl(v)} · lançada em ${String(d).padStart(2, "0")}/10` : "valor muda · lembrete no dia para lançar"}</span></div>${v ? `<span class="tag ok">${ic("check", 11, 2.4)}out</span>` : `<span class="tag wait">lembrar</span>`}</div>`).join("")}</div>
          <div class="tile" style="padding:14px"><b style="font-size:13.5px">Onde lançar cada despesa</b><div class="t-s" style="margin-top:6px;line-height:1.5">Gasto do dia pago com o dinheiro da gaveta: Financeiro › Dia (entra na conferência do caixa). Conta fixa: cadastre como recorrente uma vez. Categorias: Configurações › Dinheiro.</div></div>
        </div>
      </div>`;
  }
  const DAYS = Array.from({ length: 31 }, (_, i) => { const d = new Date(2026, 9, i + 1).getDay(); return d === 0 || d === 1 ? 0 : i + 1 > 28 ? null : Math.round(1050 + Math.sin(i * 1.7) * 380 + (d === 6 ? 520 : 0)); });
  function Mes() {
    const m = S.fn.m, max = Math.max(...DAYS.filter(Boolean));
    const dre = [["Faturamento bruto", 38420, "b"], ["Parte das profissionais e fornecedoras", -21900], ["Ficou com o salão", 16520, "b"], ["Aluguel de sublocadas", 800], ["Despesas fixas · aluguel, luz, internet, contador", -4200], ["Despesas variáveis · produtos, café, limpeza", -1980], ["Lucro do salão", 11140, "t"]];
    return `<div class="dtop3" style="margin-top:-4px"><div class="dnav3"><button class="cbtn" data-act="fc-m" data-v="-1" aria-label="Mês anterior">${ic("chevR", 18, 2).replace("<svg", `<svg style="transform:rotate(180deg)"`)}</button><b style="font-size:15px;min-width:130px;text-align:center">${m ? "Setembro 2026" : "Outubro 2026"}</b><button class="cbtn" data-act="fc-m" data-v="1" aria-label="Próximo mês" ${m ? "" : "disabled"}>${ic("chevR", 18, 2)}</button></div><span class="t-s">${m ? "mês fechado" : "até hoje, 28 out · por data do atendimento"}</span><div class="grow"></div><button class="pbtn sm soft" data-act="toast" data-msg="Baixaria planilha (CSV) com comandas, despesas e repasses do mês">${ic("receipt", 15, 2)}Baixar para o contador</button></div>
      <div class="kpis3">
        <div class="tile gl"><div class="t-h"><span class="icirc">${ic("chart", 18)}</span><span class="tag ok">+8% vs set</span></div><div class="t-v">${amt(38420)}</div><div class="t-l">Faturamento bruto · 412 atendimentos</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("home", 18)}</span></div><div class="t-v">${amt(16520)}</div><div class="t-l">Ficou com o salão</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("send", 18)}</span></div><div class="t-v">${amt(21900)}</div><div class="t-l">Para profissionais · ${brl(2400).replace(",00", "")} ainda a pagar</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("wallet", 18)}</span></div><div class="t-v">${amt(11140)}</div><div class="t-l">Lucro do salão até agora</div></div>
      </div>
      <div class="fgrid3">
        <div class="tile"><div class="t-l" style="margin:0 0 14px">Faturamento por dia</div>
          <div class="mbars3">${DAYS.map((v, i) => `<div class="${i + 1 === 28 ? "today" : ""} ${v === 0 ? "off" : ""}" title="${i + 1} out${v ? ` · ${brl(v)}` : v === 0 ? " · fechado" : ""}"><i style="height:${v ? Math.max(6, v / max * 120) : 3}px"></i><span>${(i + 1) % 5 === 1 || i + 1 === 28 ? i + 1 : ""}</span></div>`).join("")}</div>
          <div class="t-l" style="margin:18px 0 8px">Por profissional</div>
          <table class="mini3"><thead><tr><th>Profissional</th><th class="r">Atend.</th><th class="r">Faturou</th><th class="r">Ticket médio</th><th class="r">Parte dela</th></tr></thead><tbody>
            ${[["Bruna", 168, 17220, 10010], ["Camila", 171, 9120, 5470], ["Dani", 61, 10980, 0], ["Lia (assistente)", 12, 1100, 420]].map(([n, a, f, p]) => `<tr><td><div class="who3">${av(n, 26)}<b>${n}</b></div></td><td class="r">${a}</td><td class="r">${brl(f)}</td><td class="r">${brl(f / a)}</td><td class="r">${p ? brl(p) : "sublocada"}</td></tr>`).join("")}
          </tbody></table></div>
        <div class="tile dre3"><div class="t-l" style="margin:0 0 6px">Resultado do mês</div>
          ${dre.map(([l, v, k]) => `<div class="drer ${k || ""}"><span>${l}</span><b>${v < 0 ? "− " : ""}${brl(Math.abs(v))}</b></div>`).join("")}
          <div class="t-s" style="margin-top:12px">Gorjetas (${brl(820)}) são 100% das profissionais e não entram no faturamento.</div></div>
      </div>`;
  }
  function Fin() {
    const tab = S.fn.tab;
    return `<div class="desk3">${F3.deskSide("fin")}
      <div class="dmain3">
        <div class="dtop3"><div class="grow"><div class="eyebrow">Dinheiro do salão · <span class="sdot"></span>Atualizado agora</div><h1>Financeiro</h1></div>
          <div style="width:560px">${Segc([["painel", "Visão geral"], ["dia", "Dia"], ["rep", "Repasses"], ["desp", "Despesas"], ["mes", "Mês"]], tab, "fc-tab")}</div></div>
        <div class="dscroll3">${tab === "painel" ? F3.finPainel() : tab === "dia" ? Dia() : tab === "rep" ? Rep() : tab === "desp" ? DespTab() : Mes()}</div>
      </div>
      ${Panel()}
    </div>`;
  }
  SCREENS["desk:fin"] = Fin;
  INFO["desk:fin"] = "<b>Visão geral</b>: indicadores com tendência, faturamento acumulado com previsão e meta, serviços, profissionais, clientes, ocupação e despesas (passe o mouse nos gráficos). <b>Dia</b>: o que entrou por forma, despesas e o fechamento do caixa com conferência por forma. <b>Repasses</b>: quanto pagar a cada profissional, registro do Pix e extrato com estorno. <b>Mês</b>: faturamento, o que ficou com o salão, resultado e planilha para o contador.";
})();
