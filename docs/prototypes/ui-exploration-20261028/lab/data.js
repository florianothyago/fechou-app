// Dados fictícios do lab v2. Nada aqui vem do banco ou de APIs reais.
window.LAB = {
  salon: { name: "Studio Exemplo", initials: "SE" },
  today: { label: "Quarta, 28 de outubro", short: "Qua, 28 out", now: "10:20", nowMin: 620 },
  week: [["Seg", 26, 3], ["Ter", 27, 5], ["Qua", 28, 5, true], ["Qui", 29, 4], ["Sex", 30, 6], ["Sáb", 31, 7], ["Dom", 1, 0, false, true]],
  pros: [
    { id: "bruna", name: "Bruna", role: "Cabelo" },
    { id: "camila", name: "Camila", role: "Unhas" },
    { id: "dani", name: "Dani", role: "Química" }
  ],
  // minutos desde 00:00 · status: agendado | confirmado | atendimento | finalizado | cancelado | falta | bloqueio
  appts: [
    { id: "a1", pro: "bruna", start: 540, end: 585, client: "Ana Ribeiro", items: [["Corte", 80]], status: "finalizado" },
    { id: "a2", pro: "bruna", start: 630, end: 720, client: "Carla Mendes", items: [["Coloração", 170], ["Hidratação", 30]], status: "confirmado", note: "Quer o tom um pouco mais claro que da última vez.", care: "Couro cabeludo sensível", tech: "fórmula 7.1 + 20 vol, 35 min de pausa · franja mais curta", visits: 9, since: "mar/2025", assist: true },
    { id: "a3", pro: "bruna", start: 720, end: 780, client: "Almoço", items: [], status: "bloqueio" },
    { id: "a4", pro: "bruna", start: 810, end: 855, client: "Débora Souza", items: [["Escova", 60]], status: "agendado", visits: 15, since: "ago/2024" },
    { id: "a5", pro: "bruna", start: 900, end: 975, client: "Elisa Torres", items: [["Corte", 80], ["Finalização", 20]], status: "confirmado", visits: 2, since: "set/2026" },
    { id: "a6", pro: "bruna", start: 1020, end: 1065, client: "Fernanda Lima", items: [["Escova", 60]], status: "cancelado" },
    { id: "c0", pro: "camila", start: 510, end: 555, client: "Laura Pires", items: [["Manicure", 45]], status: "falta" },
    { id: "c1", pro: "camila", start: 570, end: 600, client: "Gabi Fontes", items: [["Manicure", 45]], status: "agendado", late: true, visits: 3, since: "jun/2026" },
    { id: "c2", pro: "camila", start: 600, end: 660, client: "Helena Vaz", items: [["Pé e mão", 70]], status: "atendimento" },
    { id: "c3", pro: "camila", start: 840, end: 885, client: "Íris Campos", items: [["Manicure", 45]], status: "agendado" },
    { id: "c4", pro: "camila", start: 960, end: 1020, client: "Júlia Neves", items: [["Pé e mão", 70]], status: "confirmado" },
    { id: "d0", pro: "dani", start: 480, end: 600, client: "Curso externo", items: [], status: "bloqueio" },
    { id: "d1", pro: "dani", start: 660, end: 810, client: "Kátia Moura", items: [["Progressiva", 250]], status: "confirmado" },
    { id: "d2", pro: "dani", start: 900, end: 945, client: "Lia Barros", items: [["Corte", 80]], status: "agendado" }
  ],
  proWeek: [["Seg", 180], ["Ter", 245], ["Qua", 0, true], ["Qui", null], ["Sex", null], ["Sáb", null], ["Dom", null]],
  proFeed: [
    { day: "Hoje", rows: [{ c: "Ana Ribeiro", s: "Corte", v: 40 }] },
    { day: "Ontem", rows: [{ c: "Marina Alves", s: "Coloração", v: 95, warn: true }, { c: "Repasse do salão", s: "Pix · 17:00", v: -300, payout: true }, { c: "Paula Santos", s: "Escova", v: 30 }, { c: "Rita Farias", s: "Corte + Barba", v: 60 }] },
    { day: "Segunda, 26", rows: [{ c: "Sofia Prado", s: "Coloração", v: 95 }, { c: "Tânia Reis", s: "Corte", v: 40 }, { c: "Estorno · Vera Lins", s: "Corte", v: -20, refund: true }] }
  ],
  clients: [
    { n: "Carla Mendes", last: "30 set", tag: ["ok", "Hoje 10:30"], visits: 9 },
    { n: "Marina Alves", last: "Ontem", tag: ["wait", "Volta em ~5 sem"], visits: 11 },
    { n: "Kátia Moura", last: "15 jul", tag: ["live2", "Hoje 11:00"], visits: 6 },
    { n: "Renata Costa", last: "31 ago", tag: ["warn", "Sumida há 58 dias"], visits: 7 },
    { n: "Bianca Rocha", last: "02 set", tag: ["warn", "Sumida há 56 dias"], visits: 4 },
    { n: "Débora Souza", last: "12 out", tag: ["ok", "Hoje 13:30"], visits: 15 }
  ]
};
