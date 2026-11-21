"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

const client_1 = require("@prisma/client");
const bcrypt = require("bcryptjs");

const databaseUrl = process.env.DATABASE_URL || '';

// ── Guardrails estritos de segurança ─────────────────────────
if (!databaseUrl.includes('127.0.0.1:55434')) {
    console.error('ERRO FATAL: scripts/seed-demo.cjs RECUSA rodar fora do banco local (127.0.0.1:55434).');
    console.error(`DATABASE_URL atual: ${databaseUrl}`);
    process.exit(1);
}

const prisma = new client_1.PrismaClient();

// ── Funções de apoio temporal (relativas a hoje no fuso do salão) ──
function getHojeLocal(tz = 'America/Sao_Paulo') {
    const dtf = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    });
    return dtf.format(new Date()); // YYYY-MM-DD
}

function somarDias(dataStr, dias) {
    const [y, m, d] = dataStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + dias));
    return dt.toISOString().slice(0, 10);
}

function subtrairMes(competenciaStr, n = 1) {
    const [y, m] = competenciaStr.split('-').map(Number);
    const totalMeses = y * 12 + (m - 1) - n;
    const novoAno = Math.floor(totalMeses / 12);
    const novoMes = (totalMeses % 12) + 1;
    return `${novoAno}-${String(novoMes).padStart(2, '0')}`;
}

function criarDataHoraLocal(dataStr, horaMinStr) {
    // Horário padrão civil de Brasília (America/Sao_Paulo: UTC-3)
    return new Date(`${dataStr}T${horaMinStr}:00-03:00`);
}

