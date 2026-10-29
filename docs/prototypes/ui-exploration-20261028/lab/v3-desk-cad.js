// Fechou · lab v3 — bloco D no computador: Cadastros (serviços com fotos da vitrine, réguas de comissão, equipe) e
// Configurações. Regras: BR-CAD-001..006 (serviço, adicional, vínculo, inativar, configuração por salão, fotos),
// BR-COM-002..010 (réguas A/B/C, produto do salão, mesma beneficiária, modos do adicional, soma 100%), BR-AUT-006/DEC-023
// (convite de 48h), DEC-022 (link pessoal), BR-AGE-011 (janela), BR-CRM-001/004 (ritmo padrão e trava). Dados fictícios.
(() => {
  const { D, S, ic, av, brl, toast, render, Segc, SCREENS, ACTS, INFO, RESETS } = window.F3;
  const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);

  // ---------- dados de exemplo ----------
  // add: [nome, preço, minutos, modo] · modo: herda (régua do serviço) | propria (régua própria) | fixo (valor fixo para quem executa)
  const SVC = [
    { n: "Corte feminino", cat: "Cabelo", m: 45, p: 80, rg: 0, pros: ["bruna", "dani"], add: [["Finalização", 20, 15, "herda"], ["Hidratação", 30, 30, "propria"]], ph: [["cabelo", 2], ["cabelo", 3]], vit: true },
    { n: "Escova", cat: "Cabelo", m: 45, p: 60, rg: 0, pros: ["bruna"], add: [], ph: [["cabelo", 9]], vit: true },
    { n: "Coloração", cat: "Cabelo", m: 90, p: 170, rg: 1, pros: ["bruna"], add: [["Hidratação", 30, 30, "herda"]], ph: [["cabelo", 1], ["cabelo", 5], ["cabelo", 7]], vit: true },
    { n: "Progressiva", cat: "Química", m: 180, p: 250, rg: 1, pros: ["dani"], add: [], ph: [["cabelo", 4], ["cabelo", 10]], vit: true },
    { n: "Botox capilar", cat: "Química", m: 120, p: 180, rg: 1, pros: ["dani"], add: [], ph: [], vit: true },
    { n: "Manicure", cat: "Unhas", m: 45, p: 45, rg: 2, pros: ["camila"], add: [["Francesinha", 10, 10, "fixo"]], ph: [["unhas", 2], ["unhas", 1]], vit: true },
    { n: "Pé e mão", cat: "Unhas", m: 60, p: 70, rg: 2, pros: ["camila"], add: [], ph: [["unhas", 6]], vit: true },
    { n: "Esmaltação em gel", cat: "Unhas", m: 90, p: 90, rg: 2, pros: ["camila"], add: [], ph: [["unhas", 1], ["unhas", 3], ["unhas", 4]], vit: true },
    { n: "Design de sobrancelha", cat: "Estética", m: 30, p: 40, rg: 0, pros: [], add: [], ph: [], vit: false, off: true }
  ];
  const RG = [["Cabelo padrão", 30, 20, 50], ["Química", 25, 25, 50], ["Unhas", 40, 0, 60]];
  const TEAM = [
    { id: "bruna", n: "Bruna", role: "Cabelo", v: "Comissionada", acc: "ativo", rep: "Diário · 17:00", tel: "(47) 99120-3344" },
    { id: "camila", n: "Camila", role: "Unhas", v: "Comissionada", acc: "ativo", rep: "Semanal · sexta", tel: "(47) 98811-2200" },
    { id: "dani", n: "Dani", role: "Química", v: "Sublocada", acc: "convite", rep: "Recebe direto da cliente", rent: 800, tel: "(47) 99733-0091" },
    { id: "lia", n: "Lia", role: "Assistente", v: "Assistente", acc: "sem", rep: "Semanal · sexta", tel: "(47) 99210-7788" }
  ];
  const MODE = { herda: ["Herda a régua", "divide como o serviço"], propria: ["Régua própria", "40% · 20% · 40%"], fixo: ["Valor fixo", "R$ 8,00 para quem executa"] };
  const VINC = [["Comissionada", "Recebe a parte C (e B, se fornecer o produto) de cada atendimento"], ["Sublocada", "Recebe direto da cliente e paga aluguel ao salão"], ["Assistente", "Recebe valor por assistência"]];
  const DAYS = [["Domingo", false], ["Segunda", false], ["Terça", true, "09:00", "19:00"], ["Quarta", true, "09:00", "19:00"], ["Quinta", true, "09:00", "20:00"], ["Sexta", true, "09:00", "20:00"], ["Sábado", true, "08:00", "15:00"]];
  const ph = ([c, i], cls = "") => `<span class="ph3 ${cls}" style="background:linear-gradient(160deg,${c === "unhas" ? "#F6C6C3,#E9A3B4" : "#E8D2B8,#C9A27E"})">${LOCAL ? `<img src="img-ig/${c}-${i}.jpg" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>`;
  const abc = ([, a, b, c]) => `<span class="abc3" title="Salão ${a}% · Produto ${b}% · Execução ${c}%"><i style="flex:${a};background:#C9C3EE"></i><i style="flex:${b || .001};background:#E7D2C0"></i><i style="flex:${c};background:var(--purple)"></i></span>`;
  const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`;

  const init = () => ({ tab: "svc", panel: null, off: {}, days: DAYS.map(d => [...d]), cfg: { jan: "60", ant: "2h", canc: "24h", enc: "15", ritmo: "60", trava: "15", troco: "100" }, inv: {} });
  S.cd = init();
  RESETS.push(() => { S.cd = init(); });

  // ---------- ações ----------
  ACTS["cd-tab"] = (t, { v }) => { S.cd.tab = v; S.cd.panel = null; render(); };
  ACTS["cd-x"] = () => { S.cd.panel = null; render(); };
  ACTS["cd-svc"] = (t, { v }) => { const s = SVC[+v]; S.cd.panel = { k: "svc", i: +v, pros: [...s.pros], rg: s.rg, vit: s.vit, ok: s.ph.length > 0 }; render(); };
  ACTS["cd-svc-pro"] = (t, { v }) => { const l = S.cd.panel.pros; S.cd.panel.pros = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; render(); };
  ACTS["cd-svc-rg"] = (t, { v }) => { S.cd.panel.rg = +v; render(); };
  ACTS["cd-svc-vit"] = () => { S.cd.panel.vit = !S.cd.panel.vit; render(); };
  ACTS["cd-svc-ok"] = () => { const p = S.cd.panel, s = SVC[p.i]; if (p.vit && !s.ph.length) return toast("Para aparecer na vitrine, adicione ao menos 1 foto"); Object.assign(s, { pros: p.pros, rg: p.rg, vit: p.vit }); S.cd.panel = null; render(); toast(`${s.n} salvo · vale para os próximos atendimentos`); };
  ACTS["cd-svc-off"] = () => { const s = SVC[S.cd.panel.i]; s.off = !s.off; S.cd.panel = null; render(); toast(s.off ? `${s.n} inativado · some da vitrine e da agenda, o histórico continua` : `${s.n} reativado`); };
  ACTS["cd-rg"] = (t, { v }) => { S.cd.panel = { k: "rg", i: +v }; render(); setTimeout(F3.cdSum, 0); };
  ACTS["cd-rg-new"] = () => { RG.push(["Nova régua", 30, 20, 50]); S.cd.panel = { k: "rg", i: RG.length - 1, fresh: true }; render(); setTimeout(F3.cdSum, 0); };
  F3.cdSum = () => { const v = ["a", "b", "c"].map(k => +document.getElementById("rg" + k)?.value || 0), sum = v[0] + v[1] + v[2], o = document.getElementById("rgsum"), ex = document.getElementById("rgex"), btn = document.getElementById("rgok");
    if (o) { o.textContent = sum === 100 ? "Soma 100% ✓" : `Soma ${sum}% · precisa dar 100%`; o.className = "rgsum " + (sum === 100 ? "ok" : "bad"); }
    if (ex) ex.innerHTML = `Num serviço de R$ 200: salão <b>${brl(2 * v[0])}</b> · produto <b>${brl(2 * v[1])}</b> · quem executa <b>${brl(2 * v[2])}</b>`;
    const bar = document.getElementById("rgbar"); if (bar) bar.innerHTML = `<i style="flex:${v[0]};background:#C9C3EE"></i><i style="flex:${v[1] || .001};background:#E7D2C0"></i><i style="flex:${v[2]};background:var(--purple)"></i>`;
    if (btn) btn.disabled = sum !== 100; };
  ACTS["cd-rg-ok"] = () => { const r = RG[S.cd.panel.i], n = document.getElementById("rgn").value.trim() || r[0]; RG[S.cd.panel.i] = [n, ...["a", "b", "c"].map(k => +document.getElementById("rg" + k).value)]; S.cd.panel = null; render(); toast(`Régua “${n}” salva · fechamentos anteriores não mudam`); };
  ACTS["cd-pro"] = (t, { v }) => { const p = TEAM.find(x => x.id === v); S.cd.panel = { k: "pro", id: v, v: p.v }; render(); };
  ACTS["cd-pro-new"] = () => { S.cd.panel = { k: "pro", id: null, v: "Comissionada" }; render(); };
  ACTS["cd-pro-v"] = (t, { v }) => { S.cd.panel.v = v; render(); };
  ACTS["cd-inv"] = (t, { v }) => { S.cd.inv[v] = true; render(); toast("Convite criado · vale por 48 horas. Envie o link pelo WhatsApp dela."); };
  ACTS["cd-pro-ok"] = () => { S.cd.panel = null; render(); toast("Profissional salva"); };
  ACTS["cd-day"] = (t, { v }) => { const d = S.cd.days[+v]; d[1] = !d[1]; if (d[1] && !d[2]) { d[2] = "09:00"; d[3] = "19:00"; } render(); toast(`${d[0]}: ${d[1] ? "aberto" : "fechado"} · salvo`); };
  ACTS["cd-cfg"] = (t, { k, v }) => { S.cd.cfg[k] = v; render(); toast("Salvo"); };

  // ---------- painéis ----------
  const head = (t, s) => `<div class="bar3" style="margin-bottom:12px"><div class="grow" style="text-align:left"><b>${t}</b>${s ? `<span class="s">${s}</span>` : ""}</div><button class="cbtn" data-act="cd-x" aria-label="Fechar">${ic("x", 18)}</button></div>`;
  const lbl = t => `<div class="t-l" style="margin:16px 2px 8px">${t}</div>`;
  function SvcPanel() {
    const p = S.cd.panel, s = SVC[p.i];
    return `${head(s.n, `${s.cat}${s.off ? " · inativo" : ""}`)}
      <div class="svp3"><div class="vprev3">${s.ph[0] ? ph(s.ph[0], "big") : `<span class="ph3 big empty">${ic("eye", 22, 1.8)}<small>sem foto</small></span>`}<div class="vinfo3"><b>${s.n}</b><span>${brl(s.p).replace(",00", "")} · ${dur(s.m)}</span></div></div>
        <div class="grow"><div class="t-s">Como aparece na vitrine da cliente</div>
          <div class="vitrow3"><b>Mostrar na vitrine</b><button class="toggle3" role="switch" aria-checked="${p.vit}" data-act="cd-svc-vit" aria-label="Mostrar na vitrine"></button></div>
          ${p.vit && !s.ph.length ? `<div class="t-s" style="color:var(--red)">Adicione ao menos 1 foto para aparecer.</div>` : ""}</div></div>
      <div class="frm3"><label class="field3"><span>Nome</span><input value="${s.n}"></label><label class="field3"><span>Categoria</span><input value="${s.cat}"></label>
        <label class="field3"><span>Preço</span><input inputmode="decimal" value="${brl(s.p)}"></label><label class="field3"><span>Duração</span><input value="${dur(s.m)}"></label></div>
      ${lbl("Fotos da vitrine · até 3")}
      <div class="phs3">${[0, 1, 2].map(j => s.ph[j] ? `<div class="phs">${ph(s.ph[j])}<button class="cbtn" data-act="toast" data-msg="Foto removida" aria-label="Remover foto">${ic("x", 14, 2.4)}</button></div>` : `<button class="phs add" data-act="toast" data-msg="Abriria o seletor de arquivos (JPG ou PNG, até 5 MB)">${ic("plus", 18, 2.2)}<span>Adicionar foto</span></button>`).join("")}</div>
      <label class="check3" style="margin-top:10px"><input type="checkbox" ${s.ph.length ? "checked" : ""}><span>Tenho autorização de quem aparece nas fotos para publicar na vitrine.</span></label>
      ${lbl("Quem faz")}
      <div class="pros3">${TEAM.filter(t => t.v !== "Assistente").map(t => `<button class="tile" data-act="cd-svc-pro" data-v="${t.id}" aria-pressed="${p.pros.includes(t.id)}">${av(t.n, 26)}${t.n}</button>`).join("")}</div>
      ${lbl("Régua de comissão")}
      <div class="chips3">${RG.map((r, j) => `<button class="tile" data-act="cd-svc-rg" data-v="${j}" aria-pressed="${p.rg === j}">${r[0]} · ${r[1]}/${r[2]}/${r[3]}</button>`).join("")}</div>
      ${lbl("Adicionais")}
      <div class="tile grp">${s.add.length ? s.add.map(([n, v, m, mo]) => `<div class="gr"><div class="grow"><b>${n}</b><span class="s">+ ${brl(v)} · + ${dur(m)}</span></div><span class="tag ${mo === "herda" ? "wait" : "conf"}" title="${MODE[mo][1]}">${MODE[mo][0]}</span></div>`).join("") : `<div class="gr"><div class="grow"><span class="s">Nenhum adicional. Eles aparecem para a cliente como “Combina com” depois de escolher o serviço.</span></div></div>`}
        <div class="gr" data-act="toast" data-msg="Escolher adicional existente ou criar novo" role="button" style="cursor:pointer"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("plus", 16, 2.2)}</span><div class="grow"><b style="color:var(--purple-d)">Vincular adicional</b></div></div></div>
      <div class="t-s" style="margin-top:10px">Mudanças de preço e régua valem para os próximos fechamentos; os já fechados guardam o valor da época.</div>
      <div class="foot3 two3"><button class="pbtn soft" data-act="cd-svc-off">${s.off ? "Reativar" : "Inativar"}</button><button class="pbtn purple" data-act="cd-svc-ok">Salvar serviço</button></div>`;
  }
  function RgPanel() {
    const r = RG[S.cd.panel.i], used = SVC.filter(s => !s.off && s.rg === S.cd.panel.i);
    return `${head(S.cd.panel.fresh ? "Nova régua" : "Régua de comissão", "como cada atendimento é dividido")}
      <label class="field3" style="margin-top:0"><span>Nome</span><input id="rgn" value="${r[0]}"></label>
      <div class="rg3">${[["a", "A · Salão", "fica com o salão", r[1]], ["b", "B · Produto", "de quem fornece o produto", r[2]], ["c", "C · Execução", "de quem faz o serviço", r[3]]].map(([k, l, s, v]) => `<label class="rgk"><span><b>${l}</b><small>${s}</small></span><span class="rgin"><input id="rg${k}" type="number" min="0" max="100" value="${v}" oninput="F3.cdSum()">%</span></label>`).join("")}</div>
      <span class="abc3 big" id="rgbar"></span>
      <div class="rgsum" id="rgsum"></div>
      <div class="tile" style="margin-top:12px;padding:14px"><div class="t-s" id="rgex"></div>
        <ul class="rgnote">${["Sem fornecedora, a parte B fica com o salão.", "Se quem executa também fornece o produto, recebe B + C.", "Gorjeta não entra na régua: é 100% de quem atendeu."].map(x => `<li>${x}</li>`).join("")}</ul></div>
      ${lbl(`Usada em ${used.length} serviço${used.length === 1 ? "" : "s"}`)}
      <div class="chips3">${used.map(s => `<span class="chip">${s.n}</span>`).join("") || `<span class="t-s">nenhum ainda</span>`}</div>
      <div class="foot3"><button class="pbtn purple" id="rgok" data-act="cd-rg-ok">Salvar régua</button></div>`;
  }
  function ProPanel() {
    const p = S.cd.panel, t = TEAM.find(x => x.id === p.id) || { n: "", role: "", tel: "", acc: "sem", rep: "Semanal · sexta" }, inv = S.cd.inv[p.id] || t.acc === "convite";
    return `${head(p.id ? t.n : "Nova profissional", p.id ? t.role : "nome, WhatsApp e vínculo")}
      <div class="frm3"><label class="field3"><span>Nome</span><input value="${t.n}" placeholder="Nome"></label><label class="field3"><span>WhatsApp</span><input value="${t.tel}" placeholder="(47) 90000-0000"></label></div>
      ${lbl("Vínculo com o salão")}
      <div class="tile grp">${VINC.map(([v, s]) => `<div class="gr" data-act="cd-pro-v" data-v="${v}" role="radio" aria-checked="${p.v === v}" tabindex="0" style="cursor:pointer"><span class="rad3 ${p.v === v ? "on" : ""}"></span><div class="grow"><b>${v}</b><span class="s">${s}</span></div></div>`).join("")}</div>
      ${p.v === "Sublocada" ? `<label class="field3"><span>Aluguel mensal</span><input inputmode="decimal" value="${brl(t.rent || 800)}"><small>Vence todo dia 5. Aparece em Financeiro › Repasses.</small></label>` : `<label class="field3"><span>Regra de repasse</span><input value="${t.rep}"><small>Quando o salão paga o saldo dela.</small></label>`}
      ${p.v !== "Assistente" ? `${lbl("Serviços que faz")}<div class="chips3">${SVC.filter(s => !s.off).map(s => `<span class="chip ${s.pros.includes(p.id) ? "on" : ""}">${s.n}</span>`).join("")}</div>` : ""}
      ${p.id ? `${lbl("Acesso ao app")}<div class="tile grp"><div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic("user", 16, 2)}</span><div class="grow"><b>${t.acc === "ativo" ? "Usa o app" : inv ? "Convite enviado · vale 48 horas" : "Ainda sem acesso"}</b><span class="s">${t.acc === "ativo" ? "vê a agenda dela, fecha as comandas dela e vê só a parte dela" : inv ? "ela cria a própria senha pelo link" : "o convite gera um link para ela criar a senha"}</span></div>${t.acc === "ativo" ? "" : `<button class="pbtn sm ${inv ? "soft" : "purple"}" data-act="cd-inv" data-v="${p.id}">${inv ? "Gerar de novo" : "Convidar"}</button>`}</div>
        <div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic("link", 16, 2)}</span><div class="grow"><b>Link pessoal de agendamento</b><span class="s">fechou.app/studio-exemplo?p=${t.id}</span></div><button class="pbtn sm soft" data-act="toast" data-msg="Link pessoal copiado">Copiar</button></div></div>` : ""}
      <div class="foot3 two3"><button class="pbtn soft" data-act="toast" data-msg="${p.id ? `Inativar ${t.n}: some da agenda e do agendamento; histórico e saldo continuam` : "Cancelado"}">${p.id ? "Inativar" : "Cancelar"}</button><button class="pbtn purple" data-act="cd-pro-ok">Salvar</button></div>`;
  }
  const Panel = () => { const p = S.cd.panel; if (!p) return "";
    return `<div class="scrimd" data-act="cd-x"></div><aside class="tile paneld ${p.k === "svc" ? "wide" : ""}" role="dialog" aria-modal="true">${{ svc: SvcPanel, rg: RgPanel, pro: ProPanel }[p.k]()}</aside>`; };

  // ---------- Cadastros ----------
  function Svcs() {
    const cats = [...new Set(SVC.map(s => s.cat))], noPh = SVC.filter(s => !s.off && s.vit && !s.ph.length).length;
    return `${noPh ? `<div class="ban"><span class="bi">${ic("alert", 18, 2)}</span><div class="grow"><b>${noPh} serviço sem foto</b><span class="s">Serviço com foto vende mais na vitrine. Sem foto, a cliente vê só a cor da categoria.</span></div></div>` : ""}
      <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Serviço</th><th>Fotos</th><th class="r">Preço</th><th>Duração</th><th>Régua</th><th>Quem faz</th><th>Adicionais</th><th>Vitrine</th></tr></thead><tbody>
        ${cats.map(c => `<tr class="grp3"><td colspan="8">${c}</td></tr>${SVC.map((s, i) => [s, i]).filter(([s]) => s.cat === c).map(([s, i]) => `<tr data-act="cd-svc" data-v="${i}" tabindex="0" class="${s.off ? "dim3" : ""}">
          <td><b>${s.n}</b>${s.off ? `<span>inativo</span>` : ""}</td>
          <td><div class="ths3">${s.ph.length ? s.ph.map(x => ph(x, "th")).join("") : `<span class="tag warn">sem foto</span>`}</div></td>
          <td class="r">${brl(s.p)}</td><td>${dur(s.m)}</td>
          <td><div class="rgc3">${abc(RG[s.rg])}<span>${RG[s.rg][0]}</span></div></td>
          <td><div class="avs3">${s.pros.map(p => av(TEAM.find(t => t.id === p).n, 26)).join("") || "—"}</div></td>
          <td>${s.add.length ? s.add.map(a => a[0]).join(", ") : "—"}</td>
          <td>${s.off ? "—" : s.vit ? `<span class="tag ok">${ic("eye", 12, 2.2)}Aparece</span>` : `<span class="tag wait">Oculto</span>`}</td></tr>`).join("")}`).join("")}
      </tbody></table></div>`;
  }
  function Rgs() {
    return `<div class="qh3"><div><h3>Réguas de comissão</h3><span>Como cada atendimento se divide: A fica com o salão, B com quem fornece o produto, C com quem executa. Sempre 100%.</span></div><button class="pbtn sm purple" data-act="cd-rg-new">${ic("plus", 15, 2.2)}Nova régua</button></div>
      <div class="rgs3">${RG.map((r, i) => { const used = SVC.filter(s => !s.off && s.rg === i).length;
        return `<button class="tile rgcard3" data-act="cd-rg" data-v="${i}"><b>${r[0]}</b><span class="t-s">usada em ${used} serviço${used === 1 ? "" : "s"}</span>${abc(r)}<div class="rgl3"><span><i style="background:#C9C3EE"></i>Salão ${r[1]}%</span><span><i style="background:#E7D2C0"></i>Produto ${r[2]}%</span><span><i style="background:var(--purple)"></i>Execução ${r[3]}%</span></div></button>`; }).join("")}</div>
      <div class="t-s">Adicional pode herdar a régua do serviço, ter régua própria ou pagar um valor fixo para quem executa.</div>`;
  }
  function Team() {
    return `<div class="qh3"><div><h3>Equipe</h3><span>Vínculo, repasse e acesso ao app de cada profissional.</span></div><button class="pbtn sm purple" data-act="cd-pro-new">${ic("plus", 15, 2.2)}Nova profissional</button></div>
      <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Profissional</th><th>Vínculo</th><th>Serviços</th><th>Repasse</th><th>Acesso ao app</th></tr></thead><tbody>
        ${TEAM.map(t => { const n = SVC.filter(s => !s.off && s.pros.includes(t.id)).length, inv = S.cd.inv[t.id] || t.acc === "convite";
          return `<tr data-act="cd-pro" data-v="${t.id}" tabindex="0"><td><div class="who3">${av(t.n, 32)}<div><b>${t.n}</b><span>${t.role}</span></div></div></td><td>${t.v}</td><td>${t.v === "Assistente" ? "—" : `${n} serviço${n === 1 ? "" : "s"}`}</td><td>${t.rent ? `paga aluguel de ${brl(t.rent)}/mês` : t.rep}</td>
            <td>${t.acc === "ativo" ? `<span class="tag ok">${ic("check", 12, 2.2)}Usa o app</span>` : inv ? `<span class="tag conf">Convite enviado</span>` : `<span class="tag wait">Sem acesso</span>`}</td></tr>`; }).join("")}
      </tbody></table></div>`;
  }
  function Cad() {
    const tab = S.cd.tab;
    return `<div class="desk3">${F3.deskSide("cad")}
      <div class="dmain3">
        <div class="dtop3"><div class="grow"><div class="eyebrow">O que o salão oferece e quem faz</div><h1>Cadastros</h1></div>
          <div style="width:380px">${Segc([["svc", "Serviços"], ["rg", "Réguas"], ["team", "Equipe"]], tab, "cd-tab")}</div>
          ${tab === "svc" ? `<button class="pbtn purple" style="height:42px" data-act="toast" data-msg="Novo serviço: nome, categoria, preço, duração, régua e fotos">${ic("plus", 18, 2.2)}Novo serviço</button>` : ""}</div>
        <div class="dscroll3">${tab === "svc" ? Svcs() : tab === "rg" ? Rgs() : Team()}</div>
      </div>
      ${Panel()}
    </div>`;
  }
  SCREENS["desk:cad"] = Cad;
  INFO["desk:cad"] = "<b>Serviços</b>: preço, duração, régua, quem faz, adicionais e fotos da vitrine (com prévia de como a cliente vê). <b>Réguas</b>: divisão A/B/C que sempre soma 100%, com exemplo em reais. <b>Equipe</b>: vínculo, repasse, convite de acesso (48 h) e link pessoal.";

  // ---------- Configurações ----------
  const sel = (k, opts) => `<div class="segs3 big">${opts.map(([v, l]) => `<button data-act="cd-cfg" data-k="${k}" data-v="${v}" aria-pressed="${S.cd.cfg[k] === v}">${l}</button>`).join("")}</div>`;
  const row = (t, s, ctl) => `<div class="cfgr3"><div class="grow"><b>${t}</b>${s ? `<span class="s">${s}</span>` : ""}</div>${ctl}</div>`;
  function Cfg() {
    const c = S.cd.cfg;
    return `<div class="desk3">${F3.deskSide("cfg")}
      <div class="dmain3">
        <div class="dtop3"><div class="grow"><div class="eyebrow">Studio Exemplo · cada mudança salva sozinha</div><h1>Configurações</h1></div></div>
        <div class="dscroll3"><div class="cfg3">
          <div class="tile cfgc3"><h3>${ic("home", 17, 2)}Salão</h3>
            ${row("Nome", "aparece na vitrine e nas mensagens", `<input class="in3" value="Studio Exemplo">`)}
            ${row("Endereço", "", `<input class="in3" value="Rua Exemplo, 100 · Blumenau">`)}
            ${row("WhatsApp do salão", "", `<input class="in3" value="(47) 3333-1200">`)}
            ${row("Destaques da vitrine", "", `<div class="chips3">${["Estacionamento", "Ar-condicionado", "Wi-Fi", "Café"].map((x, i) => `<span class="chip ${i < 2 ? "on" : ""}">${x}</span>`).join("")}</div>`)}</div>
          <div class="tile cfgc3"><h3>${ic("clock", 17, 2)}Horário de funcionamento</h3>
            ${S.cd.days.map(([d, on, a, b], i) => `<div class="hr3 ${on ? "" : "off"}"><button class="toggle3" role="switch" aria-checked="${on}" data-act="cd-day" data-v="${i}" aria-label="${d} aberto"></button><b>${d}</b>${on ? `<input class="in3 sm" value="${a}"><span>às</span><input class="in3 sm" value="${b}">` : `<span class="t-s">fechado</span>`}</div>`).join("")}
            <button class="linkbtn3" data-act="toast" data-msg="Adicionar dia fechado: feriado, folga coletiva ou evento">+ Adicionar dia fechado ou feriado</button></div>
          <div class="tile cfgc3"><h3>${ic("cal", 17, 2)}Agenda online</h3>
            ${row("Link do salão", "fechou.app/studio-exemplo", `<button class="pbtn sm soft" data-act="toast" data-msg="Link copiado">${ic("link", 14, 2)}Copiar</button>`)}
            ${row("Até quantos dias à frente", "a cliente pode reservar", sel("jan", [["30", "30 dias"], ["60", "60 dias"], ["90", "90 dias"]]))}
            ${row("Antecedência mínima", "para reservar pelo link", sel("ant", [["0", "Nenhuma"], ["2h", "2 h"], ["1d", "1 dia"]]))}
            ${row("Cancelar ou remarcar pelo link", "até quanto tempo antes", sel("canc", [["2h", "2 h"], ["24h", "24 h"], ["48h", "48 h"]]))}
            ${row("Intervalo dos horários", "", sel("enc", [["15", "15 min"], ["30", "30 min"]]))}</div>
          <div class="tile cfgc3"><h3>${ic("send", 17, 2)}Clientes e mensagens</h3>
            ${row("Ritmo padrão de volta", "para quem tem menos de 2 visitas", sel("ritmo", [["30", "30 dias"], ["45", "45 dias"], ["60", "60 dias"], ["90", "90 dias"]]))}
            ${row("Intervalo entre promoções", "a mesma cliente não recebe antes disso", sel("trava", [["7", "7 dias"], ["15", "15 dias"], ["30", "30 dias"]]))}
            ${row("WhatsApp", "sem integração · envios de 1 clique", `<button class="pbtn sm soft" data-act="toast" data-msg="Conectar: n8n, Evolution API, Z-API ou WhatsApp Cloud API">Conectar</button>`)}
            ${row("E-mail", "depende do provedor de e-mail", `<span class="tag wait">Em breve</span>`)}</div>
          <div class="tile cfgc3"><h3>${ic("coins", 17, 2)}Dinheiro</h3>
            ${row("Troco inicial do caixa", "dinheiro que fica na gaveta", `<input class="in3 sm" value="R$ ${c.troco},00">`)}
            ${row("Formas de pagamento", "", `<div class="chips3">${["Pix", "Débito", "Crédito", "Dinheiro"].map(x => `<span class="chip on">${x}</span>`).join("")}</div>`)}
            ${row("Fuso horário", "horário da agenda e das mensagens", `<span class="t-s">São Paulo (UTC−3)</span>`)}</div>
        </div></div>
      </div>
    </div>`;
  }
  SCREENS["desk:cfg"] = Cfg;
  INFO["desk:cfg"] = "Ajustes em cartões, cada mudança salva sozinha. Reúne o que as outras telas usam: horário de funcionamento, janela e regras do link de agendamento, ritmo padrão e trava de promoções, troco do caixa e fuso.";
})();
