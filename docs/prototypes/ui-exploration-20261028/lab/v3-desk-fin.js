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
  const init = () => ({ tab: "dia", panel: null, desp: [["Café e água", 32, "Dinheiro", "Variável"], ["Reposição de algodão", 48, "Pix", "Variável"]], closed: null, paid: {}, est: {}, m: 0 });
  S.fc = init();
  RESETS.push(() => { S.fc = init(); });
  SIMS["desk:fin"] = [
    ["ok", "Caixa bate", 620, "Fim do dia: tudo que entrou por forma de pagamento confere. Fechar o caixa grava um registro que não muda mais."],
    ["dif", "Falta dinheiro na gaveta", 620, "O dinheiro contado é R$ 20 menor que o esperado. A diferença aparece na hora e o fechamento pede o motivo."],
    ["late", "Pagamento depois do fechamento", 620, "Um Pix entrou às 19:40, depois do caixa fechado. Ele aparece identificado e vai para o caixa de amanhã, sem reabrir o de hoje."],
    ["race", "Repasse em duas telas", 620, "Duas pessoas tentam registrar o mesmo repasse. A segunda vê que já foi pago e nada é duplicado (saldo nunca fica negativo)."]
  ];
  const sim = () => F3.getSim("desk:fin") || "ok";
  const byForm = f => COM.filter(c => c[4] === f).reduce((t, c) => t + c[5] + c[6], 0);
  const despCash = () => S.fc.desp.filter(d => d[2] === "Dinheiro").reduce((t, d) => t + d[1], 0);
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
  ACTS["fc-tab"] = (t, { v }) => { S.fc.tab = v; S.fc.panel = null; render(); };
  ACTS["fc-x"] = () => { S.fc.panel = null; render(); };
  ACTS["fc-close"] = () => { S.fc.panel = { k: "caixa", why: null }; render(); setTimeout(F3.fcDiff, 0); };
  ACTS["fc-why"] = (t, { v }) => { const vals = {}; document.querySelectorAll("[data-fcin]").forEach(i => vals[i.dataset.fcin] = i.value); S.fc.panel.why = v; S.fc.panel.vals = vals; render(); setTimeout(F3.fcDiff, 0); };
  const num = v => +String(v || "").replace(/\./g, "").replace(",", ".") || 0;
  const money = v => v.toFixed(2).replace(".", ",");
  // diferença por forma calculada ao digitar, sem redesenhar
  F3.fcDiff = () => { let dif = 0;
    document.querySelectorAll("[data-fcin]").forEach(i => { const f = i.dataset.fcin, d = num(i.value) - expected(f), o = document.getElementById("fcd-" + f); dif += i.value === "" ? 0 : d;
      if (o) { o.textContent = i.value === "" ? "—" : d === 0 ? "confere" : `${d > 0 ? "sobra" : "falta"} ${brl(Math.abs(d))}`; o.className = "fcd " + (i.value === "" ? "" : d === 0 ? "ok" : "bad"); } });
    const w = document.getElementById("fcwhy"); if (w) w.style.display = dif ? "" : "none";
    const b = document.getElementById("fcok"), empty = [...document.querySelectorAll("[data-fcin]")].some(i => i.value === "");
    if (b) { b.disabled = empty || (dif !== 0 && !S.fc.panel?.why); b.textContent = empty ? "Informe o que foi contado" : dif && !S.fc.panel?.why ? "Escolha o motivo da diferença" : "Fechar o caixa de hoje"; } };
  ACTS["fc-ok"] = () => { const vals = {}; let dif = 0; document.querySelectorAll("[data-fcin]").forEach(i => { vals[i.dataset.fcin] = num(i.value); dif += num(i.value) - expected(i.dataset.fcin); });
    S.fc.closed = { at: "19:12", by: "Rose", vals, dif, why: S.fc.panel.why }; S.fc.panel = null; render(); toast("Caixa de 28 out fechado. O registro não muda mais."); };
  ACTS["fc-desp"] = () => { S.fc.panel = { k: "desp", forma: "Dinheiro", tipo: "Variável" }; render(); };
  ACTS["fc-desp-f"] = (t, { v, k }) => { S.fc.panel[k] = v; const d = document.getElementById("fcdd"), val = document.getElementById("fcdv"); S.fc.panel.d = d?.value; S.fc.panel.v = val?.value; render(); };
  ACTS["fc-desp-ok"] = () => { const d = document.getElementById("fcdd").value.trim(), v = num(document.getElementById("fcdv").value);
    if (!d || !v) return toast("Preencha descrição e valor"); const fo = S.fc.panel.forma; S.fc.desp.push([d, v, fo, S.fc.panel.tipo]); S.fc.panel = null; render(); toast(`Despesa de ${brl(v)} lançada${fo === "Dinheiro" ? " · sai do dinheiro esperado na gaveta" : ""}`); };
  ACTS["fc-pay"] = (t, { v }) => { S.fc.panel = { k: "pay", n: v }; render(); };
  ACTS["fc-pay-ok"] = () => { const p = PROS.find(x => x.n === S.fc.panel.n), val = num(document.getElementById("fcpv").value);
    if (sim() === "race" && !S.fc.raced) { S.fc.raced = true; S.fc.paid[p.n] = p.saldo; S.fc.panel = { k: "race", n: p.n }; render(); return; }
    if (val <= 0 || val > p.saldo - (S.fc.paid[p.n] || 0)) return toast(`O valor precisa estar entre R$ 0,01 e ${brl(p.saldo - (S.fc.paid[p.n] || 0))}`);
    S.fc.paid[p.n] = (S.fc.paid[p.n] || 0) + val; S.fc.panel = null; render(); toast(`Repasse de ${brl(val)} para ${p.n} registrado · Pix`); };
  ACTS["fc-ext"] = (t, { v }) => { S.fc.panel = { k: "ext", n: v }; render(); };
  ACTS["fc-est"] = (t, { v }) => { S.fc.est[v] = true; render(); toast("Estorno lançado como nova linha. A original continua no extrato."); };
  ACTS["fc-m"] = (t, { v }) => { S.fc.m = Math.min(0, S.fc.m + +v); render(); };

  // ---------- painéis ----------
  const head = (t, s) => `<div class="bar3" style="margin-bottom:12px"><div class="grow" style="text-align:left"><b>${t}</b>${s ? `<span class="s">${s}</span>` : ""}</div><button class="cbtn" data-act="fc-x" aria-label="Fechar">${ic("x", 18)}</button></div>`;
  function Caixa() {
    const p = S.fc.panel, dif = sim() === "dif", val = f => p.vals?.[f] ?? (f === "Dinheiro" ? (dif ? money(expected(f) - 20) : "") : money(expected(f)));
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
    const p = S.fc.panel;
    return `${head("Lançar despesa", "saída de dinheiro do salão")}
      <label class="field3" style="margin-top:0"><span>Descrição</span><input id="fcdd" placeholder="Ex.: produtos, café, conserto" value="${p.d || ""}"></label>
      <label class="field3"><span>Valor</span><input id="fcdv" inputmode="decimal" placeholder="0,00" value="${p.v || ""}"></label>
      <div class="t-l" style="margin:14px 2px 8px">Saiu de onde</div>
      <div class="chips3">${["Dinheiro", "Pix", "Cartão"].map(v => `<button class="tile" data-act="fc-desp-f" data-k="forma" data-v="${v}" aria-pressed="${p.forma === v}">${v === "Dinheiro" ? "Dinheiro da gaveta" : v}</button>`).join("")}</div>
      <div class="t-l" style="margin:14px 2px 8px">Tipo</div>
      <div class="chips3">${[["Fixa", "aluguel, luz, internet"], ["Variável", "produtos, café, limpeza"]].map(([v, s]) => `<button class="tile" data-act="fc-desp-f" data-k="tipo" data-v="${v}" aria-pressed="${p.tipo === v}">${v} · ${s}</button>`).join("")}</div>
      ${p.forma === "Dinheiro" ? `<div class="t-s" style="margin-top:10px">Sai do dinheiro esperado na gaveta no fechamento do caixa.</div>` : ""}
      <div class="foot3"><button class="pbtn purple" data-act="fc-desp-ok">Lançar despesa</button></div>`;
  }
  function Pay() {
    const p = PROS.find(x => x.n === S.fc.panel.n), left = p.saldo - (S.fc.paid[p.n] || 0);
    return `${head(`Pagar ${p.n}`, `${p.v} · ${p.rule}`)}
      <div class="tile aud3"><div class="aud3n"><b>${brl(left).replace(",00", "")}</b><span>a pagar</span></div><div class="grow"><div class="t-s">${p.de}</div><div class="t-s">Último repasse: ${p.last}</div></div></div>
      <label class="field3"><span>Valor do repasse</span><input id="fcpv" inputmode="decimal" value="${money(left)}"><small>Pode pagar parte. O saldo nunca fica negativo.</small></label>
      <div class="tile grp" style="margin-top:12px"><div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic("pix", 16, 2)}</span><div class="grow"><b>Pix</b><span class="s">chave ${p.chave}</span></div><button class="pbtn sm soft" data-act="toast" data-msg="Chave Pix copiada">Copiar chave</button></div></div>
      <div class="t-s" style="margin-top:10px">O Fechou registra o repasse; o Pix você faz no app do banco.</div>
      <div class="foot3 two3"><button class="pbtn soft" data-act="fc-ext" data-v="${p.n}">Ver extrato</button><button class="pbtn purple" data-act="fc-pay-ok">${ic("check", 17, 2.2)}Registrar repasse</button></div>`;
  }
  function Race() {
    const p = PROS.find(x => x.n === S.fc.panel.n);
    return `${head(`Pagar ${p.n}`, "")}
      <div class="done3" style="padding-top:24px"><div class="mark3" style="background:var(--amber)"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M12 8v5M12 17h.01"/></svg></div><h2>Esse repasse já foi registrado</h2><div class="psub">Outra pessoa registrou ${brl(p.saldo)} para ${p.n} há 1 minuto. Nada foi duplicado e o saldo está em ${brl(0)}.</div></div>
      <div class="foot3"><button class="pbtn soft" data-act="fc-ext" data-v="${p.n}">Ver extrato</button></div>`;
  }
  function Ext() {
    const n = S.fc.panel.n, rows = EXT[n] || [["sex, 23 out", "Repasse · Pix", -380, "repasse"], ["hoje", "Atendimentos de hoje", 210, "credito"]];
    return `${head(`Extrato · ${n}`, "cada linha é um registro; nada é apagado")}
      <div class="tile grp">${rows.flatMap(([w, d, v, k], i) => { const id = n + i, e = S.fc.est[id];
        const row = `<div class="gr ${e ? "off" : ""}"><div class="grow"><b style="font-weight:500">${d}</b><span class="s">${w} · ${{ credito: "comissão", gorjeta: "gorjeta (100% dela)", repasse: "repasse" }[k]}</span></div><span class="val" style="font-size:14px;color:${v < 0 ? "var(--ink-2)" : "var(--ink)"}">${v < 0 ? "−" : "+"} ${brl(Math.abs(v))}</span>${k === "credito" && !e ? `<button class="linkbtn3" style="margin:0 0 0 8px" data-act="fc-est" data-v="${id}">estornar</button>` : ""}</div>`;
        return e ? [row, `<div class="gr"><div class="grow"><b style="font-weight:500">Estorno · ${d.split(" · ")[0]}</b><span class="s">agora · ajuste lançado por Rose</span></div><span class="val" style="font-size:14px;color:var(--red)">− ${brl(v)}</span></div>`] : [row]; }).join("")}</div>
      <div class="t-s" style="margin-top:10px">Estornar cria uma linha nova que compensa a original. O histórico continua completo.</div>`;
  }
  const Panel = () => { const p = S.fc.panel; if (!p) return "";
    return `<div class="scrimd" data-act="fc-x"></div><aside class="tile paneld ${p.k === "caixa" ? "wide" : ""}" role="dialog" aria-modal="true">${{ caixa: Caixa, desp: Desp, pay: Pay, race: Race, ext: Ext }[p.k]()}</aside>`; };

  // ---------- abas ----------
  function Dia() {
    const c = S.fc.closed, late = sim() === "late" && c;
    return `<div class="kpis3">
        <div class="tile gl"><div class="t-h"><span class="icirc">${ic("wallet", 18)}</span></div><div class="t-v">${amt(total())}</div><div class="t-l">Recebido hoje · 10 comandas</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("cash", 18)}</span></div><div class="t-v">${amt(expected("Dinheiro"))}</div><div class="t-l">Dinheiro esperado na gaveta</div></div>
        <div class="tile"><div class="t-h"><span class="icirc">${ic("receipt", 18)}</span></div><div class="t-v">${amt(S.fc.desp.reduce((t, d) => t + d[1], 0))}</div><div class="t-l">Despesas do dia</div></div>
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
          <div class="tile grp"><div class="gr" style="padding-bottom:6px"><div class="grow"><b>Despesas do dia</b></div><button class="pbtn sm soft" data-act="fc-desp">${ic("plus", 14, 2.2)}Lançar</button></div>${S.fc.desp.map(([d, v, f, t]) => `<div class="gr"><div class="grow"><b style="font-weight:500">${d}</b><span class="s">${f === "Dinheiro" ? "dinheiro da gaveta" : f} · ${t.toLowerCase()}</span></div><span class="val" style="font-size:14px">− ${brl(v)}</span></div>`).join("")}</div>
          <div class="tile grp"><div class="gr"><div class="grow"><b>Repasse pago hoje</b><span class="s">Bruna · Pix · 17:00 · não sai da gaveta</span></div><span class="val" style="font-size:14px">${brl(300)}</span></div></div>
        </div>
      </div>`;
  }
  function Rep() {
    const due = PROS.reduce((t, p) => t + Math.max(0, p.saldo - (S.fc.paid[p.n] || 0)), 0);
    return `<div class="qh3" style="margin-top:2px"><div><h3>A pagar às profissionais <em>${brl(due)}</em></h3><span>Saldo de cada uma vem das comandas fechadas. Você registra o repasse depois de fazer o Pix.</span></div></div>
      <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Profissional</th><th>Vínculo</th><th class="r">A pagar</th><th>Vem de</th><th>Último repasse</th><th>Regra</th><th></th></tr></thead><tbody>
        ${PROS.map(p => { const left = p.saldo - (S.fc.paid[p.n] || 0);
          return `<tr><td><div class="who3">${av(p.n, 32)}<b>${p.n}</b></div></td><td>${p.v}</td><td class="r"><b>${p.rent ? "—" : brl(left)}</b></td><td>${p.rent ? `aluguel de ${brl(p.rent)}/mês ao salão` : p.de}</td><td>${S.fc.paid[p.n] ? `hoje · ${brl(S.fc.paid[p.n])}` : p.last}</td><td>${p.rule}</td>
            <td class="r">${p.rent ? `<span class="tag ok">Aluguel de out pago</span>` : left > 0 ? `<button class="pbtn sm purple" data-act="fc-pay" data-v="${p.n}">Pagar</button>` : `<span class="tag ok">${ic("check", 12, 2.2)}Em dia</span>`}</td></tr>`; }).join("")}
      </tbody></table></div>
      <div class="t-s">Clique em Pagar para ver o extrato da profissional. Gorjeta é 100% de quem atendeu. Sublocada recebe direto da cliente e paga aluguel ao salão.</div>`;
  }
  const DAYS = Array.from({ length: 31 }, (_, i) => { const d = new Date(2026, 9, i + 1).getDay(); return d === 0 || d === 1 ? 0 : i + 1 > 28 ? null : Math.round(1050 + Math.sin(i * 1.7) * 380 + (d === 6 ? 520 : 0)); });
  function Mes() {
    const m = S.fc.m, max = Math.max(...DAYS.filter(Boolean));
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
    const tab = S.fc.tab;
    return `<div class="desk3">${F3.deskSide("fin")}
      <div class="dmain3">
        <div class="dtop3"><div class="grow"><div class="eyebrow">Dinheiro do salão · <span class="sdot"></span>Atualizado agora</div><h1>Financeiro</h1></div>
          <div style="width:380px">${Segc([["dia", "Dia"], ["rep", "Repasses"], ["mes", "Mês"]], tab, "fc-tab")}</div></div>
        <div class="dscroll3">${tab === "dia" ? Dia() : tab === "rep" ? Rep() : Mes()}</div>
      </div>
      ${Panel()}
    </div>`;
  }
  SCREENS["desk:fin"] = Fin;
  INFO["desk:fin"] = "<b>Dia</b>: o que entrou por forma, despesas e o fechamento do caixa com conferência por forma. <b>Repasses</b>: quanto pagar a cada profissional, registro do Pix e extrato com estorno. <b>Mês</b>: faturamento, o que ficou com o salão, resultado e planilha para o contador.";
})();
