// Fechou · lab v3 — primeiro acesso: a gestora cria o salão em 5 passos (computador) e a profissional aceita o convite
// (celular). Regras: BR-ONB-001 (profissional, serviço e régua para ficar operacional), BR-AUT-006/DEC-023 (convite de 48 h,
// senha própria), BR-AGE-013 (fuso), BR-COM-010 (régua soma 100%), DEC-022 (link pessoal). Dados fictícios.
(() => {
  const { S, ic, av, brl, toast, render, SCREENS, ACTS, INFO, SIMS, RESETS } = window.F3;
  const init = () => ({ step: 0, kind: "Cabelo", sv: { 0: true, 1: true, 2: true }, team: [["Bruna", "(47) 99120-3344", "Comissionada", false]], days: [false, false, true, true, true, true, true], pw: 0 });
  S.ob = init();
  RESETS.push(() => { S.ob = init(); });
  SIMS["onb:start"] = [
    ["gm", "Gestora cria o salão", 620, "Cinco passos curtos, cada um pode ficar para depois. No fim, o link do salão está pronto para a bio do Instagram."],
    ["pro", "Profissional aceita o convite", 620, "A profissional abre o link do convite no celular, entende o que vai ver (só a parte dela), cria a senha e cai no dia dela."],
    ["exp", "Convite expirado", 620, "Depois de 48 horas o link não funciona. A tela explica e leva a pedir um novo convite à gestora."]
  ];
  INFO["onb:start"] = "Primeiro acesso: gestora deixa o salão operacional (salão, horário, serviços com régua, equipe com convite, link pronto) e a profissional entra pelo convite sem a gestora criar senha por ela.";
  const sim = () => F3.getSim("onb:start") || "gm";
  ACTS["ob-step"] = (t, { v }) => { S.ob.step = Math.max(0, Math.min(4, S.ob.step + +v)); render(); };
  ACTS["ob-go"] = (t, { v }) => { S.ob.step = +v; render(); };
  ACTS["ob-kind"] = (t, { v }) => { S.ob.kind = v; S.ob.sv = { 0: true, 1: true, 2: true }; render(); };
  ACTS["ob-sv"] = (t, { v }) => { S.ob.sv[v] = !S.ob.sv[v]; render(); };
  ACTS["ob-day"] = (t, { v }) => { S.ob.days[+v] = !S.ob.days[+v]; render(); };
  ACTS["ob-add"] = () => { S.ob.team.push(["", "", "Comissionada", false]); render(); };
  ACTS["ob-inv"] = (t, { v }) => { S.ob.team[+v][3] = true; render(); toast("Convite criado · vale 48 h. Enviaria o link pelo WhatsApp dela."); };
  ACTS["ob-pw"] = () => { S.ob.pw++; render(); };

  // ---------- gestora: cria o salão ----------
  const MODELS = { Cabelo: [["Corte feminino", 80, "45 min"], ["Escova", 60, "45 min"], ["Coloração", 170, "1h30"], ["Hidratação", 60, "40 min"]], Unhas: [["Manicure", 45, "45 min"], ["Pé e mão", 70, "1h"], ["Esmaltação em gel", 90, "1h30"]], Estética: [["Design de sobrancelha", 40, "30 min"], ["Limpeza de pele", 150, "1h"], ["Drenagem linfática", 130, "1h"]], Cílios: [["Extensão fio a fio", 160, "2h"], ["Lash lifting", 120, "1h"]] };
  const STEPS = [["home", "Salão"], ["clock", "Horário"], ["scissors", "Serviços"], ["users", "Equipe"], ["link", "Link pronto"]];
  const DN = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  function Gm() {
    const o = S.ob, st = o.step;
    const body = [
      `<h2>Como se chama o salão?</h2><p>Esses dados aparecem na vitrine e nas mensagens para as clientes.</p>
        <div class="frm3"><label class="field3"><span>Nome do salão</span><input value="Studio Exemplo"></label><label class="field3"><span>WhatsApp do salão</span><input value="(47) 3333-1200"></label></div>
        <label class="field3"><span>Endereço</span><input value="Rua Exemplo, 100 · Blumenau"></label>
        <div class="t-s" style="margin-top:10px">Fuso horário: São Paulo (UTC−3). Dá para mudar em Configurações.</div>`,
      `<h2>Quando o salão abre?</h2><p>A agenda online só mostra horários dentro disso. Feriados você adiciona depois.</p>
        <div class="obd3">${DN.map((d, i) => `<button class="tile" data-act="ob-day" data-v="${i}" aria-pressed="${o.days[i]}"><b>${d}</b><span>${o.days[i] ? (i === 6 ? "08:00–15:00" : "09:00–19:00") : "fechado"}</span></button>`).join("")}</div>`,
      `<h2>O que o salão faz?</h2><p>Comece com uma lista pronta e ajuste o preço. Dá para incluir fotos e mais serviços depois.</p>
        <div class="chips3">${Object.keys(MODELS).map(k => `<button class="tile" data-act="ob-kind" data-v="${k}" aria-pressed="${o.kind === k}">${k}</button>`).join("")}</div>
        <div class="tile grp" style="margin-top:12px">${MODELS[o.kind].map(([n, p, d], i) => `<div class="gr" data-act="ob-sv" data-v="${i}" role="checkbox" aria-checked="${!!o.sv[i]}" tabindex="0" style="cursor:pointer"><span class="ck3 ${o.sv[i] ? "on" : ""}">${o.sv[i] ? ic("check", 12, 2.8) : ""}</span><div class="grow"><b>${n}</b><span class="s">${d}</span></div><input class="in3 sm" value="${brl(p)}" style="width:96px" onclick="event.stopPropagation()"></div>`).join("")}</div>
        <div class="tile" style="margin-top:12px;padding:14px"><b style="font-size:13.5px">Divisão padrão: 30% salão · 20% produto · 50% quem executa</b><div class="t-s" style="margin-top:4px">Num serviço de R$ 100: salão R$ 30, produto R$ 20, profissional R$ 50. Você ajusta em Cadastros › Réguas.</div></div>`,
      `<h2>Quem trabalha com você?</h2><p>Cada profissional recebe um convite para criar a própria senha. Você não precisa saber a senha de ninguém.</p>
        <div class="tile grp">${o.team.map(([n, t, v, inv], i) => `<div class="gr">${av(n || "?", 36)}<div class="grow" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><input class="in3" style="width:auto" placeholder="Nome" value="${n}"><input class="in3" style="width:auto" placeholder="WhatsApp" value="${t}"></div><span class="tag wait">${v}</span>${inv ? `<span class="tag conf">Convite enviado</span>` : `<button class="pbtn sm purple" data-act="ob-inv" data-v="${i}">Convidar</button>`}</div>`).join("")}
          <div class="gr" data-act="ob-add" role="button" style="cursor:pointer"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic("plus", 16, 2.2)}</span><div class="grow"><b style="color:var(--purple-d)">Adicionar profissional</b></div></div></div>
        <div class="t-s" style="margin-top:10px">Vínculo (comissionada, sublocada, assistente) e repasse você ajusta depois em Cadastros › Equipe.</div>`,
      `<h2>Pronto! Seu salão já recebe reservas</h2><p>Coloque o link na bio do Instagram e no WhatsApp do salão.</p>
        <div class="tile gl" style="padding:18px"><div class="t-l" style="margin:0;color:rgba(255,255,255,.8)">Link do salão</div><div style="font-size:22px;font-weight:600;margin-top:6px">fechou.app/studio-exemplo</div>
          <div class="gpills"><button class="gpill" data-act="toast" data-msg="Link copiado">${ic("link", 13, 2)}Copiar</button><button class="gpill" data-act="toast" data-msg="QR code baixado para imprimir no balcão">${ic("layers", 13, 2)}QR code para o balcão</button><button class="gpill" data-act="view" data-v="cli">${ic("eye", 13, 2)}Ver como cliente</button></div></div>
        <div class="t-l" style="margin:18px 2px 8px">Próximos passos (quando der)</div>
        <div class="tile grp">${[["eye", "Adicionar fotos aos serviços", "serviço com foto vende mais na vitrine"], ["wa", "Conectar o WhatsApp", "para confirmações e lembretes saírem sozinhos"], ["calplus", "Fazer uma reserva de teste", "veja o que a cliente recebe"]].map(([i, b, s]) => `<div class="gr"><span class="bi" style="background:var(--fill);color:var(--ink-2)">${ic(i, 16, 2)}</span><div class="grow"><b>${b}</b><span class="s">${s}</span></div><span class="chev">${ic("chevR", 16)}</span></div>`).join("")}</div>`
    ][st];
    return `<div class="desk3 ob3"><aside class="obs3"><div class="brand3 on"><i>F</i>Fechou</div><div class="t-s" style="margin:4px 4px 16px">Vamos deixar seu salão pronto em 5 passos.</div>
        ${STEPS.map(([i, l], k) => `<button class="${k === st ? "cur" : k < st ? "done" : ""}" data-act="ob-go" data-v="${k}"><span>${k < st ? ic("check", 14, 2.6) : k + 1}</span>${l}</button>`).join("")}
        <div class="sp"></div><div class="t-s" style="margin:0 4px">Tudo aqui dá para mudar depois.</div></aside>
      <div class="obm3"><div class="obb3">${body}</div>
        <div class="obf3">${st ? `<button class="pbtn soft" data-act="ob-step" data-v="-1">Voltar</button>` : "<span></span>"}<div style="display:flex;gap:8px">${st < 4 ? `<button class="pbtn line" data-act="ob-step" data-v="1">Fazer depois</button><button class="pbtn purple" data-act="ob-step" data-v="1">Continuar</button>` : `<button class="pbtn purple" data-act="view" data-v="desk">Ir para o Início</button>`}</div></div></div>
    </div>`;
  }

  // ---------- profissional: aceita o convite ----------
  const phone = (inner, foot = "") => `<div class="phone"><div class="edge" aria-hidden="true"></div><div class="statusbar"><span>10:20</span><span class="island"></span><span class="sig">${ic("wifi", 15, 2.2)}</span></div><div class="scroll full3" id="sc"><div class="amb" aria-hidden="true"><i></i><i></i><i></i></div>${inner}</div>${foot}</div>`;
  function Pro() {
    const o = S.ob;
    if (sim() === "exp") return phone(`<div class="done3" style="padding-top:80px"><div class="mark3" style="background:var(--amber)"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg></div><h2>Este convite expirou</h2><div class="psub">Convites valem 48 horas, por segurança. Peça um novo para a Rose e abra o link assim que chegar.</div></div>`,
      `<div class="foot3"><button class="pbtn coral" data-act="toast" data-msg="Abriria o WhatsApp da gestora pedindo um novo convite">${ic("wa", 18, 2)}Pedir novo convite</button></div>`);
    if (o.step === 0) return phone(`<div style="text-align:center;padding-top:30px">${av("Rose", 72)}<div class="ptitle" style="margin-top:14px">A Rose te convidou</div><div class="psub">para usar o Fechou no Studio Exemplo</div></div>
      <div class="tile grp" style="margin-top:20px">${[["cal", "Sua agenda do dia", "quem vem, a que horas e o que vai fazer"], ["receipt", "Fechar suas comandas", "sem depender da gestora"], ["wallet", "Ver quanto você recebe", "só a sua parte, com recibo de cada atendimento"], ["link", "Seu link pessoal", "para suas clientes marcarem direto com você"]].map(([i, b, s]) => `<div class="gr"><span class="bi" style="background:var(--purple-50);color:var(--purple-d)">${ic(i, 17, 2)}</span><div class="grow"><b>${b}</b><span class="s">${s}</span></div></div>`).join("")}</div>`,
      `<div class="foot3"><button class="pbtn coral" data-act="ob-step" data-v="1">Começar</button></div>`);
    if (o.step === 1) { const ok = o.pw > 0;
      return phone(`<div class="bar3"><button class="cbtn" data-act="ob-step" data-v="-1" aria-label="Voltar">${ic("chevR", 20, 2).replace("<svg", `<svg style="transform:rotate(180deg)"`)}</button><div class="grow"></div></div>
        <div class="ptitle">Crie sua senha</div><div class="psub">Bruna · (47) 99120-3344</div>
        <label class="field3"><span>Senha</span><input type="password" value="${ok ? "••••••••••" : ""}" placeholder="Pelo menos 8 caracteres" oninput="F3.obPw(this.value)"></label>
        <div class="pwr3"><span class="${ok ? "ok" : ""}">${ic("check", 12, 2.6)}8 caracteres ou mais</span><span class="${ok ? "ok" : ""}">${ic("check", 12, 2.6)}não é só número</span></div>
        <div class="t-s" style="margin-top:14px">Só você sabe essa senha. A gestora não vê.</div>`,
        `<div class="foot3"><button class="pbtn coral" data-act="ob-step" data-v="1" ${ok ? "" : "disabled"}>Criar senha e entrar</button></div>`); }
    return phone(`<div class="done3" style="padding-top:50px"><div class="mark3"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div><h2>Tudo pronto, Bruna!</h2><div class="psub">Hoje você tem 5 atendimentos. O primeiro é às 09:00.</div></div>
      <div class="tile" style="margin-top:18px;display:flex;gap:12px;align-items:center"><span class="icirc">${ic("bell", 18)}</span><div style="flex:1"><b style="font-size:14px">Ativar avisos</b><div class="t-s">Reserva nova, cancelamento e remarcação</div></div><button class="pbtn sm purple" data-act="toast" data-msg="O celular pediria permissão para notificações">Ativar</button></div>
      <div class="tile" style="margin-top:10px;display:flex;gap:12px;align-items:center"><span class="icirc">${ic("link", 18)}</span><div style="flex:1"><b style="font-size:14px">Seu link pessoal</b><div class="t-s">fechou.app/studio-exemplo?p=bruna</div></div><button class="pbtn sm soft" data-act="toast" data-msg="Link copiado">Copiar</button></div>`,
      `<div class="foot3"><button class="pbtn coral" data-act="view" data-v="pro">Ir para o meu dia</button></div>`);
  }
  F3.obPw = v => { if ((v.length >= 8) !== (S.ob.pw > 0)) { S.ob.pw = v.length >= 8 ? 1 : 0; const b = document.querySelector('.foot3 [data-act="ob-step"]'); if (b) b.disabled = !S.ob.pw; document.querySelectorAll(".pwr3 span").forEach(x => x.classList.toggle("ok", !!S.ob.pw)); } };
  SCREENS["onb:start"] = () => sim() === "gm" ? Gm() : Pro();
})();
