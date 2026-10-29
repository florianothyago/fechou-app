// Fechou · lab v3 — Configurações da gestora no computador: seções com busca, "o que falta configurar", prévia de como a
// cliente vê, escala da equipe, feriados sugeridos, integrações com teste, acessos e histórico de alterações.
// Regras: BR-AGE-011/013/014 (janela, fuso, antecedência), BR-CRM-001/004 (ritmo e trava), BR-MSG-001/005/006 (lembrete,
// aniversário, e-mail), BR-AUT-007/008 (papéis), BR-FIN-011/014 (troco, despesas). Dados fictícios.
(() => {
  const { S, ic, av, brl, toast, render, SCREENS, ACTS, INFO, RESETS } = window.F3;
  const SECS = [
    ["pend", "spark", "O que falta", "pendências configuração completa"],
    ["salao", "home", "Salão", "nome endereço whatsapp instagram destaques vitrine fotos capa"],
    ["horas", "clock", "Horários e feriados", "funcionamento abre fecha feriado natal dia fechado horário especial"],
    ["escala", "users", "Escala da equipe", "profissional dias folga férias turno escala horário de trabalho"],
    ["agenda", "cal", "Agenda online", "link reserva janela dias à frente antecedência cancelar remarcar intervalo"],
    ["msg", "send", "Mensagens", "lembrete ritmo trava promoções aniversário horário envio assinatura"],
    ["din", "coins", "Dinheiro", "troco caixa formas de pagamento repasse meta faturamento despesas categorias"],
    ["acc", "shield", "Acessos", "login usuário recepcionista profissional permissão senha desativar"],
    ["int", "layers", "Integrações", "whatsapp e-mail email resend webhook n8n evolution z-api teste"],
    ["hist", "refresh", "Histórico", "alterações quem mudou registro"]
  ];
  const WD = ["Ter", "Qua", "Qui", "Sex", "Sáb"];
  const init = () => ({ sec: "pend", jan: "60", ant: "2h", canc: "24h", enc: "15", ritmo: "60", trava: "15", troco: "100", meta: "45000", lemh: "24h",
    days: [["Domingo", false], ["Segunda", false], ["Terça", true, "09:00", "19:00"], ["Quarta", true, "09:00", "19:00"], ["Quinta", true, "09:00", "20:00"], ["Sexta", true, "09:00", "20:00"], ["Sábado", true, "08:00", "15:00"]],
    fer: { "20/11": null, "24/12": "especial", "25/12": "fechado", "31/12": null },
    esc: { Bruna: ["09–18", "09–18", "10–20", "10–20", "08–14"], Camila: ["09–18", "folga", "09–18", "09–18", "08–15"], Dani: ["—", "12–20", "12–20", "12–20", "—"] },
    users: { Ana: true, Lia: false }, test: { wa: null, em: null }, emDom: false });
  S.cf = init();
  RESETS.push(() => { S.cf = init(); });

  // ---------- ações ----------
  const saved = (what, from, to) => { S.cf.log = [[`agora`, "Rose", what, from, to], ...(S.cf.log || [])]; toast(`Salvo · ${what.toLowerCase()}: ${to}`); };
  ACTS["cf-sec"] = (t, { v }) => { S.cf.sec = v; render(); document.querySelector(".cfm3")?.scrollTo(0, 0); };
  ACTS["cf-set"] = (t, { k, v, l }) => { const from = S.cf[k]; if (from === v) return; S.cf[k] = v; render(); saved(l, from, v); };
  ACTS["cf-day"] = (t, { v }) => { const d = S.cf.days[+v]; d[1] = !d[1]; if (d[1] && !d[2]) { d[2] = "09:00"; d[3] = "19:00"; } render(); saved(d[0], d[1] ? "fechado" : "aberto", d[1] ? "aberto" : "fechado"); };
  ACTS["cf-fer"] = (t, { d, v }) => { S.cf.fer[d] = v; render(); toast(`${d}: ${{ aberto: "abre normal", fechado: "fechado", especial: "horário especial 09:00–14:00" }[v]}${v !== "aberto" ? " · 4 clientes com horário recebem aviso para remarcar" : ""}`); };
  ACTS["cf-esc"] = (t, { p, i }) => { const r = S.cf.esc[p], cur = r[+i]; r[+i] = cur === "folga" || cur === "—" ? "09–18" : "folga"; render(); toast(`${p} · ${WD[+i]}: ${r[+i] === "folga" ? "folga" : r[+i]} · a agenda online já considera`); };
  ACTS["cf-user"] = (t, { v }) => { S.cf.users[v] = !S.cf.users[v]; render(); toast(S.cf.users[v] ? `Acesso de ${v} reativado` : `Acesso de ${v} desativado · ela sai do app na hora`); };
  ACTS["cf-test"] = (t, { v }) => { S.cf.test[v] = "busy"; render(); setTimeout(() => { S.cf.test[v] = v === "wa" ? "fail" : "ok"; render(); }, 900); };
  ACTS["cf-dom"] = () => { S.cf.emDom = true; render(); toast("Domínio verificado · os e-mails saem como contato@studioexemplo.com.br"); };
  F3.cfFind = q => { const k = q.trim().toLowerCase(); document.querySelectorAll("[data-cfk]").forEach(b => { b.style.display = !k || b.dataset.cfk.includes(k) ? "" : "none"; }); };

  // ---------- peças ----------
  const opts = (k, l, list) => `<div class="segs3 big">${list.map(([v, t]) => `<button data-act="cf-set" data-k="${k}" data-v="${v}" data-l="${l}" aria-pressed="${S.cf[k] === v}">${t}</button>`).join("")}</div>`;
  const row = (t, s, ctl) => `<div class="cfgr3"><div class="grow"><b>${t}</b>${s ? `<span class="s">${s}</span>` : ""}</div>${ctl}</div>`;
  const card = (h, body) => `<div class="tile cfgc3">${h ? `<h3>${h}</h3>` : ""}${body}</div>`;
  const PEND = () => [
    !S.cf.emDom && ["send", "Confirmar o domínio do e-mail", "sem isso os e-mails podem cair no spam", "int"],
    ["wa", "WhatsApp sem integração", "lembretes e confirmações saem com 1 clique, não sozinhos", "int"],
    S.cf.fer["20/11"] === null && ["cal", "Feriado de 20/11 (sexta) sem definição", "4 clientes já têm horário nesse dia", "horas"],
    ["users", "Escala da Dani sem sábado definido", "a agenda online não abre sábado para ela", "escala"],
    ["eye", "1 serviço sem foto: Botox capilar", "fica fora da vitrine até ter foto", "cad"]
  ].filter(Boolean);

  function Body() {
    const c = S.cf, sec = c.sec;
    if (sec === "pend") { const p = PEND(), pct = Math.round((1 - p.length / 9) * 100);
      return `<div class="cfh3"><h2>O que falta configurar</h2><p>O salão já funciona. Estes ajustes deixam tudo mais redondo.</p></div>
        <div class="tile cfgc3 pnd3"><div class="pndh3"><span class="rng3" style="--p:${pct}"><b>${pct}%</b></span><div><b>Configuração ${pct >= 80 ? "quase completa" : "em andamento"}</b><span class="s">${p.length} ${p.length === 1 ? "item" : "itens"} pendente${p.length === 1 ? "" : "s"}</span></div></div>
          ${p.map(([i, b, s, go]) => `<div class="cfgr3"><span class="bi" style="background:var(--amber-50);color:var(--amber);width:34px;height:34px;border-radius:11px;display:grid;place-items:center;flex:none">${ic(i, 16, 2)}</span><div class="grow"><b>${b}</b><span class="s">${s}</span></div><button class="pbtn sm soft" data-act="${go === "cad" ? "tab" : "cf-sec"}" data-v="${go}">Resolver</button></div>`).join("")}</div>`; }
    if (sec === "salao") return `<div class="cfh3"><h2>Salão</h2><p>Aparece na vitrine, nas mensagens e nos recibos.</p></div>${card("", `
        ${row("Nome", "", `<input class="in3" value="Studio Exemplo">`)}${row("Endereço", "usado no “como chegar”", `<input class="in3" value="Rua Exemplo, 100 · Blumenau">`)}
        ${row("WhatsApp do salão", "", `<input class="in3" value="(47) 3333-1200">`)}${row("Instagram", "", `<input class="in3" value="@studioexemplo">`)}
        ${row("Destaques da vitrine", "", `<div class="chips3">${["Estacionamento", "Ar-condicionado", "Wi-Fi", "Café"].map((x, i) => `<span class="chip ${i < 2 ? "on" : ""}">${x}</span>`).join("")}</div>`)}`)}`;
    if (sec === "horas") return `<div class="cfh3"><h2>Horários e feriados</h2><p>A agenda online só abre dentro do horário do salão e da escala de cada profissional.</p></div>
      ${card("Funcionamento", c.days.map(([d, on, a, b], i) => `<div class="hr3 ${on ? "" : "off"}"><button class="toggle3" role="switch" aria-checked="${on}" data-act="cf-day" data-v="${i}" aria-label="${d} aberto"></button><b>${d}</b>${on ? `<input class="in3 sm" value="${a}"><span>às</span><input class="in3 sm" value="${b}">` : `<span class="t-s">fechado</span>`}</div>`).join(""))}
      ${card("Feriados e datas especiais · próximos", [["20/11", "sexta", "Dia da Consciência Negra", "nacional", 4], ["24/12", "quinta", "Véspera de Natal", "costuma ter movimento de manhã", 7], ["25/12", "sexta", "Natal", "nacional", 0], ["31/12", "quinta", "Véspera de Ano-Novo", "", 3]].map(([d, w, n, s, k]) => `<div class="cfgr3"><div class="fer3"><b>${d}</b><span>${w}</span></div><div class="grow"><b>${n}</b><span class="s">${[s, k ? `${k} clientes já marcadas` : ""].filter(Boolean).join(" · ")}</span></div>
        <div class="segs3 big">${[["aberto", "Abrir"], ["especial", "Horário especial"], ["fechado", "Fechar"]].map(([v, l]) => `<button data-act="cf-fer" data-d="${d}" data-v="${v}" aria-pressed="${c.fer[d] === v}">${l}</button>`).join("")}</div></div>`).join("") + `<button class="linkbtn3" data-act="toast" data-msg="Adicionar data: folga coletiva, evento ou feriado municipal">+ Adicionar outra data</button>`)}`;
    if (sec === "escala") return `<div class="cfh3"><h2>Escala da equipe</h2><p>Onde cada profissional trabalha. Fora disso a agenda online não oferece horário. Toque num dia para trocar entre trabalho e folga.</p></div>
      ${card("", `<table class="esc3"><thead><tr><th></th>${WD.map(d => `<th>${d}</th>`).join("")}</tr></thead><tbody>${Object.entries(c.esc).map(([p, r]) => `<tr><td><div class="who3">${av(p, 30)}<b>${p}</b></div></td>${r.map((v, i) => `<td><button class="escc3 ${v === "folga" || v === "—" ? "off" : ""}" data-act="cf-esc" data-p="${p}" data-i="${i}">${v === "—" ? "não trabalha" : v}</button></td>`).join("")}</tr>`).join("")}</tbody></table>`)}
      ${card("Folgas e férias", [["Camila", "Férias", "15 a 22 de dezembro", "9 clientes avisadas para remarcar"], ["Bruna", "Folga", "sáb, 7 de novembro", "nenhuma cliente marcada"]].map(([p, k, d, s]) => `<div class="cfgr3">${av(p, 32)}<div class="grow"><b>${p} · ${k}</b><span class="s">${d} · ${s}</span></div><button class="pbtn sm soft" data-act="toast" data-msg="Editar ${k.toLowerCase()} de ${p}">Editar</button></div>`).join("") + `<button class="linkbtn3" data-act="toast" data-msg="Nova folga ou férias: quem, quando e se avisa as clientes marcadas">+ Adicionar folga ou férias</button>`)}`;
    if (sec === "agenda") return `<div class="cfh3"><h2>Agenda online</h2><p>Regras do link que a cliente usa para marcar, remarcar e cancelar.</p></div>${card("", `
        ${row("Link do salão", "fechou.app/studio-exemplo", `<button class="pbtn sm soft" data-act="toast" data-msg="Link copiado">${ic("link", 14, 2)}Copiar</button>`)}
        ${row("Até quantos dias à frente", "a cliente pode reservar", opts("jan", "Janela de agendamento", [["30", "30 dias"], ["60", "60 dias"], ["90", "90 dias"]]))}
        ${row("Antecedência mínima", "para reservar pelo link", opts("ant", "Antecedência mínima", [["0", "Nenhuma"], ["2h", "2 h"], ["1d", "1 dia"]]))}
        ${row("Cancelar ou remarcar pelo link", "até quanto tempo antes", opts("canc", "Cancelar pelo link", [["2h", "2 h"], ["24h", "24 h"], ["48h", "48 h"]]))}
        ${row("Intervalo dos horários", "de quanto em quanto a cliente vê", opts("enc", "Intervalo dos horários", [["15", "15 min"], ["30", "30 min"]]))}`)}`;
    if (sec === "msg") return `<div class="cfh3"><h2>Mensagens</h2><p>Regras gerais. Cada mensagem automática é editada em Mensagens › Automáticas.</p></div>${card("", `
        ${row("Lembrete antes do horário", "", opts("lemh", "Lembrete", [["2h", "2 h antes"], ["24h", "1 dia antes"], ["48h", "2 dias antes"]]))}
        ${row("Ritmo padrão de volta", "para quem tem menos de 2 visitas", opts("ritmo", "Ritmo padrão", [["30", "30 dias"], ["45", "45 dias"], ["60", "60 dias"], ["90", "90 dias"]]))}
        ${row("Intervalo entre promoções", "a mesma cliente não recebe antes disso", opts("trava", "Intervalo entre promoções", [["7", "7 dias"], ["15", "15 dias"], ["30", "30 dias"]]))}
        ${row("Assinatura", "no fim das mensagens", `<input class="in3" value="Equipe Studio Exemplo">`)}`)}
        <button class="linkbtn3" data-act="tab" data-v="msg">Abrir Mensagens › Automáticas</button>`;
    if (sec === "din") return `<div class="cfh3"><h2>Dinheiro</h2><p>Caixa, repasses e a meta que aparece na Visão geral do Financeiro.</p></div>${card("", `
        ${row("Meta de faturamento do mês", "aparece no painel com a previsão", `<input class="in3 sm" style="width:120px" value="${brl(+c.meta).replace(",00", "")}">`)}
        ${row("Troco inicial do caixa", "dinheiro que fica na gaveta", `<input class="in3 sm" value="R$ ${c.troco},00">`)}
        ${row("Regra padrão de repasse", "cada profissional pode ter a sua em Cadastros › Equipe", opts("rep", "Repasse padrão", [["dia", "Diário 17h"], ["sem", "Semanal sexta"], ["qui", "Quinzenal"]]))}
        ${row("Formas de pagamento", "", `<div class="chips3">${["Pix", "Débito", "Crédito", "Dinheiro"].map(x => `<span class="chip on">${x}</span>`).join("")}</div>`)}
        ${row("Categorias de despesa", "usadas no resultado do mês", `<div class="chips3">${["Aluguel", "Produtos", "Luz e água", "Internet e sistema", "Contador", "Limpeza e café"].map(x => `<span class="chip">${x}</span>`).join("")}</div>`)}`)}`;
    if (sec === "acc") return `<div class="cfh3"><h2>Acessos</h2><p>Quem entra no Fechou e o que vê. Desativar tira o acesso na hora, sem apagar histórico.</p></div>
      ${card("", [["Rose", "Gestora", "você · acesso completo", "ok", null], ["Ana", "Recepcionista", "agenda, clientes e mensagens · sem dinheiro", "ok", "Ana"], ["Bruna", "Profissional", "agenda dela, fechar as comandas dela, só a parte dela", "ok", null], ["Camila", "Profissional", "", "ok", null], ["Dani", "Profissional", "convite enviado · vale até amanhã 10:20", "conf", null], ["Lia", "Assistente", "sem acesso ao app", "wait", "Lia"]].map(([n, r, s, k, tg]) => { const on = tg ? c.users[tg] : true;
        return `<div class="cfgr3">${av(n, 34)}<div class="grow"><b>${n} <span class="tag ${on ? k : "bad"}" style="margin-left:6px">${r}</span></b><span class="s">${on ? s : "acesso desativado"}</span></div>${tg ? `<button class="pbtn sm soft" data-act="cf-user" data-v="${tg}">${on ? "Desativar" : "Ativar"}</button>` : ""}</div>`; }).join("") + `<button class="linkbtn3" data-act="toast" data-msg="Convidar recepcionista: nome e WhatsApp; ela recebe o link para criar a senha">+ Convidar recepcionista</button>`)}`;
    if (sec === "int") { const t = c.test;
      return `<div class="cfh3"><h2>Integrações</h2><p>Por onde as mensagens saem. Teste antes de confiar nas automáticas.</p></div>
        ${card(`${ic("wa", 17, 2)}WhatsApp`, `<div class="cfgr3"><div class="grow"><b>Sem integração</b><span class="s">Hoje cada mensagem abre no WhatsApp com 1 clique.</span></div><span class="tag wait">1 clique</span></div>
          <ol class="steps3"><li><b>Escolha o serviço</b><span>n8n, Evolution API, Z-API ou WhatsApp Cloud API</span></li><li><b>Cole o endereço de envio</b><input class="in3" style="width:100%;margin-top:6px" placeholder="https://..."></li><li><b>Envie um teste para o seu número</b><span>(47) 99800-0001</span></li></ol>
          <div class="cfgr3"><div class="grow">${t.wa === "fail" ? `<b style="color:var(--red)">O teste falhou</b><span class="s">O endereço não respondeu. Confira e tente de novo; enquanto isso, o envio de 1 clique continua funcionando.</span>` : `<span class="s">Nada muda para as clientes até o teste passar.</span>`}</div><button class="pbtn sm purple" data-act="cf-test" data-v="wa">${t.wa === "busy" ? `<span class="spin"></span>` : "Enviar teste"}</button></div>`)}
        ${card(`${ic("send", 17, 2)}E-mail`, `<div class="cfgr3"><div class="grow"><b>Ativo</b><span class="s">Remetente: Studio Exemplo · contato@studioexemplo.com.br</span></div><span class="tag ok">Ativo</span></div>
          <div class="cfgr3"><div class="grow"><b>Domínio do remetente</b><span class="s">${c.emDom ? "Verificado · os e-mails chegam com o nome do salão" : "Falta adicionar 2 registros no site onde o domínio foi comprado"}</span></div>${c.emDom ? `<span class="tag ok">${ic("check", 12, 2.2)}Verificado</span>` : `<button class="pbtn sm soft" data-act="cf-dom">Já adicionei, verificar</button>`}</div>
          <div class="cfgr3"><div class="grow">${t.em === "ok" ? `<b style="color:var(--green)">Teste enviado</b><span class="s">Confira a caixa de entrada de rose@studioexemplo.com.br.</span>` : `<span class="s">Mande um e-mail de teste para você.</span>`}</div><button class="pbtn sm purple" data-act="cf-test" data-v="em">${t.em === "busy" ? `<span class="spin"></span>` : "Enviar teste"}</button></div>`)}`; }
    const log = [...(c.log || []), ["hoje 09:12", "Rose", "Janela de agendamento", "30", "60"], ["ontem 18:40", "Ana", "Escala da Camila · Qua", "09–18", "folga"], ["ontem 11:02", "Rose", "Régua Química", "30/20/50", "25/25/50"], ["26 out", "Rose", "Preço da Escova", "R$ 55", "R$ 60"], ["24 out", "Rose", "Acesso da Ana", "—", "recepcionista"]];
    return `<div class="cfh3"><h2>Histórico de alterações</h2><p>Quem mudou o quê nas configurações e nos cadastros. Nada some daqui.</p></div>
      <div class="tile dtab3" style="flex:none"><table><thead><tr><th>Quando</th><th>Quem</th><th>O que</th><th>Antes</th><th>Depois</th></tr></thead><tbody>${log.map(([w, q, o, a, d]) => `<tr><td>${w}</td><td><div class="who3">${av(q, 26)}<b>${q}</b></div></td><td>${o}</td><td class="t-s">${a}</td><td><b>${d}</b></td></tr>`).join("")}</tbody></table></div>`;
  }
  // prévia: como a cliente vê o que está sendo ajustado
  function Prev() {
    const c = S.cf, sec = c.sec;
    if (sec === "agenda") { const jan = { 30: "27 nov", 60: "27 dez", 90: "26 jan" }[c.jan], ant = { 0: "a qualquer momento", "2h": "até 2 horas antes", "1d": "até o dia anterior" }[c.ant], can = { "2h": "2 horas", "24h": "24 horas", "48h": "2 dias" }[c.canc];
      return `<div class="pv3"><div class="t-l">Como a cliente vê</div><div class="pvph3"><div class="pvb3"><b>Quando?</b><span>Agenda aberta até ${jan}</span><div class="pvs3">${(c.enc === "15" ? ["09:00", "09:15", "09:30", "09:45"] : ["09:00", "09:30", "10:00", "10:30"]).map((h, i) => `<i class="${i === 1 ? "on" : ""}">${h}</i>`).join("")}</div><small>Reservas ${ant}</small></div>
        <div class="pvb3"><b>Sua reserva</b><span>Remarcar ou cancelar pelo link até ${can} antes. Depois disso, fale com o salão.</span></div></div></div>`; }
    if (sec === "msg") { const q = { "2h": "daqui a 2 horas", "24h": "amanhã às 14:00", "48h": "depois de amanhã às 14:00" }[c.lemh];
      return `<div class="pv3"><div class="t-l">Lembrete que a cliente recebe</div><div class="wa3"><div class="wa3h">${av("Carla Mendes", 26)}<b>Carla Mendes</b></div><div class="wa3b"><p>Oi Carla, passando para lembrar do seu horário ${q} com Bruna. Até lá!\n\nEquipe Studio Exemplo</p><small>${c.lemh === "2h" ? "12:00" : "14:00"} ✓✓</small></div></div>
        <div class="t-s" style="margin-top:10px">Promoções para a mesma cliente: no máximo 1 a cada ${c.trava} dias.</div></div>`; }
    if (sec === "escala") return `<div class="pv3"><div class="t-l">Efeito na agenda online</div><div class="tile" style="padding:14px"><b style="font-size:13.5px">Sábado com a Dani</b><div class="t-s" style="margin-top:4px">Sem horário: ela não trabalha aos sábados. A cliente vê os horários da Bruna e da Camila.</div></div></div>`;
    return "";
  }
  function Cfg() {
    const sec = S.cf.sec, p = PEND().length, pv = Prev();
    return `<div class="desk3">${F3.deskSide("cfg")}
      <div class="dmain3">
        <div class="dtop3"><div class="grow"><div class="eyebrow">Studio Exemplo · cada mudança salva sozinha e fica no histórico</div><h1>Configurações</h1></div></div>
        <div class="cfg4 ${pv ? "pv" : ""}">
          <nav class="cfn3" aria-label="Seções"><label class="tile dsearch" style="width:100% !important;margin-bottom:8px">${ic("search", 16)}<input placeholder="Buscar ajuste" oninput="F3.cfFind(this.value)" aria-label="Buscar ajuste"></label>
            ${SECS.map(([k, i, l, kw]) => `<button data-cfk="${(l + " " + kw).toLowerCase()}" data-act="cf-sec" data-v="${k}" aria-current="${sec === k ? "page" : "false"}">${ic(i, 17, 2)}<span>${l}</span>${k === "pend" && p ? `<em>${p}</em>` : ""}</button>`).join("")}</nav>
          <div class="cfm3">${Body()}</div>
          ${pv ? `<aside class="cfp3">${pv}</aside>` : ""}
        </div>
      </div>
    </div>`;
  }
  SCREENS["desk:cfg"] = Cfg;
  INFO["desk:cfg"] = "Seções na lateral com busca (“lembrete”, “férias”, “troco”). <b>O que falta</b> abre primeiro e leva direto a cada ajuste. Agenda online e Mensagens mostram ao lado como a cliente vê. Toda mudança salva sozinha e entra no Histórico.";
})();
