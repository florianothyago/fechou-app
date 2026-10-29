// Fechou · lab v3 — reserva pública focada em conversão (Espaço D'elas, salão do MVP).
// Vitrine com fotos → folha com galeria → "Combina com" (adicionais da mesma profissional, só depois de escolher)
// → Com quem? → Quando? → Seus dados → Confirmada + "Aproveite a ida" (segunda reserva já preenchida).
// Preços, durações e funções das profissionais são exemplos. Fotos do Instagram só no servidor local (img-ig/, fora do git).
(() => {
  const { S, ic, amt, brl, toast, render, SCREENS, ACTS, SHEETS, INFO, SIMS, RESETS } = window.F3;
  const { dayLbl, wdOf, wkOf, acts, Picker } = F3.cal;
  const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const SALON = { name: "Espaço D'elas", initials: "ED", where: "Itoupava Central · Blumenau", ig: "4,6 mil seguidoras no Instagram" };
  const PROS = { debora: ["Débora", "Unhas e podal"], luciana: ["Luciana", "Manicure"], grazi: ["Grazi", "Cabelo e cachos"], patricia: ["Patricia", "Cílios e sobrancelha"], bruna: ["Bruna", "Massoterapia"] };
  const CATS = [["todos", "Todos"], ["unhas", "Unhas"], ["cabelo", "Cabelo"], ["cilios", "Cílios"], ["sobrancelha", "Sobrancelha"], ["estetica", "Estética"]];
  const CICON = { unhas: "spark", cabelo: "scissors", cilios: "eye", sobrancelha: "eye", estetica: "hand" };
  // img: índices das fotos baixadas por categoria (img-ig/<cat>-N.jpg); sem foto, o cartão usa o gradiente da categoria
  const SVC = [
    { id: "gel", c: "unhas", n: "Esmaltação em gel", p: 90, m: 90, pros: ["debora", "luciana"], img: [1, 2, 3], pop: true, next: "Hoje 16:15", d: "Brilho e duração de até 3 semanas, com preparo da cutícula e estruturação.", add: [["Francesinha ou decoração", 15, 10, "unhas", 4], ["Spa das mãos", 25, 15, "unhas", 2]] },
    { id: "mani", c: "unhas", n: "Manicure tradicional", p: 40, m: 45, pros: ["luciana", "debora"], img: [2, 1], next: "Hoje 14:15", d: "Cutilagem caprichada e esmaltação clássica.", add: [["Pedicure", 45, 45, "unhas", 6], ["Esmaltação em gel no lugar da comum", 50, 30, "unhas", 1]] },
    { id: "podal", c: "unhas", n: "Podal russo", p: 120, m: 90, pros: ["debora"], img: [7, 6, 5], next: "Amanhã 09:00", d: "Embelezamento dos pés com técnica russa, acabamento impecável.", add: [["Esfoliação e hidratação dos pés", 30, 20, "unhas", 6]] },
    { id: "corte", c: "cabelo", n: "Corte feminino", p: 90, m: 60, pros: ["grazi"], img: [2, 3], pop: true, next: "Hoje 16:30", d: "Corte pensado para o seu tipo de fio, com finalização.", add: [["Hidratação com ozônio", 60, 40, "cabelo", 4], ["Escova modelada", 40, 30, "cabelo", 9]] },
    { id: "ozonio", c: "cabelo", n: "Hidratação com ozônio", p: 120, m: 60, pros: ["grazi"], img: [4, 10], next: "Amanhã 10:30", d: "Tratamento que devolve brilho e maciez, indicado para loiros e fios sensibilizados.", add: [["Escova modelada", 40, 30, "cabelo", 9], ["Corte das pontas", 50, 20, "cabelo", 2]] },
    { id: "loiro", c: "cabelo", n: "Mechas e loiro", p: 450, m: 240, pros: ["grazi"], img: [1, 5, 7], from: true, next: "Sex 09:00", d: "Loiro iluminado respeitando a saúde dos fios. Valor final depende do comprimento.", add: [["Tratamento pós-química", 80, 30, "cabelo", 4], ["Corte", 70, 40, "cabelo", 2]] },
    { id: "cachos", c: "cabelo", n: "Tratamento para cachos", p: 150, m: 90, pros: ["grazi"], img: [6], next: "Qui 14:00", d: "Limpeza, nutrição e finalização para cachos definidos.", add: [["Corte em cachos", 70, 40, "cabelo", 6]] },
    { id: "fioafio", c: "cilios", n: "Extensão fio a fio", p: 160, m: 120, pros: ["patricia"], img: [1, 3], pop: true, next: "Amanhã 13:30", d: "Efeito natural, aplicado fio a fio. Manutenção a cada 15 a 20 dias.", add: [["Design de sobrancelha", 40, 30, "sobrancelha", 1]] },
    { id: "lifting", c: "cilios", n: "Lash lifting", p: 120, m: 60, pros: ["patricia"], img: [2, 1], next: "Hoje 17:00", d: "Curvatura nos seus próprios cílios, sem extensão.", add: [["Brow lamination", 90, 50, "sobrancelha", 4]] },
    { id: "brow", c: "sobrancelha", n: "Brow lamination", p: 110, m: 60, pros: ["patricia"], img: [4, 1], next: "Amanhã 15:00", d: "Fios alinhados e preenchidos por até 6 semanas.", add: [["Henna", 20, 15, "sobrancelha", 2], ["Lash lifting", 90, 50, "cilios", 2]] },
    { id: "henna", c: "sobrancelha", n: "Design com henna", p: 50, m: 40, pros: ["patricia"], img: [2, 3], next: "Hoje 16:15", d: "Desenho personalizado e preenchimento com henna.", add: [["Buço com linha", 15, 10, "sobrancelha", 3]] },
    { id: "drenagem", c: "estetica", n: "Drenagem linfática", p: 130, m: 60, pros: ["bruna"], img: [1], next: "Amanhã 08:00", d: "Reduz inchaço e ajuda na recuperação pós-cirúrgica.", add: [["Pacote de 5 sessões (pagamento no salão)", 0, 0, "estetica", 1]] },
    { id: "relax", c: "estetica", n: "Massagem relaxante", p: 120, m: 60, pros: ["bruna"], img: [2], next: "Hoje 18:00", d: "Uma hora só sua, para soltar a tensão do dia.", add: [["Escalda-pés", 30, 15, "estetica", 2]] }
  ];

  // foto real (local) ou capa gerada com o ícone da categoria
  const photo = (cat, i, cls = "") => {
    const grad = `linear-gradient(160deg, ${{ unhas: "#F6C6C3,#E9A3B4", cabelo: "#E8D2B8,#C9A27E", cilios: "#D9CBF6,#B5A2E8", sobrancelha: "#E6D5CC,#C7A99A", estetica: "#CFE8DD,#9CCBB6" }[cat]})`;
    return `<span class="ph ${cls}" style="background:${grad}">${LOCAL ? `<img src="img-ig/${cat}-${i}.jpg" alt="" loading="lazy" onerror="this.remove()">` : ""}<i>${ic(CICON[cat], 30, 1.6)}</i></span>`;
  };
  const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`;
  const init = () => ({ step: 0, cat: "todos", svc: null, adds: [], pro: null, day: 1, slot: null, cv: "week", wk: -3, cm: 0, name: "", tel: "", origem: null, pf: { dia: "", mes: "", email: "", care: [], txt: "", ok: false, saved: false }, taken: false, busy: false, gone: [], sheet: "info", gi: 0, second: null });
  S.ck = init();
  acts("ck", () => S.ck);
  RESETS.push(() => { S.ck = init(); });
  SIMS["cli:reserva"] = [
    ["ok", "Reserva normal", 620, "Cliente nova vinda do Instagram: vê o trabalho, o preço e o próximo horário antes de qualquer cadastro. Os adicionais só aparecem depois de escolher o serviço."],
    ["taken", "Horário ocupado no caminho", 620, "Outra pessoa reservou o mesmo horário segundos antes. O app avisa, risca o horário e mantém tudo que ela já escolheu e preencheu."]
  ];
  INFO["cli:reserva"] = "Conversão: foto + preço + próximo horário no cartão; adicionais com foto só depois de escolher (mesma profissional, mesmo atendimento); barra fixa com o total; e, depois de confirmar, sugestão de outra categoria como segunda reserva. Quando: um calendário só (semana, expande para o mês), ponto de disponibilidade por dia e atalho para o próximo horário livre; agenda aberta por 60 dias.";
  const sv = () => SVC.find(s => s.id === S.ck.svc);
  const addsOf = () => sv() ? sv().add.filter((_, i) => S.ck.adds.includes(i)) : [];
  const total = () => sv() ? sv().p + addsOf().reduce((t, a) => t + a[1], 0) : 0;
  const mins = () => sv() ? sv().m + addsOf().reduce((t, a) => t + a[2], 0) : 0;
  const proName = () => S.ck.pro === "any" ? "Sem preferência" : PROS[S.ck.pro]?.[0];
  const go = step => { S.ck.step = step; S.sheet = null; S.fresh = true; render(); };

  ACTS["ck-cat"] = (t, { v }) => { S.ck.cat = v; render(); };
  ACTS["ck-open"] = (t, { v }) => { if (S.ck.svc !== v) { S.ck.adds = []; } S.ck.view = v; S.ck.sheet = S.ck.svc === v ? "add" : "info"; S.ck.gi = 0; S.sheet = "ck"; render(); };
  ACTS["ck-pick"] = () => { S.ck.svc = S.ck.view; S.ck.adds = []; const s = sv(); S.ck.sheet = s.add.length ? "add" : "done"; if (!s.add.length) { S.sheet = null; } render(); };
  ACTS["ck-add"] = (t, { i }) => { const k = +i, a = S.ck.adds; S.ck.adds = a.includes(k) ? a.filter(x => x !== k) : [...a, k]; render(); };
  ACTS["ck-sheet-ok"] = () => { S.sheet = null; render(); };
  ACTS["ck-clear"] = () => { S.ck.svc = null; S.ck.adds = []; render(); };
  ACTS["ck-start"] = () => { const s = sv(); S.ck.pro = s.pros.length === 1 ? s.pros[0] : null; go(s.pros.length === 1 ? 2 : 1); };
  ACTS["ck-back"] = () => go(S.ck.step === 2 && sv().pros.length === 1 ? 0 : Math.max(0, S.ck.step - 1));
  ACTS["ck-pro"] = (t, { v }) => { S.ck.pro = v; render(); setTimeout(() => go(2), 220); };
  ACTS["ck-next"] = () => go(3);
  // campos opcionais: guarda o que foi digitado antes de redesenhar
  const keep = () => { const v = id => document.getElementById(id)?.value; const c = S.ck;
    if (v("ckname") != null) { c.name = v("ckname"); c.tel = v("cktel"); }
    if (v("pfemail") != null) Object.assign(c.pf, { dia: v("pfdia"), mes: v("pfmes"), email: v("pfemail"), txt: v("pftxt"), ok: !!document.getElementById("pfok")?.checked }); };
  const ORIG = ["Instagram", "Indicação", "Google", "Passei na frente", "Outro"];
  const CARE = ["Alergia a henna", "Alergia a esmalte ou acetona", "Química recente", "Gestante", "Pele sensível", "Couro cabeludo sensível"];
  ACTS["ck-orig"] = (t, { v }) => { keep(); S.ck.origem = S.ck.origem === v ? null : v; render(); };
  ACTS["ck-pf"] = () => { S.sheet = "ck-perfil"; render(); };
  ACTS["ck-care"] = (t, { v }) => { keep(); const a = S.ck.pf.care; S.ck.pf.care = a.includes(v) ? a.filter(x => x !== v) : [...a, v]; render(); };
  ACTS["ck-pfok"] = () => { keep(); render(); };
  ACTS["ck-pf-save"] = () => { keep(); S.ck.pf.saved = true; S.sheet = null; render(); toast("Perfil salvo. O salão já vê seus cuidados na ficha."); };
  SHEETS["ck-perfil"] = () => {
    const p = S.ck.pf, health = p.care.length > 0 || (p.txt || "").trim();
    return `<h3>Complete seu perfil</h3><p>Leva 30 segundos. Tudo é opcional.</p>
      <div class="field3"><span>Aniversário</span><div style="display:flex;gap:8px"><input id="pfdia" inputmode="numeric" maxlength="2" placeholder="Dia" value="${p.dia}" style="width:90px"><input id="pfmes" inputmode="numeric" maxlength="2" placeholder="Mês" value="${p.mes}" style="width:90px"></div><small>Para lembrarmos do seu dia. Não pedimos o ano.</small></div>
      <label class="field3"><span>E-mail</span><input id="pfemail" type="email" autocomplete="email" placeholder="voce@email.com" value="${p.email}"><small>Para receber a confirmação e o recibo também por e-mail.</small></label>
      <div class="field3"><span>Algum cuidado que devemos saber?</span><div class="chips3">${CARE.map(o => `<button class="tile" data-act="ck-care" data-v="${o}" aria-pressed="${p.care.includes(o)}">${o}</button>`).join("")}</div>
        <textarea id="pftxt" class="ta3" rows="2" placeholder="Outro cuidado ou preferência">${p.txt}</textarea></div>
      ${health ? `<label class="check3"><input type="checkbox" id="pfok" data-act="ck-pfok" ${p.ok ? "checked" : ""}><span>Autorizo o ${SALON.name} a guardar essas informações de saúde só para cuidar do meu atendimento. Posso pedir para apagar quando quiser.</span></label>` : ""}
      <button class="pbtn purple" style="width:100%;margin-top:14px" data-act="ck-pf-save" ${health && !p.ok ? "disabled" : ""}>${health && !p.ok ? "Marque a autorização acima" : "Salvar perfil"}</button>`;
  };
  ACTS["ck-confirm"] = () => {
    const c = S.ck;
    c.name = document.getElementById("ckname")?.value || c.name; c.tel = document.getElementById("cktel")?.value || c.tel;
    if (!c.name.trim() || c.tel.replace(/\D/g, "").length < 10) { toast("Preencha nome e WhatsApp com DDD"); return; }
    c.busy = true; render();
    setTimeout(() => {
      c.busy = false;
      if (F3.getSim("cli:reserva") === "taken" && !c.taken) { c.taken = true; c.gone.push(c.day + c.slot); c.slot = null; go(2); return; }
      go(4);
    }, 1000);
  };
  // "Aproveite a ida": segunda reserva com nome, WhatsApp e dia já preenchidos
  ACTS["ck-second"] = (t, { v }) => { const keep = { name: S.ck.name, tel: S.ck.tel, day: S.ck.day, wk: wkOf(S.ck.day) }; S.ck = { ...init(), ...keep, svc: v, second: true }; const s = sv(); S.ck.pro = s.pros[0]; go(2); };
  ACTS["ck-again"] = () => { S.ck = init(); S.fresh = true; render(); };
  ACTS["ck-gal"] = (t, { v }) => { S.ck.gi = +v; const g = document.querySelector(".gal"); if (g) g.scrollTo({ left: g.clientWidth * +v, behavior: "smooth" }); document.querySelectorAll(".gdots i").forEach((d, k) => d.classList.toggle("on", k === +v)); };

  // folha do serviço: galeria → escolher → "Combina com"
  SHEETS["ck"] = () => {
    const s = SVC.find(x => x.id === S.ck.view), c = S.ck;
    if (c.sheet === "add" && c.svc === s.id) {
      return `<div class="addh">${photo(s.c, s.img[0], "sq")}<div><span class="tag ok">${ic("check", 12, 2.4)}Escolhido</span><b>${s.n}</b><span class="s">${dur(s.m)} · ${brl(s.p)}</span></div></div>
        <div class="sh" style="margin-top:16px"><h2>Combina com ${s.n.split(" ")[0].toLowerCase() === "extensão" ? "a extensão" : s.n.toLowerCase()}</h2></div>
        <div class="t-s" style="margin:-6px 2px 10px">Feito pela mesma profissional, no mesmo horário</div>
        <div class="tile grp">${s.add.map(([n, p, m, cat, img], i) => `<div class="gr" data-act="ck-add" data-i="${i}" role="checkbox" aria-checked="${c.adds.includes(i)}" tabindex="0" style="cursor:pointer">${photo(cat, img, "thumb")}<div class="grow"><b>${n}</b><span class="s">${p ? `+ ${brl(p)}` : "consulte no salão"}${m ? ` · +${dur(m)}` : ""}</span></div><span class="addb ${c.adds.includes(i) ? "on" : ""}">${ic(c.adds.includes(i) ? "check" : "plus", 16, 2.6)}</span></div>`).join("")}</div>
        <button class="pbtn coral" style="width:100%;margin-top:16px" data-act="ck-sheet-ok">Continuar · ${brl(total())}</button>
        <div class="t-s" style="text-align:center;margin-top:8px">${dur(mins())} no total</div>`;
    }
    return `<div class="galw"><div class="gal" onscroll="const k=Math.round(this.scrollLeft/this.clientWidth);document.querySelectorAll('.gdots i').forEach((d,j)=>d.classList.toggle('on',j===k))">${s.img.map(i => photo(s.c, i, "big")).join("")}</div>
        ${s.img.length > 1 ? `<div class="gdots">${s.img.map((_, k) => `<i class="${k === 0 ? "on" : ""}" data-act="ck-gal" data-v="${k}"></i>`).join("")}</div>` : ""}
        ${s.pop ? `<span class="badge3">${ic("spark", 12, 2.2)}Mais pedido</span>` : ""}</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-top:14px"><div><h3>${s.n}</h3><div class="t-s" style="margin-top:2px">${dur(s.m)} · ${s.pros.map(p => PROS[p][0]).join(" ou ")}</div></div><div style="text-align:right;flex:none"><div style="font-size:24px">${amt(s.p)}</div>${s.from ? `<div class="t-s">a partir de</div>` : ""}</div></div>
      <p style="margin:10px 0 12px">${s.d}</p>
      <div class="ban" style="margin:0 0 14px"><span class="bi" style="background:rgba(46,158,106,.14);color:var(--green)">${ic("clock", 17, 2)}</span><div class="grow"><b>Próximo horário: ${s.next}</b><span class="s">Sem criar conta · confirmação na hora</span></div></div>
      <button class="pbtn coral" style="width:100%" data-act="ck-pick">${c.svc === s.id ? "Ver adicionais" : `Escolher ${s.n.toLowerCase()}`}</button>`;
  };

  const Top = (n, title) => `<div class="bar3"><button class="cbtn" data-act="ck-back" aria-label="Voltar">${ic("chevR", 20, 2).replace("<svg", `<svg style="transform:rotate(180deg)"`)}</button><div class="prog3">${[1, 2, 3].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div><span style="font-size:12px;color:var(--ink-3);width:42px;text-align:right">${n} de 3</span></div><div class="ptitle">${title}</div>`;
  const Summary = () => { const s = sv(); return `<div class="tile grp"><div class="gr">${photo(s.c, s.img[0], "thumb")}<div class="grow"><b>${s.n}</b><span class="s">${addsOf().length ? "+ " + addsOf().map(a => a[0]).join(", ") : dur(s.m)}</span></div></div>${[["user", proName(), S.ck.pro === "any" ? "a primeira livre" : PROS[S.ck.pro]?.[1] || ""], ["cal", `${dayLbl(S.ck.day)} · ${S.ck.slot || "—"}`, `${dur(mins())} · horário de Brasília`]].map(([i, b, sub]) => `<div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic(i, 17, 2)}</span><div class="grow"><b>${b}</b><span class="s">${sub}</span></div></div>`).join("")}<div class="gr"><div class="grow"><b>Total</b><span class="s">pago no salão</span></div><span class="val">${brl(total())}</span></div></div>`; };

  function Reserva() {
    const c = S.ck, s = sv();
    if (c.step === 0) {
      const list = SVC.filter(x => c.cat === "todos" || x.c === c.cat);
      return `
        <div class="tile gl cover3"><div style="display:flex;align-items:center;gap:14px"><div class="logo">${SALON.initials}</div><div><h1 style="margin:0">${SALON.name}</h1><div style="font-size:12.5px;opacity:.92">${SALON.where}</div></div></div>
          <div class="gpills"><span class="gpill">${ic("clock", 13, 2)}Aberto até 19h</span><span class="gpill">${ic("home", 13, 2)}Estacionamento</span><span class="gpill">${ic("sun", 13, 2)}Ar-condicionado</span></div>
          <div style="font-size:12px;opacity:.9;margin-top:10px">${ic("users", 13, 2)} ${SALON.ig}</div></div>
        <div class="today3"><span>${ic("bolt", 14, 2.2)}Hoje ainda tem</span>${["14:15", "16:15", "16:30", "17:00"].map(h => `<b>${h}</b>`).join("")}</div>
        <div class="cats3" role="group" aria-label="Categorias">${CATS.map(([k, l]) => `<button class="${c.cat === k ? "" : "tile"}" data-act="ck-cat" data-v="${k}" aria-pressed="${c.cat === k}">${l}</button>`).join("")}</div>
        <div class="vit">${list.map(x => `<button class="vcard ${c.svc === x.id ? "sel" : ""}" data-act="ck-open" data-v="${x.id}" aria-label="${x.n}, ${brl(x.p)}">${photo(x.c, x.img[0])}${x.pop ? `<span class="badge3">${ic("spark", 11, 2.2)}Mais pedido</span>` : ""}<span class="avail">${x.next}</span>${c.svc === x.id ? `<span class="selk">${ic("check", 14, 3)}</span>` : ""}<span class="vinfo"><b>${x.n}</b><span>${x.from ? "a partir de " : ""}${brl(x.p).replace(",00", "")} · ${dur(x.m)}</span></span></button>`).join("")}</div>`;
    }
    if (c.step === 1) return `${Top(1, "Com quem?")}<div class="psub">${s.n} · ${dur(mins())}</div>
      <div class="tile grp" style="margin-top:14px">
        <div class="gr" data-act="ck-pro" data-v="any" role="radio" aria-checked="${c.pro === "any"}" tabindex="0" style="cursor:pointer"><span class="bi" style="background:var(--purple-50);color:var(--purple-d);width:44px;height:44px">${ic("spark", 19, 2)}</span><div class="grow"><b>Sem preferência</b><span class="s">o primeiro horário livre entre elas</span></div><span class="chev">${ic("chevR", 18)}</span></div>
        ${s.pros.map(id => `<div class="gr" data-act="ck-pro" data-v="${id}" role="radio" aria-checked="${c.pro === id}" tabindex="0" style="cursor:pointer">${F3.av(PROS[id][0], 44)}<div class="grow"><b>${PROS[id][0]}</b><span class="s">${PROS[id][1]} · próximo: ${s.next.toLowerCase()}</span></div><span class="chev">${ic("chevR", 18)}</span></div>`).join("")}
      </div>`;
    if (c.step === 2) {
      return `${Top(2, "Quando?")}<div class="psub">${s.n} com ${proName()} · ${dur(mins())}</div>
        ${c.second ? `<div class="ban"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("spark", 17, 2)}</span><div class="grow"><b>Segunda reserva no mesmo dia</b><span class="s">Seu nome e WhatsApp já estão preenchidos</span></div></div>` : ""}
        ${c.taken ? `<div class="ban"><span class="bi">${ic("alert", 18, 2)}</span><div class="grow"><b>Esse horário acabou de ser reservado</b><span class="s">Alguém confirmou segundos antes. O que você escolheu continua salvo.</span></div></div>` : ""}
        ${Picker(c, "ck")}`;
    }
    if (c.step === 3) return `${Top(3, "Seus dados")}<div class="psub">Sem criar conta</div>
      <div style="margin-top:14px">${Summary()}</div>
      <label class="field3"><span>Nome</span><input id="ckname" autocomplete="name" placeholder="Como podemos te chamar" value="${c.name}"></label>
      <label class="field3"><span>WhatsApp</span><input id="cktel" inputmode="tel" autocomplete="tel" placeholder="(47) 90000-0000" value="${c.tel}"><small>Usado só para falar sobre esta reserva.</small></label>
      <div class="field3"><span>Como conheceu o salão? <em style="font-style:normal;color:var(--ink-3);font-weight:400">opcional</em></span><div class="chips3">${ORIG.map(o => `<button class="tile" data-act="ck-orig" data-v="${o}" aria-pressed="${c.origem === o}">${o}</button>`).join("")}</div></div>`;
    // confirmada + "Aproveite a ida" (outra categoria, segunda reserva)
    const cross = SVC.filter(x => x.c !== s.c && x.pop).slice(0, 2);
    return `
      <div class="done3"><div class="mark3"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div><h2>Reserva confirmada</h2><div class="psub">Te esperamos, ${c.name.split(" ")[0] || "até lá"}!</div></div>
      <div class="confetti">${Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#907AD6", "#F28482", "#F3C9A0", "#C9B8F2"][i % 4]};animation-delay:${(i % 7) * 60}ms"></i>`).join("")}</div>
      <div style="margin-top:20px">${Summary()}</div>
      <div class="tile gl" style="margin-top:12px;padding:16px"><div class="t-h"><span class="lbl" style="font-size:13px;font-weight:500">Guarde este link</span>${ic("link", 18, 2)}</div><div style="font-size:16px;font-weight:600;margin-top:10px">fechou.app/r/8F3K2</div><div class="t-s" style="margin-top:2px">Para remarcar ou cancelar sem precisar ligar</div><div class="gpills"><button class="gpill" data-act="toast" data-msg="Link copiado">${ic("link", 13, 2)}Copiar</button><button class="gpill" data-act="toast" data-msg="Arquivo de calendário (.ics) baixado">${ic("calplus", 13, 2)}Pôr na agenda</button></div></div>
      ${c.pf.saved ? `<div class="ban ok"><span class="bi">${ic("check", 18, 2.2)}</span><div class="grow"><b>Perfil completo</b><span class="s">${[c.pf.dia && c.pf.mes ? `aniversário ${c.pf.dia}/${c.pf.mes}` : "", c.pf.email ? "e-mail" : "", c.pf.care.length ? `${c.pf.care.length} cuidado${c.pf.care.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ") || "salvo"}</span></div></div>`
        : `<div class="tile" style="margin-top:12px;display:flex;gap:12px;align-items:center"><span class="icirc" style="color:var(--purple-d)">${ic("user", 18)}</span><div class="grow" style="flex:1"><b style="font-size:14px">Complete seu perfil</b><div class="t-s">Aniversário, e-mail e cuidados · 30 segundos</div></div><button class="pbtn sm purple" data-act="ck-pf">Completar</button></div>`}
      ${c.second ? "" : `<div class="sh"><h2>Aproveite a ida</h2><span style="font-size:12px;color:var(--ink-3)">no mesmo dia</span></div>
      <div class="vit">${cross.map(x => `<button class="vcard" data-act="ck-second" data-v="${x.id}">${photo(x.c, x.img[0])}<span class="avail">${wdOf(c.day)} depois do seu</span><span class="vinfo"><b>${x.n}</b><span>${brl(x.p).replace(",00", "")} · com ${PROS[x.pros[0]][0]}</span></span></button>`).join("")}</div>`}`;
  }
  Reserva.foot = () => {
    const c = S.ck, s = sv();
    if (c.step === 0) return s ? `<div class="foot3 cart3"><button class="cx" data-act="ck-clear" aria-label="Remover">${ic("x", 14, 2.4)}</button>${photo(s.c, s.img[0], "thumb")}<div class="tot" style="flex:1;min-width:0"><small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.n}${addsOf().length ? ` + ${addsOf().length}` : ""} · ${dur(mins())}</small>${amt(total())}</div><button class="pbtn coral" style="flex:none;padding:0 18px" data-act="ck-start">Escolher horário</button></div>` : "";
    if (c.step === 2) return `<div class="foot3"><button class="pbtn coral" data-act="ck-next" ${c.slot ? "" : "disabled"}>${c.slot ? `Continuar · ${dayLbl(c.day)} · ${c.slot}` : "Escolha um horário"}</button></div>`;
    if (c.step === 3) return `<div class="foot3"><div class="tot"><small>Total</small>${amt(total())}</div><button class="pbtn coral" data-act="ck-confirm" ${c.busy ? "disabled" : ""}>${c.busy ? `<span class="spin"></span>` : "Confirmar reserva"}</button></div>`;
    if (c.step === 4) return `<div class="foot3"><button class="pbtn soft" data-act="ck-again">Voltar à vitrine</button></div>`;
    return "";
  };
  SCREENS["cli:reserva"] = Reserva;
})();
