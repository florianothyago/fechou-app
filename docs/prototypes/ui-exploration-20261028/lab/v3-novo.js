// Fechou · lab v3 — "Marcar horário" pela profissional (na própria agenda, BR-AGE-012) e pela gestora (qualquer profissional).
// Uma tela só: cliente → serviço → quando (mesmo calendário da reserva pública). Abre pelo Início ou por um horário livre da Agenda.
(() => {
  const { D, S, ic, av, brl, first, toast, render, showUT, SCREENS, ACTS, INFO, RESETS } = window.F3;
  const { dayLbl, st0, acts, Picker } = F3.cal;
  // serviços de exemplo por profissional: [nome, preço, minutos]
  const SV = {
    bruna: [["Corte", 80, 45], ["Escova", 60, 45], ["Coloração", 170, 90], ["Hidratação", 30, 30]],
    camila: [["Manicure", 40, 45], ["Pedicure", 45, 45], ["Esmaltação em gel", 90, 90]],
    dani: [["Progressiva", 250, 180], ["Botox capilar", 180, 120]]
  };
  F3.SV = SV;
  const TEL = ["(47) 99812-4410", "(47) 98877-1203", "(47) 99135-6672", "(47) 98450-9921", "(47) 99601-3348", "(47) 99277-5540"];
  const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`;

  ACTS["nv-open"] = (t, d = {}) => {
    const who = S.view === "pro" ? "bruna" : d.p || "bruna";
    S.nv = { ...st0(d.t ? 0 : 1), who, cli: null, newc: false, name: "", tel: "", svc: null, busy: false, extra: d.t ? [d.t] : [] };
    if (d.t) S.nv.slot = d.t;
    S.over[S.view] = "novo"; S.sheet = null; S.fresh = true; render();
  };
  RESETS.push(() => { S.nv = null; });
  acts("nv", () => S.nv);
  // guarda o que foi digitado antes de redesenhar
  const keep = () => { const n = document.getElementById("nvname"); if (n) { S.nv.name = n.value; S.nv.tel = document.getElementById("nvtel").value; } };
  ACTS["nv-back"] = () => { S.over[S.view] = null; S.fresh = true; render(); };
  ACTS["nv-cli"] = (t, { v }) => { keep(); Object.assign(S.nv, { cli: v, newc: false }); render(); };
  ACTS["nv-new"] = () => { Object.assign(S.nv, { cli: null, newc: true }); render(); setTimeout(() => document.getElementById("nvname")?.focus(), 50); };
  ACTS["nv-swap"] = () => { keep(); Object.assign(S.nv, { cli: null, newc: false }); render(); };
  ACTS["nv-who"] = (t, { v }) => { keep(); Object.assign(S.nv, { who: v, svc: null }); render(); };
  ACTS["nv-svc"] = (t, { v }) => { keep(); S.nv.svc = +v; render(); };
  // busca filtra a lista sem redesenhar, para não perder o foco do campo
  F3.nvFilter = q => { const k = q.trim().toLowerCase().replace(/\D/g, "") || q.trim().toLowerCase();
    document.querySelectorAll("[data-nvrow]").forEach((r, i) => { r.style.display = (k ? r.dataset.nvrow.includes(k) : i < 4) ? "" : "none"; }); };

  const cliName = () => S.nv.cli || S.nv.name.trim();
  const ready = () => { const c = S.nv; return (c.cli || (c.name.trim() && c.tel.replace(/\D/g, "").length >= 10)) && c.svc !== null && c.slot; };
  ACTS["nv-ok"] = () => {
    keep(); const c = S.nv;
    if (!ready()) { toast(c.newc ? "Preencha nome e WhatsApp com DDD" : "Escolha cliente, serviço e horário"); return; }
    c.busy = true; render();
    setTimeout(() => {
      const msg = `${first(cliName())} marcada · ${dayLbl(c.day)}, ${c.slot}`;
      S.over[S.view] = null; S.fresh = true;
      showUT(msg, () => toast("Horário desmarcado"));
      render();
      toast("Ela recebe a confirmação no WhatsApp");
    }, 800);
  };

  function Novo() {
    const c = S.nv, gm = S.view === "gm", list = SV[c.who], s = c.svc !== null ? list[c.svc] : null;
    const back = `<button class="cbtn" data-act="nv-back" aria-label="Voltar">${ic("chevR", 20, 2).replace("<svg", `<svg style="transform:rotate(180deg)"`)}</button>`;
    const cliBlock = c.cli
      ? `<div class="tile grp"><div class="gr">${av(c.cli, 40)}<div class="grow"><b>${c.cli}</b><span class="s">${D.clients.find(x => x.n === c.cli)?.visits || 0} visitas · última ${D.clients.find(x => x.n === c.cli)?.last || "—"}</span></div><button class="pbtn sm soft" data-act="nv-swap">Trocar</button></div></div>`
      : c.newc
        ? `<label class="field3" style="margin-top:0"><span>Nome</span><input id="nvname" autocomplete="off" placeholder="Nome da cliente" value="${c.name}"></label>
           <label class="field3"><span>WhatsApp</span><input id="nvtel" inputmode="tel" autocomplete="off" placeholder="(47) 90000-0000" value="${c.tel}"><small>Ela recebe a confirmação por aqui.</small></label>
           <button class="linkbtn3" data-act="nv-swap">Buscar cliente cadastrada</button>`
        : `<label class="tile search3" style="margin-top:0"><span>${ic("search", 17, 2)}</span><input type="search" placeholder="Buscar por nome ou WhatsApp" oninput="F3.nvFilter(this.value)" aria-label="Buscar cliente"></label>
           <div class="tile grp" style="margin-top:8px">${D.clients.map((x, i) => `<div class="gr" data-nvrow="${x.n.toLowerCase()} ${TEL[i].replace(/\D/g, "")}" data-act="nv-cli" data-v="${x.n}" role="button" tabindex="0" style="cursor:pointer;${i < 4 ? "" : "display:none"}">${av(x.n, 36)}<div class="grow"><b>${x.n}</b><span class="s">${TEL[i]} · ${x.visits} visitas</span></div><span class="chev">${ic("chevR", 16)}</span></div>`).join("")}
             <div class="gr" data-act="nv-new" role="button" tabindex="0" style="cursor:pointer"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("plus", 17, 2.2)}</span><div class="grow"><b style="color:var(--purple-d)">Nova cliente</b><span class="s">só nome e WhatsApp</span></div></div></div>`;
    return `
      <div class="bar3">${back}<div class="grow"><b>Marcar horário</b><span class="s">${gm ? "Agenda do salão" : "Na sua agenda"}</span></div></div>
      <div class="sh"><h2>Cliente</h2>${c.cli || c.newc ? "" : `<span style="font-size:12px;color:var(--ink-3)">recentes</span>`}</div>
      ${cliBlock}
      ${gm ? `<div class="sh"><h2>Com quem</h2></div><div class="pros3">${D.pros.map(p => `<button class="tile" data-act="nv-who" data-v="${p.id}" aria-pressed="${c.who === p.id}">${av(p.name, 28)}${p.name}</button>`).join("")}</div>` : ""}
      <div class="sh"><h2>Serviço</h2></div>
      <div class="chips3">${list.map(([n, p, m], i) => `<button class="tile" data-act="nv-svc" data-v="${i}" aria-pressed="${c.svc === i}">${n} · ${brl(p).replace(",00", "")}</button>`).join("")}</div>
      ${s ? `<div class="t-s" style="margin:8px 2px 0">${dur(s[2])} com ${D.pros.find(p => p.id === c.who).name}</div>` : ""}
      <div class="sh" style="margin-bottom:0"><h2>Quando</h2></div>
      ${Picker(c, "nv", c.day === 0 ? c.extra : [])}`;
  }
  Novo.foot = () => {
    const c = S.nv, ok = ready();
    return `<div class="foot3"><button class="pbtn coral" data-act="nv-ok" ${c.busy ? "disabled" : ""}>${c.busy ? `<span class="spin"></span>` : ok ? `Marcar · ${dayLbl(c.day)}, ${c.slot}` : c.slot ? `Marcar · ${c.slot}` : "Escolha o horário"}</button></div>`;
  };
  SCREENS["pro:novo"] = Novo; SCREENS["gm:novo"] = Novo;
  INFO["pro:novo"] = "A profissional marca para a cliente dela, só na própria agenda (BR-AGE-012). Uma tela: cliente (busca ou nova com nome e WhatsApp), serviço e o mesmo calendário da reserva pública.";
  INFO["gm:novo"] = "Mesma tela da profissional, com \"Com quem\" para escolher a profissional. Aberta por um horário livre da Agenda, já vem com a hora preenchida.";
})();