async function main() {
    console.log('Iniciando seed demo no banco local (127.0.0.1:55434)...');
    const agora = new Date();
    const hojeStr = getHojeLocal('America/Sao_Paulo');
    const ontemStr = somarDias(hojeStr, -1);
    const anteontemStr = somarDias(hojeStr, -2);
    const competenciaAtual = hojeStr.slice(0, 7);
    const competenciaAnterior = subtrairMes(competenciaAtual, 1);
    const diaHojeNum = Number(hojeStr.slice(8, 10));
    const mesHojeNum = Number(hojeStr.slice(5, 7));

    console.log(`Parâmetros temporais: Hoje=${hojeStr}, Ontem=${ontemStr}, MêsAtual=${competenciaAtual}, MêsAnterior=${competenciaAnterior}`);

    const senhaHash = await bcrypt.hash('Demo1234!', 10);

    // 1. Salão do lab: Studio Exemplo
    const salao = await prisma.salon.upsert({
        where: { slug: 'studio-exemplo' },
        update: {
            nome: 'Studio Exemplo',
            whatsapp: '47999990001',
            instagram: '@studioexemplo',
            endereco: 'Rua das Flores, 123 - Centro, Balneário Camboriú',
            comoChegar: 'Próximo à Praça Central, ao lado do Café Colonial',
            comodidades: ['Wi-Fi', 'Café e cappuccino', 'Estacionamento gratuito', 'Ar condicionado'],
            timeZone: 'America/Sao_Paulo',
            horaAbertura: 480, // 08:00
            horaFechamento: 1140, // 19:00
            janelaReservaDias: 60,
            cicloRetornoPadraoDias: 45,
            trocoInicialCentavos: 10000, // R$ 100,00 de troco padrão na gaveta
        },
        create: {
            nome: 'Studio Exemplo',
            slug: 'studio-exemplo',
            whatsapp: '47999990001',
            instagram: '@studioexemplo',
            endereco: 'Rua das Flores, 123 - Centro, Balneário Camboriú',
            comoChegar: 'Próximo à Praça Central, ao lado do Café Colonial',
            comodidades: ['Wi-Fi', 'Café e cappuccino', 'Estacionamento gratuito', 'Ar condicionado'],
            timeZone: 'America/Sao_Paulo',
            horaAbertura: 480,
            horaFechamento: 1140,
            janelaReservaDias: 60,
            cicloRetornoPadraoDias: 45,
            trocoInicialCentavos: 10000,
        },
    });
    const salonId = salao.id;

    // Horários de funcionamento (segunda a sábado, 08:00 às 19:00)
    for (let dia = 1; dia <= 6; dia++) {
        await prisma.horarioFuncionamento.upsert({
            where: { salonId_diaSemana: { salonId, diaSemana: dia } },
            update: { abreMin: 480, fechaMin: 1140 },
            create: { salonId, diaSemana: dia, abreMin: 480, fechaMin: 1140 },
        });
    }

    // 2. Usuário Gestora (demo@fechou.local)
    const gestora = await prisma.usuario.upsert({
        where: { email: 'demo@fechou.local' },
        update: {
            nome: 'Carla Gestora',
            senha: senhaHash,
            papel: 'gestor',
            salonId,
        },
        create: {
            email: 'demo@fechou.local',
            nome: 'Carla Gestora',
            senha: senhaHash,
            papel: 'gestor',
            salonId,
        },
    });

    // 3. Usuário Recepcionista (recepcao@fechou.local)
    await prisma.usuario.upsert({
        where: { email: 'recepcao@fechou.local' },
        update: {
            nome: 'Mariana Recepção',
            senha: senhaHash,
            papel: 'recepcionista',
            salonId,
        },
        create: {
            email: 'recepcao@fechou.local',
            nome: 'Mariana Recepção',
            senha: senhaHash,
            papel: 'recepcionista',
            salonId,
        },
    });

    // 4. Profissionais (Bruna e Camila comissionadas, Dani sublocada)
    async function upsertPro(nome, apelido, whatsapp, especialidade, tipoVinculo, chavePix, aluguelMensal = 0) {
        const existing = await prisma.profissional.findFirst({ where: { salonId, apelido } });
        if (existing) {
            return prisma.profissional.update({
                where: { id: existing.id },
                data: { nome, whatsapp, especialidade, tipoVinculo, chavePix, aluguelMensal, ativo: true },
            });
        }
        return prisma.profissional.create({
            data: { salonId, nome, apelido, whatsapp, especialidade, tipoVinculo, chavePix, aluguelMensal, ativo: true },
        });
    }

    const proBruna = await upsertPro('Bruna Hair', 'bruna', '47999990002', 'Cabelo e Coloração', 'comissionada', 'bruna@pix.com');
    const proCamila = await upsertPro('Camila Nails', 'camila', '47999990003', 'Manicure e Alongamento', 'comissionada', '(47) 98811-2200');
    const proDani = await upsertPro('Dani Mechas', 'dani', '47999990004', 'Loiras e Mechas', 'sublocada', '', 120000);

    // 4a. Profissionais que não são do seed (ex.: "Bruna Convidada" do capture-gestora-desk, testes no mesmo banco)
    // saem da agenda. Desativa em vez de apagar para não quebrar convites e histórico que apontam para elas.
    const extras = await prisma.profissional.updateMany({
        where: { salonId, ativo: true, id: { notIn: [proBruna.id, proCamila.id, proDani.id] } },
        data: { ativo: false },
    });
    if (extras.count > 0) console.log(`Desativadas ${extras.count} profissionais fora do seed.`);

    // 4b. Escalas de trabalho das profissionais (terça a sábado)
    for (const pro of [proBruna, proCamila]) {
        for (let dia = 2; dia <= 6; dia++) {
            await prisma.escalaProfissional.upsert({
                where: { salonId_profissionalId_diaSemana: { salonId, profissionalId: pro.id, diaSemana: dia } },
                update: { abreMin: 540, fechaMin: 1080 }, // 09:00 às 18:00
                create: { salonId, profissionalId: pro.id, diaSemana: dia, abreMin: 540, fechaMin: 1080 },
            });
        }
    }
    for (let dia = 3; dia <= 6; dia++) {
        await prisma.escalaProfissional.upsert({
            where: { salonId_profissionalId_diaSemana: { salonId, profissionalId: proDani.id, diaSemana: dia } },
            update: { abreMin: 600, fechaMin: 1140 }, // 10:00 às 19:00
            create: { salonId, profissionalId: proDani.id, diaSemana: dia, abreMin: 600, fechaMin: 1140 },
        });
    }

    // 4c. Usuários das profissionais
    await prisma.usuario.upsert({
        where: { email: 'bruna@fechou.local' },
        update: { nome: 'Bruna Hair', senha: senhaHash, papel: 'profissional', salonId, profissionalId: proBruna.id },
        create: { email: 'bruna@fechou.local', nome: 'Bruna Hair', senha: senhaHash, papel: 'profissional', salonId, profissionalId: proBruna.id },
    });
    await prisma.usuario.upsert({
        where: { email: 'camila@fechou.local' },
        update: { nome: 'Camila Nails', senha: senhaHash, papel: 'profissional', salonId, profissionalId: proCamila.id },
        create: { email: 'camila@fechou.local', nome: 'Camila Nails', senha: senhaHash, papel: 'profissional', salonId, profissionalId: proCamila.id },
    });
    await prisma.usuario.upsert({
        where: { email: 'dani@fechou.local' },
        update: { nome: 'Dani Mechas', senha: senhaHash, papel: 'profissional', salonId, profissionalId: proDani.id },
        create: { email: 'dani@fechou.local', nome: 'Dani Mechas', senha: senhaHash, papel: 'profissional', salonId, profissionalId: proDani.id },
    });

    // 4d. Regras de Repasse
    await prisma.regraRepasse.upsert({
        where: { profissionalId: proBruna.id },
        update: { frequencia: 'diaria', diaSemana: null, hora: '17:00', diasMes: [] },
        create: { salonId, profissionalId: proBruna.id, frequencia: 'diaria', diaSemana: null, hora: '17:00', diasMes: [] },
    });
    await prisma.regraRepasse.upsert({
        where: { profissionalId: proCamila.id },
        update: { frequencia: 'semanal', diaSemana: 5, hora: '18:00', diasMes: [] },
        create: { salonId, profissionalId: proCamila.id, frequencia: 'semanal', diaSemana: 5, hora: '18:00', diasMes: [] },
    });

    // 4e. Saldos profissionais atuais
    await prisma.saldoProfissional.upsert({
        where: { profissionalId: proBruna.id },
        update: { saldoAPagar: 34500, salonId },
        create: { profissionalId: proBruna.id, salonId, saldoAPagar: 34500 },
    });
    await prisma.saldoProfissional.upsert({
        where: { profissionalId: proCamila.id },
        update: { saldoAPagar: 21000, salonId },
        create: { profissionalId: proCamila.id, salonId, saldoAPagar: 21000 },
    });
    await prisma.saldoProfissional.upsert({
        where: { profissionalId: proDani.id },
        update: { saldoAPagar: 0, salonId },
        create: { profissionalId: proDani.id, salonId, saldoAPagar: 0 },
    });

    // 4f. Recebimento de aluguel da sublocada (Dani) no mês atual
    await prisma.recebimentoAluguel.upsert({
        where: { salonId_chaveIdempotencia: { salonId, chaveIdempotencia: `aluguel-dani-${competenciaAtual}` } },
        update: {
            valorCentavos: 120000,
            forma: 'pix',
            registradoPor: gestora.id,
            em: criarDataHoraLocal(hojeStr, '09:15'),
        },
        create: {
            id: `rec-aluguel-dani-${competenciaAtual}`,
            salonId,
            profissionalId: proDani.id,
            mes: competenciaAtual,
            valorCentavos: 120000,
            forma: 'pix',
            registradoPor: gestora.id,
            em: criarDataHoraLocal(hojeStr, '09:15'),
            chaveIdempotencia: `aluguel-dani-${competenciaAtual}`,
        },
    });

    // 5. Régua de comissão padrão do salão (50%)
    const reguaPadrao = await prisma.reguaComissao.upsert({
        where: { id: `regua-padrao-${salonId}` },
        // Percentuais ficam no banco em pontos-base (5000 = 50%): o cliente Prisma do app converte, este script não.
        update: { nome: 'Padrão Salão 50%', percentualA: 5000, percentualB: 0, percentualC: 5000 },
        create: { id: `regua-padrao-${salonId}`, salonId, nome: 'Padrão Salão 50%', percentualA: 5000, percentualB: 0, percentualC: 5000 },
    });

    // 6. Serviços por categoria e adicionais
    const svcColoracao = await prisma.servico.upsert({
        where: { id: `svc-coloracao-${salonId}` },
        update: {
            nome: 'Coloração Completa',
            categoria: 'Cabelo',
            precoBase: 18000, // R$ 180,00
            duracaoMinutos: 120,
            ativo: true,
            descricaoVitrine: 'Coloração com produtos premium e tratamento pós-química.',
        },
        create: {
            id: `svc-coloracao-${salonId}`,
            salonId,
            nome: 'Coloração Completa',
            categoria: 'Cabelo',
            precoBase: 18000,
            duracaoMinutos: 120,
            ativo: true,
            descricaoVitrine: 'Coloração com produtos premium e tratamento pós-química.',
        },
    });
    const svcCorte = await prisma.servico.upsert({
        where: { id: `svc-corte-${salonId}` },
        update: {
            nome: 'Corte Feminino',
            categoria: 'Cabelo',
            precoBase: 9000, // R$ 90,00
            duracaoMinutos: 45,
            ativo: true,
            descricaoVitrine: 'Corte moderno com lavagem especial e secagem rápida.',
        },
        create: {
            id: `svc-corte-${salonId}`,
            salonId,
            nome: 'Corte Feminino',
            categoria: 'Cabelo',
            precoBase: 9000,
            duracaoMinutos: 45,
            ativo: true,
            descricaoVitrine: 'Corte moderno com lavagem especial e secagem rápida.',
        },
    });
    const svcManicure = await prisma.servico.upsert({
        where: { id: `svc-manicure-${salonId}` },
        update: {
            nome: 'Esmaltação em Gel',
            categoria: 'Unhas',
            precoBase: 8000, // R$ 80,00
            duracaoMinutos: 60,
            ativo: true,
            descricaoVitrine: 'Unhas impecáveis com acabamento em gel de alta durabilidade.',
        },
        create: {
            id: `svc-manicure-${salonId}`,
            salonId,
            nome: 'Esmaltação em Gel',
            categoria: 'Unhas',
            precoBase: 8000,
            duracaoMinutos: 60,
            ativo: true,
            descricaoVitrine: 'Unhas impecáveis com acabamento em gel de alta durabilidade.',
        },
    });
    const svcProgressiva = await prisma.servico.upsert({
        where: { id: `svc-progressiva-${salonId}` },
        update: {
            nome: 'Progressiva & Botox',
            categoria: 'Cabelo',
            precoBase: 24000, // R$ 240,00
            duracaoMinutos: 150,
            ativo: true,
            descricaoVitrine: 'Alinhamento com brilho espelhado e redução de volume.',
        },
        create: {
            id: `svc-progressiva-${salonId}`,
            salonId,
            nome: 'Progressiva & Botox',
            categoria: 'Cabelo',
            precoBase: 24000,
            duracaoMinutos: 150,
            ativo: true,
            descricaoVitrine: 'Alinhamento com brilho espelhado e redução de volume.',
        },
    });

    const adcTratamento = await prisma.adicional.upsert({
        where: { id: `adc-tratamento-${salonId}` },
        update: { nome: 'Tratamento Reconstrutor', preco: 5000, duracaoMinutos: 15, ativo: true },
        create: { id: `adc-tratamento-${salonId}`, salonId, nome: 'Tratamento Reconstrutor', preco: 5000, duracaoMinutos: 15, ativo: true },
    });
    await prisma.servicoAdicional.upsert({
        where: { servicoId_adicionalId: { servicoId: svcColoracao.id, adicionalId: adcTratamento.id } },
        update: {},
        create: { servicoId: svcColoracao.id, adicionalId: adcTratamento.id },
    });

    for (const s of [svcColoracao, svcCorte, svcManicure, svcProgressiva]) {
        await prisma.reguaServico.upsert({
            where: { reguaId_servicoId: { reguaId: reguaPadrao.id, servicoId: s.id } },
            update: {},
            create: { salonId, reguaId: reguaPadrao.id, servicoId: s.id },
        });
    }

    const habilitacoes = [
        { pro: proBruna, svc: svcColoracao },
        { pro: proDani, svc: svcColoracao },
        { pro: proBruna, svc: svcCorte },
        { pro: proCamila, svc: svcManicure },
        { pro: proDani, svc: svcProgressiva },
    ];
    for (const h of habilitacoes) {
        await prisma.profissionalServico.upsert({
            where: { salonId_profissionalId_servicoId: { salonId, profissionalId: h.pro.id, servicoId: h.svc.id } },
            update: {},
            create: { salonId, profissionalId: h.pro.id, servicoId: h.svc.id },
        });
    }

    // 7. Base de 20 clientes do Lab (sumidas, novas, aniversários de hoje/amanhã/mês)
    const clientesLab = [
        { nome: 'Renata Costa', tel: '47984509921', vis: 7, last: 58, cyc: 35, svc: 'Coloração', pro: 'Bruna', spent: 1890, orig: 'Instagram', bdayDia: 14, bdayMes: 3, faltas: 0, cuidado: 'Couro cabeludo sensível, evitar amônia pura' },
        { nome: 'Bianca Rocha', tel: '47996013348', vis: 4, last: 56, cyc: 40, svc: 'Esmaltação em gel', pro: 'Camila', spent: 410, orig: 'Indicação', bdayDia: diaHojeNum, bdayMes: mesHojeNum, faltas: 0 }, // ANIVERSÁRIO HOJE!
        { nome: 'Helena Dias', tel: '47997021187', vis: 6, last: 52, cyc: 48, svc: 'Corte', pro: 'Bruna', spent: 520, orig: 'Google', bdayDia: 21, bdayMes: 1, faltas: 0 },
        { nome: 'Vitória Nunes', tel: '47988230045', vis: 3, last: 31, cyc: 30, svc: 'Esmaltação em gel', pro: 'Camila', spent: 160, orig: 'Instagram', bdayDia: 9, bdayMes: 12, faltas: 0 },
        { nome: 'Fernanda Lima', tel: '47991887713', vis: 1, last: 62, cyc: 60, svc: 'Corte', pro: 'Bruna', spent: 80, orig: 'Passei na frente', bdayDia: null, bdayMes: null, faltas: 1 },
        { nome: 'Patrícia Lima', tel: '47989112290', vis: 9, last: 71, cyc: 45, svc: 'Progressiva', pro: 'Dani', spent: 2140, orig: 'Indicação', bdayDia: 30, bdayMes: 5, faltas: 2 },
        { nome: 'Aline Martins', tel: '47995406621', vis: 12, last: 33, cyc: 30, svc: 'Corte', pro: 'Bruna', spent: 1320, orig: 'Instagram', bdayDia: 11, bdayMes: 8, faltas: 0, optOut: true },
        { nome: 'Gabi Fontes', tel: '', vis: 8, last: 38, cyc: 36, svc: 'Esmaltação em gel', pro: 'Camila', spent: 390, orig: 'Indicação', bdayDia: null, bdayMes: null, faltas: 1 },
        { nome: 'Juliana Prado', tel: '47993554410', vis: 3, last: 49, cyc: 42, svc: 'Corte', pro: 'Bruna', spent: 270, orig: 'Google', bdayDia: 17, bdayMes: 4, faltas: 0 },
        { nome: 'Carla Mendes', tel: '47998124410', vis: 9, last: 28, cyc: 30, svc: 'Coloração', pro: 'Bruna', spent: 1780, orig: 'Instagram', bdayDia: diaHojeNum, bdayMes: mesHojeNum, faltas: 0, cuidado: 'Alergia a esmalte tradicional, usar hipoalergênico' }, // ANIVERSÁRIO HOJE!
        { nome: 'Kátia Moura', tel: '47991356672', vis: 6, last: 105, cyc: 70, svc: 'Progressiva', pro: 'Dani', spent: 1080, orig: 'Instagram', bdayDia: 25, bdayMes: 9, faltas: 0 }, // SUMIDA!
        { nome: 'Débora Souza', tel: '47992775540', vis: 15, last: 16, cyc: 21, svc: 'Corte', pro: 'Bruna', spent: 960, orig: 'Indicação', bdayDia: 6, bdayMes: 6, faltas: 0 },
        { nome: 'Luana Ribeiro', tel: '47987603321', vis: 5, last: 26, cyc: 30, svc: 'Esmaltação em gel', pro: 'Camila', spent: 240, orig: 'Instagram', bdayDia: (diaHojeNum % 28) + 1, bdayMes: mesHojeNum, faltas: 0 }, // ANIVERSÁRIO AMANHÃ!
        { nome: 'Marina Alves', tel: '47988771203', vis: 11, last: 1, cyc: 35, svc: 'Coloração', pro: 'Bruna', spent: 2020, orig: 'Google', bdayDia: 19, bdayMes: 2, faltas: 0 },
        { nome: 'Sofia Andrade', tel: '47990218876', vis: 2, last: 12, cyc: 50, svc: 'Corte', pro: 'Bruna', spent: 160, orig: 'Instagram', bdayDia: 29, bdayMes: mesHojeNum, faltas: 0 }, // NOVA!
        { nome: 'Tatiane Rocha', tel: '47983341209', vis: 1, last: 9, cyc: 45, svc: 'Esmaltação em gel', pro: 'Camila', spent: 90, orig: 'Instagram', bdayDia: 28, bdayMes: mesHojeNum, faltas: 0 }, // NOVA!
        { nome: 'Larissa Manoela', tel: '47995551122', vis: 4, last: 18, cyc: 40, svc: 'Coloração', pro: 'Bruna', spent: 780, orig: 'Instagram', bdayDia: 15, bdayMes: 10, faltas: 0 },
        { nome: 'Amanda Silva', tel: '47994443322', vis: 5, last: 42, cyc: 35, svc: 'Corte', pro: 'Bruna', spent: 450, orig: 'Indicação', bdayDia: 5, bdayMes: mesHojeNum, faltas: 0 },
        { nome: 'Priscila Santos', tel: '47993332211', vis: 3, last: 65, cyc: 45, svc: 'Esmaltação em gel', pro: 'Camila', spent: 240, orig: 'Google', bdayDia: 12, bdayMes: mesHojeNum, faltas: 1 },
        { nome: 'Letícia Fernandes', tel: '47992221100', vis: 2, last: 80, cyc: 45, svc: 'Corte', pro: 'Dani', spent: 180, orig: 'Instagram', bdayDia: 20, bdayMes: 12, faltas: 0 }, // SUMIDA!
    ];

    const getPro = (proNome) => {
        if (proNome === 'Camila') return proCamila;
        if (proNome === 'Dani') return proDani;
        return proBruna;
    };
    const getSvc = (svcNome) => {
        if (svcNome === 'Coloração') return svcColoracao;
        if (svcNome === 'Esmaltação em gel') return svcManicure;
        if (svcNome === 'Progressiva') return svcProgressiva;
        return svcCorte;
    };

    const clientesCriadas = new Map();

    for (const item of clientesLab) {
        let row = await prisma.cliente.findFirst({ where: { salonId, nome: item.nome } });
        if (row) {
            row = await prisma.cliente.update({
                where: { id: row.id },
                data: {
                    telefone: item.tel,
                    aniversarioDia: item.bdayDia,
                    aniversarioMes: item.bdayMes,
                    origem: item.orig,
                    optOutComunicacao: item.optOut ?? false,
                    ativo: true,
                },
            });
        } else {
            row = await prisma.cliente.create({
                data: {
                    salonId,
                    nome: item.nome,
                    telefone: item.tel,
                    aniversarioDia: item.bdayDia,
                    aniversarioMes: item.bdayMes,
                    origem: item.orig,
                    optOutComunicacao: item.optOut ?? false,
                    ativo: true,
                },
            });
        }
        clientesCriadas.set(item.nome, row);

        if (item.cuidado) {
            const temCuidado = await prisma.clienteCuidado.findFirst({ where: { salonId, clienteId: row.id } });
            if (!temCuidado) {
                await prisma.clienteCuidado.create({
                    data: {
                        salonId,
                        clienteId: row.id,
                        tipo: 'alergia',
                        texto: item.cuidado,
                        consentimentoEm: agora,
                        consentimentoOrigem: 'balcao',
                    },
                });
            }
        }

        // Histórico de visitas passadas
        const pro = getPro(item.pro);
        const svc = getSvc(item.svc);
        const valorTotalCentavos = Math.round(item.spent * 100);
        const valorPorVisita = Math.round(valorTotalCentavos / item.vis);

        for (let v = 1; v <= item.vis; v++) {
            const diasAtras = v === 1 ? item.last : item.last + (v - 1) * (item.cyc || 35);
            const dataAtendimento = new Date(agora.getTime() - diasAtras * 86400000);
            const aptId = `apt-hist-${row.id}-${v}`;
            const valorDestaVisita = v === item.vis ? valorTotalCentavos - valorPorVisita * (item.vis - 1) : valorPorVisita;

            const apt = await prisma.agendamento.upsert({
                where: { id: aptId },
                update: {
                    profissionalId: pro.id,
                    servicoId: svc.id,
                    dataHora: dataAtendimento,
                    status: 'finalizado',
                },
                create: {
                    id: aptId,
                    salonId,
                    clienteId: row.id,
                    profissionalId: pro.id,
                    servicoId: svc.id,
                    dataHora: dataAtendimento,
                    duracaoMinutos: svc.duracaoMinutos,
                    status: 'finalizado',
                    origem: 'balcao',
                },
            });

            await prisma.pagamento.upsert({
                where: { id: `pag-hist-${apt.id}` },
                update: {
                    valorTotal: valorDestaVisita,
                    valorServicos: valorDestaVisita,
                    dataPagamento: dataAtendimento,
                },
                create: {
                    id: `pag-hist-${apt.id}`,
                    agendamentoId: apt.id,
                    formaPagamento: 'PIX',
                    valorTotal: valorDestaVisita,
                    valorServicos: valorDestaVisita,
                    dataPagamento: dataAtendimento,
                },
            });
        }

        // Faltas anteriores
        if (item.faltas > 0) {
            for (let f = 1; f <= item.faltas; f++) {
                const diasFalta = 15 * f + 5;
                const dataFalta = new Date(agora.getTime() - diasFalta * 86400000);
                const faltaAptId = `apt-falta-${row.id}-${f}`;
                await prisma.agendamento.upsert({
                    where: { id: faltaAptId },
                    update: { dataHora: dataFalta, status: 'nao_compareceu' },
                    create: {
                        id: faltaAptId,
                        salonId,
                        clienteId: row.id,
                        profissionalId: pro.id,
                        servicoId: svc.id,
                        dataHora: dataFalta,
                        duracaoMinutos: svc.duracaoMinutos,
                        status: 'nao_compareceu',
                        origem: 'link',
                    },
                });
            }
        }
    }

    // 8. AGENDA DE HOJE — 7 Atendimentos em estados variados:
    // (concluído, em atendimento, próximo, sem confirmar, falta)
    console.log('Criando agendamentos e comandas de HOJE...');

    // 8.1 Concluído 1: Renata Costa · Bruna · Corte · 09:00
    const cliRenata = clientesCriadas.get('Renata Costa');
    const aptHojeConcluido1 = await prisma.agendamento.upsert({
        where: { id: `apt-hoje-conc-1-${salonId}` },
        update: {
            dataHora: criarDataHoraLocal(hojeStr, '09:00'),
            status: 'finalizado',
            iniciadoEm: criarDataHoraLocal(hojeStr, '09:02'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '16:00'),
        },
        create: {
            id: `apt-hoje-conc-1-${salonId}`,
            salonId,
            clienteId: cliRenata.id,
            profissionalId: proBruna.id,
            servicoId: svcCorte.id,
            dataHora: criarDataHoraLocal(hojeStr, '09:00'),
            duracaoMinutos: 45,
            status: 'finalizado',
            iniciadoEm: criarDataHoraLocal(hojeStr, '09:02'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '16:00'),
            origem: 'balcao',
        },
    });
    await prisma.pagamento.upsert({
        where: { id: `pag-hoje-1-${salonId}` },
        update: {
            formaPagamento: 'PIX',
            valorServicos: 9000,
            valorGorjeta: 1000,
            valorTotal: 10000,
            dataPagamento: criarDataHoraLocal(hojeStr, '09:50'),
        },
        create: {
            id: `pag-hoje-1-${salonId}`,
            agendamentoId: aptHojeConcluido1.id,
            formaPagamento: 'PIX',
            valorServicos: 9000,
            valorGorjeta: 1000,
            valorTotal: 10000,
            dataPagamento: criarDataHoraLocal(hojeStr, '09:50'),
        },
    });

    // 8.2 Concluído 2: Bianca Rocha · Camila · Esmaltação em gel · 10:30
    const cliBianca = clientesCriadas.get('Bianca Rocha');
    const aptHojeConcluido2 = await prisma.agendamento.upsert({
        where: { id: `apt-hoje-conc-2-${salonId}` },
        update: {
            dataHora: criarDataHoraLocal(hojeStr, '10:30'),
            status: 'finalizado',
            iniciadoEm: criarDataHoraLocal(hojeStr, '10:31'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '17:00'),
        },
        create: {
            id: `apt-hoje-conc-2-${salonId}`,
            salonId,
            clienteId: cliBianca.id,
            profissionalId: proCamila.id,
            servicoId: svcManicure.id,
            dataHora: criarDataHoraLocal(hojeStr, '10:30'),
            duracaoMinutos: 60,
            status: 'finalizado',
            iniciadoEm: criarDataHoraLocal(hojeStr, '10:31'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '17:00'),
            origem: 'link',
        },
    });
    await prisma.pagamento.upsert({
        where: { id: `pag-hoje-2-${salonId}` },
        update: {
            formaPagamento: 'DEBITO',
            valorServicos: 8000,
            valorGorjeta: 1500,
            valorTotal: 9500,
            dataPagamento: criarDataHoraLocal(hojeStr, '11:35'),
        },
        create: {
            id: `pag-hoje-2-${salonId}`,
            agendamentoId: aptHojeConcluido2.id,
            formaPagamento: 'DEBITO',
            valorServicos: 8000,
            valorGorjeta: 1500,
            valorTotal: 9500,
            dataPagamento: criarDataHoraLocal(hojeStr, '11:35'),
        },
    });

    // 8.3 Concluído 3: Helena Dias · Bruna · Corte · 11:45 (pago em DINHEIRO -> gaveta)
    const cliHelena = clientesCriadas.get('Helena Dias');
    const aptHojeConcluido3 = await prisma.agendamento.upsert({
        where: { id: `apt-hoje-conc-3-${salonId}` },
        update: {
            dataHora: criarDataHoraLocal(hojeStr, '11:45'),
            status: 'finalizado',
            iniciadoEm: criarDataHoraLocal(hojeStr, '11:46'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '18:00'),
        },
        create: {
            id: `apt-hoje-conc-3-${salonId}`,
            salonId,
            clienteId: cliHelena.id,
            profissionalId: proBruna.id,
            servicoId: svcCorte.id,
            dataHora: criarDataHoraLocal(hojeStr, '11:45'),
            duracaoMinutos: 45,
            status: 'finalizado',
            iniciadoEm: criarDataHoraLocal(hojeStr, '11:46'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '18:00'),
            origem: 'balcao',
        },
    });
    await prisma.pagamento.upsert({
        where: { id: `pag-hoje-3-${salonId}` },
        update: {
            formaPagamento: 'DINHEIRO',
            valorServicos: 9000,
            valorGorjeta: 1000,
            valorTotal: 10000,
            dataPagamento: criarDataHoraLocal(hojeStr, '12:35'),
        },
        create: {
            id: `pag-hoje-3-${salonId}`,
            agendamentoId: aptHojeConcluido3.id,
            formaPagamento: 'DINHEIRO',
            valorServicos: 9000,
            valorGorjeta: 1000,
            valorTotal: 10000,
            dataPagamento: criarDataHoraLocal(hojeStr, '12:35'),
        },
    });

    // 8.4 Falta de hoje (nao_compareceu): Fernanda Lima · Bruna · 13:00
    const cliFernanda = clientesCriadas.get('Fernanda Lima');
    await prisma.agendamento.upsert({
        where: { id: `apt-hoje-falta-1-${salonId}` },
        update: {
            dataHora: criarDataHoraLocal(hojeStr, '13:00'),
            status: 'nao_compareceu',
        },
        create: {
            id: `apt-hoje-falta-1-${salonId}`,
            salonId,
            clienteId: cliFernanda.id,
            profissionalId: proBruna.id,
            servicoId: svcCorte.id,
            dataHora: criarDataHoraLocal(hojeStr, '13:00'),
            duracaoMinutos: 45,
            status: 'nao_compareceu',
            origem: 'link',
        },
    });

    // 8.5 Em Atendimento: Carla Mendes · Bruna · Coloração + Adicional · 14:00 (Comanda aberta!)
    const cliCarla = clientesCriadas.get('Carla Mendes');
    const aptHojeAtendimento = await prisma.agendamento.upsert({
        where: { id: `apt-hoje-atendimento-${salonId}` },
        update: {
            dataHora: criarDataHoraLocal(hojeStr, '14:00'),
            status: 'em_atendimento',
            chegadaEm: criarDataHoraLocal(hojeStr, '13:55'),
            iniciadoEm: criarDataHoraLocal(hojeStr, '14:02'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '20:00'),
        },
        create: {
            id: `apt-hoje-atendimento-${salonId}`,
            salonId,
            clienteId: cliCarla.id,
            profissionalId: proBruna.id,
            servicoId: svcColoracao.id,
            dataHora: criarDataHoraLocal(hojeStr, '14:00'),
            duracaoMinutos: 120,
            status: 'em_atendimento',
            chegadaEm: criarDataHoraLocal(hojeStr, '13:55'),
            iniciadoEm: criarDataHoraLocal(hojeStr, '14:02'),
            confirmadoEm: criarDataHoraLocal(ontemStr, '20:00'),
            origem: 'link',
        },
    });
    // Adicional vinculado na comanda
    await prisma.agendamentoAdicional.upsert({
        where: { id: 'adc-vinc-hoje-atendimento-1' },
        update: {
            agendamentoId: aptHojeAtendimento.id,
            adicionalId: adcTratamento.id,
            profissionalId: proBruna.id,
        },
        create: {
            id: 'adc-vinc-hoje-atendimento-1',
            agendamentoId: aptHojeAtendimento.id,
            adicionalId: adcTratamento.id,
            profissionalId: proBruna.id,
        },
    });

    // 8.6 Próximo / Chegou na recepção: Juliana Prado · Bruna · 16:15
    const cliJuliana = clientesCriadas.get('Juliana Prado');
    await prisma.agendamento.upsert({
        where: { id: `apt-hoje-proximo-${salonId}` },
        update: {
            dataHora: criarDataHoraLocal(hojeStr, '16:15'),
            status: 'agendado',
            chegadaEm: new Date(agora.getTime() - 5 * 60000), // chegou há 5 min
            confirmadoEm: new Date(agora.getTime() - 2 * 3600000), // confirmou hoje cedo
        },
        create: {
            id: `apt-hoje-proximo-${salonId}`,
            salonId,
            clienteId: cliJuliana.id,
            profissionalId: proBruna.id,
            servicoId: svcCorte.id,
            dataHora: criarDataHoraLocal(hojeStr, '16:15'),
            duracaoMinutos: 45,
            status: 'agendado',
            chegadaEm: new Date(agora.getTime() - 5 * 60000),
            confirmadoEm: new Date(agora.getTime() - 2 * 3600000),
            origem: 'link',
        },
    });

    // 8.7 Sem Confirmar (aguardando confirmação no WhatsApp): Débora Souza · Camila · 17:30
    const cliDebora = clientesCriadas.get('Débora Souza');
    await prisma.agendamento.upsert({
        where: { id: `apt-hoje-sem-confirmar-${salonId}` },
        update: {
            dataHora: criarDataHoraLocal(hojeStr, '17:30'),
            status: 'agendado',
            chegadaEm: null,
            confirmadoEm: null,
        },
        create: {
            id: `apt-hoje-sem-confirmar-${salonId}`,
            salonId,
            clienteId: cliDebora.id,
            profissionalId: proCamila.id,
            servicoId: svcManicure.id,
            dataHora: criarDataHoraLocal(hojeStr, '17:30'),
            duracaoMinutos: 60,
            status: 'agendado',
            chegadaEm: null,
            confirmadoEm: null,
            origem: 'link',
        },
    });

    // 9. CAIXA DE ONTEM FECHADO COM DIFERENÇA
    console.log('Criando caixa de ONTEM fechado com diferença...');

    // Pagamentos de ontem para compor as formas
    const cliPatrícia = clientesCriadas.get('Patrícia Lima');
    const aptOntem1 = await prisma.agendamento.upsert({
        where: { id: `apt-ontem-1-${salonId}` },
        update: { dataHora: criarDataHoraLocal(ontemStr, '10:00'), status: 'finalizado' },
        create: {
            id: `apt-ontem-1-${salonId}`,
            salonId,
            clienteId: cliPatrícia.id,
            profissionalId: proDani.id,
            servicoId: svcProgressiva.id,
            dataHora: criarDataHoraLocal(ontemStr, '10:00'),
            duracaoMinutos: 150,
            status: 'finalizado',
            origem: 'balcao',
        },
    });
    await prisma.pagamento.upsert({
        where: { id: `pag-ontem-1-${salonId}` },
        update: {
            formaPagamento: 'DINHEIRO',
            valorServicos: 24300,
            valorGorjeta: 0,
            valorTotal: 24300,
            dataPagamento: criarDataHoraLocal(ontemStr, '12:40'),
        },
        create: {
            id: `pag-ontem-1-${salonId}`,
            agendamentoId: aptOntem1.id,
            formaPagamento: 'DINHEIRO',
            valorServicos: 24300,
            valorGorjeta: 0,
            valorTotal: 24300,
            dataPagamento: criarDataHoraLocal(ontemStr, '12:40'),
        },
    });

    const cliMarina = clientesCriadas.get('Marina Alves');
    const aptOntem2 = await prisma.agendamento.upsert({
        where: { id: `apt-ontem-2-${salonId}` },
        update: { dataHora: criarDataHoraLocal(ontemStr, '14:00'), status: 'finalizado' },
        create: {
            id: `apt-ontem-2-${salonId}`,
            salonId,
            clienteId: cliMarina.id,
            profissionalId: proBruna.id,
            servicoId: svcColoracao.id,
            dataHora: criarDataHoraLocal(ontemStr, '14:00'),
            duracaoMinutos: 120,
            status: 'finalizado',
            origem: 'balcao',
        },
    });
    await prisma.pagamento.upsert({
        where: { id: `pag-ontem-2-${salonId}` },
        update: {
            formaPagamento: 'PIX',
            valorServicos: 38500,
            valorGorjeta: 0,
            valorTotal: 38500,
            dataPagamento: criarDataHoraLocal(ontemStr, '16:10'),
        },
        create: {
            id: `pag-ontem-2-${salonId}`,
            agendamentoId: aptOntem2.id,
            formaPagamento: 'PIX',
            valorServicos: 38500,
            valorGorjeta: 0,
            valorTotal: 38500,
            dataPagamento: criarDataHoraLocal(ontemStr, '16:10'),
        },
    });

    // Despesa da gaveta de ontem
    await prisma.despesa.upsert({
        where: { id: `desp-ontem-gaveta-${salonId}` },
        update: {
            valorCentavos: 3200,
            origem: 'gaveta',
            tipo: 'variavel',
            categoria: 'Limpeza e café',
            caixaData: ontemStr,
            pagaEm: criarDataHoraLocal(ontemStr, '15:30'),
        },
        create: {
            id: `desp-ontem-gaveta-${salonId}`,
            salonId,
            descricao: 'Café e água da recepção (ontem)',
            valorCentavos: 3200,
            origem: 'gaveta',
            tipo: 'variavel',
            categoria: 'Limpeza e café',
            competencia: competenciaAtual,
            caixaData: ontemStr,
            pagaEm: criarDataHoraLocal(ontemStr, '15:30'),
        },
    });

    // Registro de fechamento de caixa de ONTEM
    const dataOntemDate = new Date(`${ontemStr}T00:00:00Z`);
    const snapshotOntem = {
        data: ontemStr,
        fechado: true,
        entradas: [
            { forma: 'dinheiro', valor: 175, quantidade: 2 },
            { forma: 'pix', valor: 385, quantidade: 3 },
            { forma: 'debito', valor: 180, quantidade: 2 },
            { forma: 'credito_vista', valor: 310, quantidade: 2 },
            { forma: 'credito_parcelado', valor: 0, quantidade: 0 },
        ],
        pagamentos: [
            {
                pagamentoId: 'pag-ontem-1',
                ocorridoEm: `${ontemStr}T10:30:00.000Z`,
                cliente: { id: cliRenata.id, nome: 'Renata Costa' },
                servico: { id: svcCorte.id, nome: 'Corte Feminino' },
                profissional: { id: proBruna.id, nome: 'Bruna Hair' },
                forma: 'pix',
                valor: 130,
                gorjeta: 15,
            },
            {
                pagamentoId: 'pag-ontem-2',
                ocorridoEm: `${ontemStr}T15:30:00.000Z`,
                cliente: { id: cliHelena.id, nome: 'Helena Dias' },
                servico: { id: svcColoracao.id, nome: 'Coloração Completa' },
                profissional: { id: proBruna.id, nome: 'Bruna Hair' },
                forma: 'dinheiro',
                valor: 175,
                gorjeta: 0,
            },
        ],
        recebido: { valor: 1050, quantidade: 9 },
        gorjetas: 68,
        despesasDia: [
            { id: 'desp-ontem-gaveta', descricao: 'Café e água da recepção (ontem)', origem: 'gaveta', valor: 32 }
        ],
        despesasGaveta: 32,
        repasses: 0,
        comandasAbertas: [],
        trocoInicial: 100,
        esperado: [
            { forma: 'dinheiro', valor: 243 },
            { forma: 'pix', valor: 385 },
            { forma: 'debito', valor: 180 },
            { forma: 'credito_vista', valor: 310 },
            { forma: 'credito_parcelado', valor: 0 },
        ],
        fechamento: {
            fechadoEm: `${ontemStr}T22:15:00.000Z`,
            fechadoPor: { id: gestora.id, nome: 'Carla Gestora' },
            formas: [
                { forma: 'dinheiro', esperado: 243, informado: 223, diferenca: -20, motivo: 'Troco errado' },
                { forma: 'pix', esperado: 385, informado: 385, diferenca: 0, motivo: null },
                { forma: 'debito', esperado: 180, informado: 180, diferenca: 0, motivo: null },
                { forma: 'credito_vista', esperado: 310, informado: 310, diferenca: 0, motivo: null },
                { forma: 'credito_parcelado', esperado: 0, informado: 0, diferenca: 0, motivo: null },
            ],
        },
        tardios: [],
    };
    const fechamentoOntem = await prisma.fechamentoCaixa.upsert({
        where: { salonId_data: { salonId, data: dataOntemDate } },
        update: {
            totalCentavos: 111800,
            trocoInicial: 10000,
            despesasGaveta: 3200,
            fechadoPor: gestora.id,
            fechadoEm: criarDataHoraLocal(ontemStr, '22:15'),
            snapshot: snapshotOntem,
        },
        create: {
            salonId,
            data: dataOntemDate,
            totalCentavos: 111800,
            trocoInicial: 10000,
            despesasGaveta: 3200,
            fechadoPor: gestora.id,
            fechadoEm: criarDataHoraLocal(ontemStr, '22:15'),
            snapshot: snapshotOntem,
        },
    });

    // Formas de fechamento de ontem (dinheiro com diferença de -R$ 20,00 e motivo 'Troco errado')
    const formasOntem = [
        { forma: 'dinheiro', esperado: 24300, informado: 22300, diferenca: -2000, motivo: 'Troco errado' },
        { forma: 'pix', esperado: 38500, informado: 38500, diferenca: 0, motivo: null },
        { forma: 'debito', esperado: 18000, informado: 18000, diferenca: 0, motivo: null },
        { forma: 'credito_vista', esperado: 31000, informado: 31000, diferenca: 0, motivo: null },
        { forma: 'credito_parcelado', esperado: 0, informado: 0, diferenca: 0, motivo: null },
    ];
    for (const f of formasOntem) {
        await prisma.fechamentoCaixaForma.upsert({
            where: { fechamentoCaixaId_forma: { fechamentoCaixaId: fechamentoOntem.id, forma: f.forma } },
            update: {
                esperado: f.esperado,
                informado: f.informado,
                diferenca: f.diferenca,
                motivo: f.motivo,
            },
            create: {
                salonId,
                fechamentoCaixaId: fechamentoOntem.id,
                forma: f.forma,
                esperado: f.esperado,
                informado: f.informado,
                diferenca: f.diferenca,
                motivo: f.motivo,
            },
        });
    }

    // 10. DESPESAS DO MÊS ATUAL (fixas e variáveis com categorias)
    console.log('Criando despesas do mês atual...');
    const despesasMes = [
        { id: `desp-aluguel-${salonId}-${competenciaAtual}`, desc: 'Aluguel do Salão', val: 280000, orig: 'pix', tipo: 'fixa', cat: 'Aluguel', dia: '05' },
        { id: `desp-contador-${salonId}-${competenciaAtual}`, desc: 'Contador Mensal', val: 40000, orig: 'pix', tipo: 'fixa', cat: 'Contador', dia: '10' },
        { id: `desp-internet-${salonId}-${competenciaAtual}`, desc: 'Internet e Fechou', val: 38000, orig: 'cartao', tipo: 'fixa', cat: 'Internet e sistema', dia: '15' },
        { id: `desp-luz-agua-${salonId}-${competenciaAtual}`, desc: 'Luz e água (Celesc/Samae)', val: 62000, orig: 'pix', tipo: 'fixa', cat: 'Luz e água', dia: '12' },
        { id: `desp-produtos-${salonId}-${competenciaAtual}`, desc: 'Produtos · Coloração e químicas', val: 98000, orig: 'pix', tipo: 'variavel', cat: 'Produtos', dia: '02' },
        { id: `desp-cafe-hoje-${salonId}`, desc: 'Café e água da recepção', val: 3200, orig: 'gaveta', tipo: 'variavel', cat: 'Limpeza e café', dia: hojeStr.slice(8, 10), caixaData: hojeStr },
        { id: `desp-algodao-hoje-${salonId}`, desc: 'Reposição de algodão e descartáveis', val: 4800, orig: 'gaveta', tipo: 'variavel', cat: 'Produtos', dia: hojeStr.slice(8, 10), caixaData: hojeStr },
        { id: `desp-limpeza-${salonId}-${competenciaAtual}`, desc: 'Limpeza geral e lavanderia', val: 42800, orig: 'pix', tipo: 'variavel', cat: 'Limpeza e café', dia: '01' },
    ];

    for (const d of despesasMes) {
        const diaStr = `${competenciaAtual}-${d.dia}`;
        await prisma.despesa.upsert({
            where: { id: d.id },
            update: {
                descricao: d.desc,
                valorCentavos: d.val,
                origem: d.orig,
                tipo: d.tipo,
                categoria: d.cat,
                caixaData: d.caixaData ?? null,
                pagaEm: criarDataHoraLocal(diaStr, '11:00'),
            },
            create: {
                id: d.id,
                salonId,
                descricao: d.desc,
                valorCentavos: d.val,
                origem: d.orig,
                tipo: d.tipo,
                categoria: d.cat,
                competencia: competenciaAtual,
                caixaData: d.caixaData ?? null,
                pagaEm: criarDataHoraLocal(diaStr, '11:00'),
            },
        });
    }

    // Despesas Recorrentes cadastradas
    const recorrentes = [
        { id: `rec-aluguel-${salonId}`, desc: 'Aluguel do Salão', val: 280000, dia: 5, orig: 'pix', cat: 'Aluguel' },
        { id: `rec-contador-${salonId}`, desc: 'Contador', val: 40000, dia: 10, orig: 'pix', cat: 'Contador' },
        { id: `rec-internet-${salonId}`, desc: 'Internet e Fechou', val: 38000, dia: 15, orig: 'cartao', cat: 'Internet e sistema' },
        { id: `rec-luz-${salonId}`, desc: 'Luz (Celesc)', val: null, dia: 12, orig: 'pix', cat: 'Luz e água' },
        { id: `rec-agua-${salonId}`, desc: 'Água (Samae)', val: null, dia: 14, orig: 'pix', cat: 'Luz e água' },
    ];
    for (const r of recorrentes) {
        await prisma.despesaRecorrente.upsert({
            where: { id: r.id },
            update: {
                descricao: r.desc,
                valorCentavos: r.val,
                diaDoMes: r.dia,
                origem: r.orig,
                categoria: r.cat,
                ativa: true,
            },
            create: {
                id: r.id,
                salonId,
                descricao: r.desc,
                valorCentavos: r.val,
                diaDoMes: r.dia,
                origem: r.orig,
                categoria: r.cat,
                ativa: true,
            },
        });
    }

    // 11. MOVIMENTAÇÃO NO MÊS ANTERIOR (para variação e comparativo)
    console.log(`Criando movimentação do mês anterior (${competenciaAnterior})...`);
    for (let dia = 1; dia <= 25; dia += 2) {
        const diaMesAntStr = `${competenciaAnterior}-${String(dia).padStart(2, '0')}`;
        const dataApt = criarDataHoraLocal(diaMesAntStr, '14:30');
        const aptAntId = `apt-ant-${dia}-${salonId}`;
        const pagAntId = `pag-ant-${dia}-${salonId}`;

        await prisma.agendamento.upsert({
            where: { id: aptAntId },
            update: { dataHora: dataApt, status: 'finalizado' },
            create: {
                id: aptAntId,
                salonId,
                clienteId: cliRenata.id,
                profissionalId: proBruna.id,
                servicoId: svcColoracao.id,
                dataHora: dataApt,
                duracaoMinutos: 120,
                status: 'finalizado',
                origem: 'balcao',
            },
        });

        await prisma.pagamento.upsert({
            where: { id: pagAntId },
            update: {
                formaPagamento: 'PIX',
                valorServicos: 18000,
                valorGorjeta: 2000,
                valorTotal: 20000,
                dataPagamento: dataApt,
            },
            create: {
                id: pagAntId,
                agendamentoId: aptAntId,
                formaPagamento: 'PIX',
                valorServicos: 18000,
                valorGorjeta: 2000,
                valorTotal: 20000,
                dataPagamento: dataApt,
            },
        });
    }

    // Despesas do mês anterior
    await prisma.despesa.upsert({
        where: { id: `desp-aluguel-${salonId}-${competenciaAnterior}` },
        update: { valorCentavos: 280000 },
        create: {
            id: `desp-aluguel-${salonId}-${competenciaAnterior}`,
            salonId,
            descricao: 'Aluguel do Salão',
            valorCentavos: 280000,
            origem: 'pix',
            tipo: 'fixa',
            categoria: 'Aluguel',
            competencia: competenciaAnterior,
            pagaEm: criarDataHoraLocal(`${competenciaAnterior}-05`, '10:00'),
        },
    });

    // 12. LEDGER E HISTÓRICO DA PROFISSIONAL (Bruna e Camila)
    console.log('Criando lançamentos no Ledger e histórico da profissional...');

    // Repasse pago ontem para Bruna (R$ 410,00 pago via Pix)
    await prisma.ledger.upsert({
        where: { id: `ledger-repasse-bruna-ontem-${salonId}` },
        update: {
            valor: -41000,
            formaSaida: 'PIX',
            createdAt: criarDataHoraLocal(ontemStr, '17:00'),
        },
        create: {
            id: `ledger-repasse-bruna-ontem-${salonId}`,
            salonId,
            tipoMovimento: 'pagamento_profissional',
            descricao: 'Repasse: Bruna',
            valor: -41000,
            formaSaida: 'PIX',
            profissionalId: proBruna.id,
            createdAt: criarDataHoraLocal(ontemStr, '17:00'),
        },
    });

    // Repasse pago para Camila na semana passada (R$ 380,00 via Pix)
    await prisma.ledger.upsert({
        where: { id: `ledger-repasse-camila-${salonId}` },
        update: {
            valor: -38000,
            formaSaida: 'PIX',
            createdAt: new Date(agora.getTime() - 5 * 86400000),
        },
        create: {
            id: `ledger-repasse-camila-${salonId}`,
            salonId,
            tipoMovimento: 'pagamento_profissional',
            descricao: 'Repasse: Camila',
            valor: -38000,
            formaSaida: 'PIX',
            profissionalId: proCamila.id,
            createdAt: new Date(agora.getTime() - 5 * 86400000),
        },
    });

    // Comissões de hoje no Ledger para Bruna (para "3 atendimentos de hoje + gorjetas")
    const comissoesHojeBruna = [
        { id: `ledger-comissao-bruna-1-${salonId}`, aptId: aptHojeConcluido1.id, desc: 'Renata Costa · Corte Feminino', val: 4500, gorjeta: 1000 },
        { id: `ledger-comissao-bruna-2-${salonId}`, aptId: aptHojeConcluido3.id, desc: 'Helena Dias · Corte Feminino', val: 4500, gorjeta: 1000 },
    ];
    for (const c of comissoesHojeBruna) {
        await prisma.ledger.upsert({
            where: { id: c.id },
            update: { valor: -(c.val + c.gorjeta), createdAt: criarDataHoraLocal(hojeStr, '10:00') },
            create: {
                id: c.id,
                salonId,
                agendamentoId: c.aptId,
                tipoMovimento: 'comissao_profissional',
                descricao: c.desc,
                valor: -(c.val + c.gorjeta),
                profissionalId: proBruna.id,
                createdAt: criarDataHoraLocal(hojeStr, '10:00'),
            },
        });
    }

    // 13. LISTA DE ESPERA (oferta ativa hoje para Sofia + aguardando para Vitória)
    console.log('Criando lista de espera...');
    const cliSofia = clientesCriadas.get('Sofia Andrade');
    const cliVitoria = clientesCriadas.get('Vitória Nunes');

    await prisma.listaEspera.upsert({
        where: { id: `lista-espera-1-${salonId}` },
        update: {
            data: hojeStr,
            periodo: 'tarde',
            posicao: 1,
            status: 'avisada',
            avisadaEm: new Date(agora.getTime() - 10 * 60000),
            expiraEm: new Date(agora.getTime() + 20 * 60000),
            reservadoAte: new Date(agora.getTime() + 20 * 60000),
            inicioOferta: '15:30',
            duracaoOfertaMin: 120,
            profissionalOfertaId: proBruna.id,
        },
        create: {
            id: `lista-espera-1-${salonId}`,
            salonId,
            clienteId: cliSofia.id,
            servicoId: svcColoracao.id,
            profissionalId: proBruna.id,
            data: hojeStr,
            periodo: 'tarde',
            posicao: 1,
            status: 'avisada',
            avisadaEm: new Date(agora.getTime() - 10 * 60000),
            expiraEm: new Date(agora.getTime() + 20 * 60000),
            reservadoAte: new Date(agora.getTime() + 20 * 60000),
            inicioOferta: '15:30',
            duracaoOfertaMin: 120,
            profissionalOfertaId: proBruna.id,
        },
    });

    await prisma.listaEspera.upsert({
        where: { id: `lista-espera-2-${salonId}` },
        update: {
            data: hojeStr,
            periodo: 'manha',
            posicao: 2,
            status: 'aguardando',
        },
        create: {
            id: `lista-espera-2-${salonId}`,
            salonId,
            clienteId: cliVitoria.id,
            servicoId: svcManicure.id,
            data: hojeStr,
            periodo: 'manha',
            posicao: 2,
            status: 'aguardando',
        },
    });

    // 14. NOTIFICAÇÕES DA EQUIPE (4 notificações fiéis ao lab)
    console.log('Criando notificações da equipe...');
    await prisma.notificacaoEquipe.deleteMany({ where: { salonId, destinatarioUsuarioId: gestora.id } });
    await prisma.notificacaoEquipe.createMany({
        data: [
            {
                id: `notif-1-${salonId}`,
                salonId,
                destinatarioUsuarioId: gestora.id,
                tipo: 'reserva.nova',
                recursoId: 'agendamento-sofia',
                criadoEm: new Date(agora.getTime() - 15 * 60000),
                lidaEm: null,
            },
            {
                id: `notif-2-${salonId}`,
                salonId,
                destinatarioUsuarioId: gestora.id,
                tipo: 'reserva.cancelada',
                recursoId: 'agendamento-fernanda',
                criadoEm: new Date(agora.getTime() - 45 * 60000),
                lidaEm: null,
            },
            {
                id: `notif-3-${salonId}`,
                salonId,
                destinatarioUsuarioId: gestora.id,
                tipo: 'mensagem.falhou',
                recursoId: 'msg-luana',
                criadoEm: new Date(agora.getTime() - 90 * 60000),
                lidaEm: new Date(agora.getTime() - 30 * 60000),
            },
            {
                id: `notif-4-${salonId}`,
                salonId,
                destinatarioUsuarioId: gestora.id,
                tipo: 'caixa.diferenca',
                recursoId: 'caixa-ontem',
                criadoEm: criarDataHoraLocal(ontemStr, '22:16'),
                lidaEm: criarDataHoraLocal(ontemStr, '22:30'),
            },
        ],
    });

    console.log('Seed demo concluído com sucesso e 100% idempotente!');
}

main()
    .catch((e) => {
        console.error('Erro ao executar seed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
