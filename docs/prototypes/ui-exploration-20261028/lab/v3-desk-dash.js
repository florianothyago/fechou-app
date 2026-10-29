// Fechou · lab v3 — Financeiro › Visão geral: leitura geral do salão com indicadores, faturamento acumulado com previsão e
// meta, serviços, profissionais, clientes, ocupação (mapa de calor) e despesas. Gráficos seguem o guia de visualização:
// uma série = uma cor, no máximo duas cores por gráfico (roxo e coral validados), grade fina, legenda com 2+ séries,
// tooltip em toda marca e tabela alternativa. Regras: BR-FIN-009/013/014, BR-CRM-001, BR-AGE-010. Números de exemplo.
(() => {
  const { S, ic, av, brl, render, ACTS, RESETS } = window.F3;
  const C1 = "#7A62C7", C1L = "#B9AAE6", C2 = "#E5605E", MUTED = "#A3A6AE", GRID = "#EEEDE8";
  const RAMP = ["#F3F0FC", "#E2DAF7", "#C9BCEF", "#A995E3", "#8C74D3", "#7A62C7", "#5E47A8"];
  S.dsh = { per: "mes", svm: "rec", tab: false };
  RESETS.push(() => { S.dsh = { per: "mes", svm: "rec", tab: false }; });
  ACTS["dsh-per"] = (t, { v }) => { S.dsh.per = v; render(); };
  ACTS["dsh-svm"] = (t, { v }) => { S.dsh.svm = v; render(); };
  ACTS["dsh-tab"] = () => { S.dsh.tab = !S.dsh.tab; render(); };
  const k = v => v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(".", ",")} mil` : String(v);
  const money = v => brl(Math.round(v)).replace(",00", "");

  // tooltip único para todas as marcas com data-tip; linha-guia no gráfico de linha
  if (!window.__tip3) { window.__tip3 = true;
    document.addEventListener("mousemove", e => { const t = e.target.closest?.("[data-tip]"); let tip = document.getElementById("tip3");
      if (!t) { if (tip) tip.style.display = "none"; document.querySelectorAll(".xh3").forEach(x => x.style.display = "none"); return; }
      if (!tip) { tip = Object.assign(document.createElement("div"), { id: "tip3", role: "tooltip" }); document.body.appendChild(tip); }
      tip.innerHTML = t.dataset.tip; tip.style.display = "block"; const w = tip.offsetWidth;
      tip.style.left = Math.min(innerWidth - w - 12, e.clientX + 14) + "px"; tip.style.top = (e.clientY - 12 - tip.offsetHeight) + "px";
      if (t.dataset.x) { const x = t.closest("svg")?.querySelector(".xh3"); if (x) { x.setAttribute("x1", t.dataset.x); x.setAttribute("x2", t.dataset.x); x.style.display = ""; } } }); }

  // ---------- dados de exemplo ----------
  const dayVal = (d, m) => { const w = new Date(2026, m, d).getDay(); return w === 0 || w === 1 ? 0 : Math.round(1120 + Math.sin(d * 1.7 + m) * 360 + (w === 6 ? 520 : 0) + (w === 5 ? 260 : 0)); };
  // escala para o acumulado de outubro bater com o faturamento do mês usado nas outras abas (R$ 38.420 até o dia 28)
  const base = (() => { let t = 0; for (let d = 1; d <= 28; d++) t += dayVal(d, 9); return t; })(), SC = 38420 / base;
  const cum = (n, m, f = 1) => { let t = 0; return Array.from({ length: n }, (_, i) => Math.round(t += dayVal(i + 1, m) * SC * f)); };
  const OUT = cum(28, 9), SET = cum(30, 8, .93), META = 45000;
  const FC = (() => { let t = OUT[27]; return [t, ...[29, 30, 31].map(d => Math.round(t += dayVal(d, 9) * SC * 1.05))]; })();
  const MONTHS = [["nov", 31200], ["dez", 36900], ["jan", 27400], ["fev", 29100], ["mar", 33800], ["abr", 32600], ["mai", 34900], ["jun", 33100], ["jul", 35400], ["ago", 34800], ["set", 35600], ["out", OUT[27]]];
  const SVC = [["Coloração", 9860, 2960], ["Corte feminino", 8240, 2470], ["Progressiva", 6750, 1690], ["Esmaltação em gel", 4320, 1730], ["Escova", 3900, 1170], ["Manicure", 3080, 1230], ["Outros", 2270, 680]];
  const PROS = [["Bruna", "Cabelo", 17220, 102.5, 82, 71, "8%", true], ["Camila", "Unhas", 9120, 53.33, 76, 68, "3%", true], ["Dani", "Química · sublocada", 10980, 180, 61, 58, "4%", false]];
  const CLI = [["mai", 210, 38], ["jun", 224, 41], ["jul", 231, 29], ["ago", 240, 46], ["set", 252, 52], ["out", 268, 61]];
  const ORIG = [["Instagram", 31], ["Indicação", 14], ["Google", 9], ["Passou na frente", 4], ["Outro", 3]];
  const HRS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18], WDS = ["Ter", "Qua", "Qui", "Sex", "Sáb"];
  const occ = (d, h) => Math.max(8, Math.min(100, Math.round(52 + d * 9 + (h >= 14 && h <= 16 && d < 2 ? -24 : 0) + (h === 12 ? -18 : 0) + (h >= 17 && d >= 3 ? 14 : 0) + Math.sin(d * 3 + h) * 9 - (d === 4 && h > 15 ? 60 : 0))));
  const DESP = [["Aluguel", 2800, "fixa"], ["Produtos", 1520, "variável"], ["Luz e água", 620, "fixa"], ["Limpeza e café", 460, "variável"], ["Contador", 400, "fixa"], ["Internet e sistema", 380, "fixa"]];

  // ---------- peças ----------
  // curva suave (Catmull-Rom → Bézier) para a linha não parecer serrilhada
  const smooth = pts => pts.map((p, i) => { if (!i) return `M${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    const p0 = pts[i - 2] || pts[i - 1], p1 = pts[i - 1], p3 = pts[i + 1] || p;
    const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6], c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6];
    return `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p[0].toFixed(1)},${p[1].toFixed(1)}`; }).join(" ");
  const pill = (x, y, txt, anchor = "end", dark = true) => { const w = txt.length * 6.4 + 14, x0 = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x;
    return `<g class="pl3"><rect x="${x0}" y="${y - 11}" width="${w}" height="22" rx="11" fill="${dark ? "#1A1C23" : "#fff"}" ${dark ? "" : `stroke="${GRID}"`}/><text x="${x0 + w / 2}" y="${y + 4}" text-anchor="middle" fill="${dark ? "#fff" : "#1A1C23"}">${txt}</text></g>`; };
  let gid = 0;
  const spark = vals => { const id = "sg" + (gid++), mx = Math.max(...vals), mn = Math.min(...vals), W = 200, H = 38, x = i => i / (vals.length - 1) * W, y = v => H - 4 - (v - mn) / (mx - mn || 1) * (H - 10);
    const pts = vals.map((v, i) => [x(i), y(v)]);
    return `<svg class="spk4" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${C1}" stop-opacity=".18"/><stop offset="1" stop-color="${C1}" stop-opacity="0"/></linearGradient></defs>
      <path d="${smooth(pts)} L${W},${H} L0,${H} Z" fill="url(#${id})"/><path d="${smooth(pts)}" fill="none" stroke="${C1L}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`; };
  const arrow = up => ic("arrowR", 11, 2.6).replace("<svg", `<svg style="transform:rotate(${up ? -45 : 45}deg)"`);
  const delta = (txt, good, up = good) => `<span class="dl3 ${good ? "up" : "down"}">${arrow(up)}${txt}</span>`;
  const Stat = (i, l, v, d, good, vals, up = good) => `<div class="tile st4"><div class="st4h"><span class="ib4">${ic(i, 15, 2)}</span><span class="t-l">${l}</span></div><b>${v}</b><div class="st4f">${delta(d, good, up)}<span class="vs">vs setembro</span></div>${spark(vals)}</div>`;
  const Head = (i, t, s, right = "") => `<div class="ch4h"><div class="ch4t"><span class="ib4">${ic(i, 15, 2)}</span><div><h3>${t}</h3><span>${s}</span></div></div>${right}</div>`;
  const Sec = t => `<div class="sec4"><span>${t}</span><i></i></div>`;
  function Trend() {
    const W = 680, H = 280, L = 44, R = 16, T = 26, B = 28, max = 48000, x = d => L + (d - 1) / 30 * (W - L - R), y = v => T + (1 - v / max) * (H - T - B);
    const out = OUT.map((v, i) => [x(i + 1), y(v)]), set = SET.map((v, i) => [x(i + 1), y(v)]), fc = FC.map((v, i) => [x(28 + i), y(v)]);
    return `<svg class="ln3" viewBox="0 0 ${W} ${H}" role="img" aria-label="Faturamento acumulado de outubro: ${money(OUT[27])} até o dia 28, previsão ${money(FC[3])}, meta ${money(META)}; setembro fechou em ${money(SET[29])}">
      <defs><linearGradient id="ga4" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${C1}" stop-opacity=".22"/><stop offset="1" stop-color="${C1}" stop-opacity="0"/></linearGradient></defs>
      ${[0, 15000, 30000, 45000].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${GRID}" stroke-width="1"/><text x="${L - 10}" y="${y(v) + 4}" text-anchor="end" class="ax3">${v ? `${v / 1000} mil` : "0"}</text>`).join("")}
      ${[1, 8, 15, 22, 29].map(d => `<text x="${x(d)}" y="${H - 6}" text-anchor="middle" class="ax3">${d} out</text>`).join("")}
      <rect x="${x(28)}" y="${T}" width="${x(31) - x(28)}" height="${H - T - B}" fill="${C1}" opacity=".04" rx="6"/>
      <line x1="${L}" x2="${W - R}" y1="${y(META)}" y2="${y(META)}" stroke="${C2}" stroke-width="1.5" stroke-linecap="round"/>${pill(W - R, y(META) - 14, `meta ${money(META)}`, "end", false)}
      <path d="${smooth(set)}" fill="none" stroke="${MUTED}" stroke-width="2" stroke-linecap="round" opacity=".7"/>
      <path d="${smooth(out)} L${x(28)},${y(0)} L${x(1)},${y(0)} Z" fill="url(#ga4)"/>
      <path d="${smooth(out)}" fill="none" stroke="${C1}" stroke-width="2.5" stroke-linecap="round"/>
      <path d="${smooth(fc)}" fill="none" stroke="${C1}" stroke-width="2.5" stroke-linecap="round" opacity=".3"/>
      <circle cx="${x(31)}" cy="${y(FC[3])}" r="5" fill="#fff" stroke="${C1}" stroke-width="2" opacity=".8"/>
      <circle cx="${x(28)}" cy="${y(OUT[27])}" r="9" fill="${C1}" opacity=".15"/><circle cx="${x(28)}" cy="${y(OUT[27])}" r="5" fill="${C1}" stroke="#fff" stroke-width="2"/>
      ${pill(x(28) - 14, y(OUT[27]) + 26, `hoje ${money(OUT[27])}`)}
      <text x="${(x(28) + x(31)) / 2}" y="${H - B - 8}" text-anchor="middle" class="ax3">previsão</text>
      <line class="xh3" y1="${T}" y2="${H - B}" stroke="${MUTED}" stroke-width="1" style="display:none"/>
      ${Array.from({ length: 31 }, (_, i) => { const d = i + 1, v = d <= 28 ? OUT[i] : FC[d - 28], p = SET[Math.min(29, i)];
        return `<rect x="${x(d) - 10}" y="${T}" width="20" height="${H - T - B}" fill="transparent" data-x="${x(d)}" data-tip="<b>${d} de outubro</b><br>${d <= 28 ? "acumulado" : "previsão"}: ${money(v)}<br><span>setembro no mesmo dia: ${money(p)}</span>"/>`; }).join("")}
    </svg>`;
  }
  function Months() {
    const W = 680, H = 280, L = 44, B = 28, T = 26, max = 40000, bw = 24, gap = (W - L - 16) / 12;
    return `<svg class="ln3" viewBox="0 0 ${W} ${H}" role="img" aria-label="Faturamento dos últimos 12 meses">
      ${[0, 10000, 20000, 30000, 40000].map(v => `<line x1="${L}" x2="${W - 16}" y1="${T + (1 - v / max) * (H - T - B)}" y2="${T + (1 - v / max) * (H - T - B)}" stroke="${GRID}"/><text x="${L - 10}" y="${T + (1 - v / max) * (H - T - B) + 4}" text-anchor="end" class="ax3">${v ? `${v / 1000} mil` : "0"}</text>`).join("")}
      ${MONTHS.map(([m, v], i) => { const h = v / max * (H - T - B), cx = L + gap * i + gap / 2, last = i === 11;
        return `<path d="M${cx - bw / 2},${H - B} v${-(h - 6)} q0,-6 6,-6 h${bw - 12} q6,0 6,6 v${h - 6} z" fill="${last ? C1 : C1L}" data-tip="<b>${m}</b>: ${money(v)}${last ? " (até dia 28)" : ""}"/><text x="${cx}" y="${H - 8}" text-anchor="middle" class="ax3 ${last ? "val" : ""}">${m}</text>${last ? pill(cx, H - B - h - 18, k(v), "middle") : ""}`; }).join("")}
    </svg>`;
  }
  const HBars = (rows, fmt, tip, sub) => { const max = Math.max(...rows.map(r => r[1]));
    return `<div class="hb4">${rows.map((r, i) => `<div class="hbr4" data-tip="${tip(r)}"><span class="rk4">${i + 1}</span><div class="hbm4"><div class="hbt4"><span>${r[0]}</span><b>${fmt(r[1])}</b></div><i><em style="width:${Math.max(2, r[1] / max * 100)}%"></em></i>${sub ? `<small>${sub(r)}</small>` : ""}</div></div>`).join("")}</div>`; };
  function Clients() {
    const W = 340, H = 190, B = 24, T = 26, max = 340, bw = 26, gap = W / 6;
    return `<svg class="ln3" viewBox="0 0 ${W} ${H}" role="img" aria-label="Clientes atendidas por mês, recorrentes e novas">
      ${[0, 100, 200, 300].map(v => `<line x1="0" x2="${W}" y1="${T + (1 - v / max) * (H - T - B)}" y2="${T + (1 - v / max) * (H - T - B)}" stroke="${GRID}"/>`).join("")}
      ${CLI.map(([m, r, n], i) => { const cx = gap * i + gap / 2, hr = r / max * (H - T - B), hn = n / max * (H - T - B), y0 = H - B, last = i === 5;
        return `<rect x="${cx - bw / 2}" y="${y0 - hr}" width="${bw}" height="${hr}" fill="${C1}" opacity="${last ? 1 : .75}" data-tip="<b>${m}</b><br>recorrentes: ${r}<br>novas: ${n}"/><path d="M${cx - bw / 2},${y0 - hr - 2} v${-(hn - 6)} q0,-6 6,-6 h${bw - 12} q6,0 6,6 v${hn - 6} z" fill="${C2}" opacity="${last ? 1 : .75}" data-tip="<b>${m}</b><br>novas: ${n}<br>recorrentes: ${r}"/><text x="${cx}" y="${H - 6}" text-anchor="middle" class="ax3 ${last ? "val" : ""}">${m}</text>${last ? pill(cx, y0 - hr - hn - 18, String(r + n), "middle") : ""}`; }).join("")}
    </svg>`;
  }
  const Ring = (p, sz = 54) => { const r = sz / 2 - 5, c = 2 * Math.PI * r;
    return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" class="rg4" aria-hidden="true"><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="#EEE9FA" stroke-width="6"/><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="${C1}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c * p / 100} ${c}" transform="rotate(-90 ${sz / 2} ${sz / 2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle">${p}%</text></svg>`; };
  function Heat() {
    return `<div class="hm3" role="img" aria-label="Ocupação média por dia e hora nas últimas 4 semanas"><span></span>${HRS.map(h => `<span class="hh">${h}h</span>`).join("")}
      ${WDS.map((d, di) => `<span class="hd">${d}</span>${HRS.map(h => { const v = d === "Sáb" && h > 14 ? null : occ(di, h); return v == null ? `<i class="x" data-tip="<b>${d} ${h}h</b>: salão fechado"></i>` : `<i class="${di < 2 && h >= 14 && h <= 16 ? "lo" : ""}" style="background:${RAMP[Math.min(6, Math.floor(v / 15))]}" data-tip="<b>${d} ${h}h</b>: ${v}% ocupado"></i>`; }).join("")}`).join("")}</div>
      <div class="hml3"><span>menos ocupado</span>${RAMP.map(c => `<i style="background:${c}"></i>`).join("")}<span>mais ocupado</span></div>`;
  }

  // ---------- painel ----------
  F3.finPainel = () => {
    const per = S.dsh.per, fat = OUT[27], prev = FC[3], pct = fat / META * 100, pp = prev / META * 100, svm = S.dsh.svm, sv = SVC.map(([n, r, l]) => [n, svm === "rec" ? r : l, r, l]).sort((a, b) => b[1] - a[1]);
    const totD = DESP.reduce((t, d) => t + d[1], 0), fix = DESP.filter(d => d[2] === "fixa").reduce((t, d) => t + d[1], 0);
    return `<div class="flt4"><div class="segs3 big">${[["mes", "Outubro"], ["ano", "Últimos 12 meses"]].map(([v, l]) => `<button data-act="dsh-per" data-v="${v}" aria-pressed="${per === v}">${l}</button>`).join("")}</div><span class="t-s">comparando com setembro · atualizado agora</span><div class="grow"></div><button class="pbtn sm soft" data-act="dsh-tab">${ic(S.dsh.tab ? "chart" : "receipt", 14, 2)}${S.dsh.tab ? "Ver gráficos" : "Ver como tabela"}</button></div>
      <div class="kp4">
        <div class="tile gl hero4"><div class="st4h"><span class="ib4 w">${ic("wallet", 15, 2)}</span><span class="t-l">Faturamento</span><span class="hd4">1 a 28 out</span></div>
          <div class="hv4"><b>${money(fat)}</b>${delta(`${Math.round((fat / SET[27] - 1) * 100)}%`, fat >= SET[27])}</div>
          <span class="hs4">setembro no mesmo dia: ${money(SET[27])}</span>
          <div class="hg4"><div><span>Meta do mês</span><b>${Math.round(pct)}%</b><small>de ${money(META)}</small></div><div><span>Previsão</span><b>${money(prev)}</b><small>${Math.floor(pp)}% da meta</small></div></div>
          <div class="hm4b" role="img" aria-label="${Math.round(pct)}% da meta realizado; previsão ${Math.floor(pp)}%"><i style="width:${Math.min(100, pct)}%"></i><s style="left:${Math.min(100, pct)}%;width:${Math.max(0, Math.min(100, pp) - Math.min(100, pct))}%"></s></div></div>
        ${Stat("receipt", "Ticket médio", "R$ 93,25", "R$ 4,10", true, [84, 86, 85, 88, 87, 89, 88, 90, 89, 91, 89, 93])}
        ${Stat("home", "Lucro do salão", money(11140), "3%", true, [8.2, 9.1, 7.4, 8.0, 9.6, 9.0, 9.8, 9.4, 10.2, 10.0, 10.8, 11.1])}
        ${Stat("cal", "Agenda ocupada", "71%", "2 pts", false, [66, 70, 62, 64, 69, 68, 72, 70, 73, 72, 73, 71])}
        ${Stat("refresh", "Voltam no ritmo", "64%", "6 pts", true, [52, 55, 53, 56, 57, 56, 58, 59, 60, 58, 58, 64])}
      </div>
      ${S.dsh.tab ? `<div class="tile dtab3" style="flex:none"><table><thead><tr><th>Dia de outubro</th><th class="r">Acumulado</th><th class="r">Setembro no mesmo dia</th></tr></thead><tbody>${OUT.map((v, i) => i % 3 === 2 || i === 27 ? `<tr><td>${i + 1}</td><td class="r">${money(v)}</td><td class="r">${money(SET[i])}</td></tr>` : "").join("")}<tr><td>31 (previsão)</td><td class="r">${money(FC[3])}</td><td class="r">${money(SET[29])}</td></tr></tbody></table></div>` : `
      ${Sec("Faturamento")}
      <div class="g4 a">
        <div class="tile ch4">${Head("chart", per === "mes" ? "Faturamento acumulado" : "Faturamento por mês", per === "mes" ? "por data do atendimento" : "outubro até o dia 28", per === "mes" ? `<div class="lg4"><span><i style="background:${C1}"></i>Outubro</span><span><i style="background:${MUTED}"></i>Setembro</span><span><i style="background:${C2}"></i>Meta</span></div>` : "")}${per === "mes" ? Trend() : Months()}</div>
        <div class="tile ch4 pvc4">${Head("spark", "Previsão do mês", "agenda marcada + média dos encaixes")}
          <div class="pv4"><b>${money(prev)}</b><span class="t-s">deve fechar outubro · ${pp >= 100 ? "acima" : "a " + money(META - prev) + " da meta"}</span></div>
          <div class="mt4" role="img" aria-label="${Math.round(pct)}% da meta realizado, previsão ${Math.round(pp)}%"><i style="width:${Math.min(100, pct)}%"></i><b style="left:${Math.min(100, pct)}%;width:${Math.max(0, Math.min(100, pp) - Math.min(100, pct))}%"></b><em style="left:${Math.min(99.5, pp)}%" data-tip="previsão: ${Math.round(pp)}% da meta"></em></div>
          <div class="mt4l"><span><i class="d1"></i>realizado ${Math.round(pct)}%</span><span><i class="d2"></i>previsão ${Math.floor(pp)}%</span><span>meta ${k(META)}</span></div>
          <div class="kv4"><div><span>Horários livres até sábado</span><b>11</b></div><div><span>Despesas fixas</span><b>cobertas desde 9 out</b></div></div>
          ${pp < 100 ? `<button class="pbtn purple" style="width:100%;margin-top:auto" data-act="toast" data-msg="Abriria o compartilhar com os horários livres até sábado">${ic("share", 16, 2)}Divulgar horários livres</button>` : ""}</div>
      </div>
      ${Sec("Serviços e equipe")}
      <div class="g4 b">
        <div class="tile ch4">${Head("scissors", "Serviços", svm === "rec" ? "receita no mês" : "o que fica com o salão no mês", `<div class="segs3 big">${[["rec", "Receita"], ["luc", "Lucro do salão"]].map(([v, l]) => `<button data-act="dsh-svm" data-v="${v}" aria-pressed="${svm === v}">${l}</button>`).join("")}</div>`)}
          ${HBars(sv, money, r => `<b>${r[0]}</b><br>receita: ${money(r[2])}<br>lucro do salão: ${money(r[3])} (${Math.round(r[3] / r[2] * 100)}%)`, r => svm === "rec" ? `${Math.round(r[3] / r[2] * 100)}% fica com o salão` : `de ${money(r[2])} em receita`)}
          <div class="nt4"><span class="ib4">${ic("plus", 14, 2.2)}</span><div><b>Adicionais em 29% dos atendimentos</b><span>${money(2860)} no mês</span></div>${delta("18%", true)}</div></div>
        <div class="tile ch4">${Head("users", "Profissionais", "outubro até agora")}
          <div class="pr4">${PROS.map(([n, r, f, t, o, v, d, g]) => `<div class="prc4"><div class="prh4">${av(n, 40)}<div><b>${n}</b><span>${r}</span></div>${delta(d, g)}</div>
            <div class="prv4"><div><span>Faturou</span><b>${money(f)}</b></div><div><span>Ticket</span><b>${brl(t).replace(",00", "")}</b></div></div>
            <div class="prr4"><div data-tip="${n}: ${o}% da agenda ocupada">${Ring(o)}<span>agenda ocupada</span></div><div data-tip="${n}: ${v}% das clientes voltam no ritmo">${Ring(v)}<span>clientes voltam</span></div></div></div>`).join("")}</div></div>
      </div>
      ${Sec("Clientes")}
      <div class="g4 c">
        <div class="tile ch4">${Head("users", "Clientes atendidas", "por mês, últimos 6 meses")}<div class="lg4" style="justify-content:flex-start;margin:-6px 0 6px"><span><i style="background:${C1}"></i>Recorrentes</span><span><i style="background:${C2}"></i>Novas</span></div>${Clients()}</div>
        <div class="tile ch4">${Head("spark", "De onde vêm as novas", "61 clientes novas em outubro")}${HBars(ORIG, v => String(v), r => `<b>${r[0]}</b>: ${r[1]} clientes novas`)}</div>
        <div class="tile ch4">${Head("userx", "Perdas no mês", "faltas e cancelamentos de última hora")}
          <div class="ls4"><div><span class="ib4 r">${ic("userx", 15, 2)}</span><b>${money(1240)}</b><span>13 faltas</span></div><div><span class="ib4 r">${ic("ban", 15, 2)}</span><b>${money(610)}</b><span>6 cancelamentos com menos de 24 h</span></div></div>
          <div class="nt4"><span class="ib4">${ic("spark", 14, 2)}</span><div><b>3 clientes concentram 6 faltas</b><span>pedir confirmação na véspera</span></div><button class="pbtn sm soft" data-act="tab" data-v="clientes">Ver</button></div></div>
      </div>
      ${Sec("Agenda e custos")}
      <div class="g4 d">
        <div class="tile ch4">${Head("cal", "Ocupação por dia e hora", "média das últimas 4 semanas")}${Heat()}
          <div class="nt4"><span class="ib4">${ic("spark", 14, 2)}</span><div><b>Terça e quarta, 14h–16h: 38% ocupado</b><span>uma campanha para esses horários pode encher a agenda</span></div><button class="pbtn sm purple" data-act="rt-go" data-v="msg" data-k="camp">Criar campanha</button></div></div>
        <div class="tile ch4">${Head("coins", "Despesas do mês", `${money(totD)} · ${Math.round(totD / fat * 100)}% do faturamento`, `<button class="pbtn sm soft" data-act="fc-tab" data-v="desp">Gerenciar</button>`)}
          <div class="sp4" role="img" aria-label="Despesas fixas ${money(fix)}, variáveis ${money(totD - fix)}"><i style="flex:${fix};background:${C1}" data-tip="Fixas: ${money(fix)}"></i><i style="flex:${totD - fix};background:${C1L}" data-tip="Variáveis: ${money(totD - fix)}"></i></div>
          <div class="lg4" style="justify-content:flex-start;margin:6px 0 12px"><span><i style="background:${C1}"></i>Fixas ${money(fix)}</span><span><i style="background:${C1L}"></i>Variáveis ${money(totD - fix)}</span></div>
          ${HBars(DESP, money, r => `<b>${r[0]}</b> (${r[2]}): ${money(r[1])} · ${Math.round(r[1] / totD * 100)}%`, r => `${r[2]} · ${Math.round(r[1] / totD * 100)}%`)}</div>
      </div>`}`;
  };
})();
