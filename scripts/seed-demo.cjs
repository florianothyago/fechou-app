"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt = require("bcryptjs");
const databaseUrl = process.env.DATABASE_URL || '';
// ── Guardrails estritos de segurança ─────────────────────────
if (!databaseUrl.includes('127.0.0.1:55434')) {
    console.error('ERRO FATAL: scripts/seed-demo.ts RECUSA rodar fora do banco local (127.0.0.1:55434).');
    console.error(`DATABASE_URL atual: ${databaseUrl}`);
    process.exit(1);
}
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('Iniciando seed demo no banco local (127.0.0.1:55434)...');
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
    // 2. Usuário Gestora
    await prisma.usuario.upsert({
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
    // 3. Usuário Recepcionista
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
    // 4. 3 Profissionais (Bruna e Camila comissionadas, Dani sublocada)
    async function upsertPro(nome, apelido, whatsapp, especialidade, tipoVinculo, aluguelMensal = 0) {
        const existing = await prisma.profissional.findFirst({ where: { salonId, apelido } });
        if (existing) {
            return prisma.profissional.update({
                where: { id: existing.id },
                data: { nome, whatsapp, especialidade, tipoVinculo, aluguelMensal, ativo: true },
            });
        }
        return prisma.profissional.create({
            data: { salonId, nome, apelido, whatsapp, especialidade, tipoVinculo, aluguelMensal, ativo: true },
        });
    }
    const proBruna = await upsertPro('Bruna Hair', 'bruna', '47999990002', 'Cabelo e Coloração', 'comissionada');
    const proCamila = await upsertPro('Camila Nails', 'camila', '47999990003', 'Manicure e Alongamento', 'comissionada');
    const proDani = await upsertPro('Dani Mechas', 'dani', '47999990004', 'Loiras e Mechas', 'sublocada', 120000);
    // 4b. Usuários Profissionais (Bruna, Camila, Dani)
    await prisma.usuario.upsert({
        where: { email: 'bruna@fechou.local' },
        update: {
            nome: 'Bruna Hair',
            senha: senhaHash,
            papel: 'profissional',
            salonId,
            profissionalId: proBruna.id,
        },
        create: {
            email: 'bruna@fechou.local',
            nome: 'Bruna Hair',
            senha: senhaHash,
            papel: 'profissional',
            salonId,
            profissionalId: proBruna.id,
        },
    });
    await prisma.usuario.upsert({
        where: { email: 'camila@fechou.local' },
        update: {
            nome: 'Camila Nails',
            senha: senhaHash,
            papel: 'profissional',
            salonId,
            profissionalId: proCamila.id,
        },
        create: {
            email: 'camila@fechou.local',
            nome: 'Camila Nails',
            senha: senhaHash,
            papel: 'profissional',
            salonId,
            profissionalId: proCamila.id,
        },
    });
    await prisma.usuario.upsert({
        where: { email: 'dani@fechou.local' },
        update: {
            nome: 'Dani Mechas',
            senha: senhaHash,
            papel: 'profissional',
            salonId,
            profissionalId: proDani.id,
        },
        create: {
            email: 'dani@fechou.local',
            nome: 'Dani Mechas',
            senha: senhaHash,
            papel: 'profissional',
            salonId,
            profissionalId: proDani.id,
        },
    });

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
        update: { saldoAPagar: 48000, salonId },
        create: { profissionalId: proDani.id, salonId, saldoAPagar: 48000 },
    });
    // 5. Régua de comissão padrão do salão
    const reguaPadrao = await prisma.reguaComissao.upsert({
        where: { id: `regua-padrao-${salonId}` },
        update: {
            nome: 'Padrão Salão 50%',
            percentualA: 50,
            percentualB: 50,
            percentualC: 50,
        },
        create: {
            id: `regua-padrao-${salonId}`,
            salonId,
            nome: 'Padrão Salão 50%',
            percentualA: 50,
            percentualB: 50,
            percentualC: 50,
        },
    });
    // 6. Serviços por categoria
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

    // Vínculos de régua com serviço
    for (const s of [svcColoracao, svcCorte, svcManicure, svcProgressiva]) {
        await prisma.reguaServico.upsert({
            where: { reguaId_servicoId: { reguaId: reguaPadrao.id, servicoId: s.id } },
            update: {},
            create: { salonId, reguaId: reguaPadrao.id, servicoId: s.id },
        });
    }
    // Habilitações (quem faz cada serviço)
    const habilitacoes = [
        { pro: proBruna, svc: svcColoracao },
        { pro: proDani, svc: svcColoracao },
        { pro: proBruna, svc: svcCorte },
        { pro: proCamila, svc: svcManicure },
        { pro: proDani, svc: svcProgressiva },
    ];
    for (const h of habilitacoes) {
        await prisma.profissionalServico.upsert({
            where: {
                salonId_profissionalId_servicoId: {
                    salonId,
                    profissionalId: h.pro.id,
                    servicoId: h.svc.id,
                },
            },
            update: {},
            create: {
                salonId,
                profissionalId: h.pro.id,
                servicoId: h.svc.id,
            },
        });
    }

    // 7. Base de 20 clientes do Lab (datas, ritmos, faltas, serviços e gastos variados)
    const clientesLab = [
        { nome: 'Renata Costa', tel: '47984509921', vis: 7, last: 58, cyc: 35, svc: 'Coloração', pro: 'Bruna', spent: 1890, orig: 'Instagram', bdayDia: 14, bdayMes: 3, faltas: 0, cuidado: 'Couro cabeludo sensível, evitar amônia pura' },
        { nome: 'Bianca Rocha', tel: '47996013348', vis: 4, last: 56, cyc: 40, svc: 'Esmaltação em gel', pro: 'Camila', spent: 410, orig: 'Indicação', bdayDia: 2, bdayMes: 7, faltas: 0 },
        { nome: 'Helena Dias', tel: '47997021187', vis: 6, last: 52, cyc: 48, svc: 'Corte', pro: 'Bruna', spent: 520, orig: 'Google', bdayDia: 21, bdayMes: 1, faltas: 0 },
        { nome: 'Vitória Nunes', tel: '47988230045', vis: 3, last: 31, cyc: 30, svc: 'Esmaltação em gel', pro: 'Camila', spent: 160, orig: 'Instagram', bdayDia: 9, bdayMes: 12, faltas: 0 },
        { nome: 'Fernanda Lima', tel: '47991887713', vis: 1, last: 62, cyc: 60, svc: 'Corte', pro: 'Bruna', spent: 80, orig: 'Passei na frente', bdayDia: null, bdayMes: null, faltas: 1 },
        { nome: 'Patrícia Lima', tel: '47989112290', vis: 9, last: 71, cyc: 45, svc: 'Progressiva', pro: 'Dani', spent: 2140, orig: 'Indicação', bdayDia: 30, bdayMes: 5, faltas: 2 },
        { nome: 'Aline Martins', tel: '47995406621', vis: 12, last: 33, cyc: 30, svc: 'Corte', pro: 'Bruna', spent: 1320, orig: 'Instagram', bdayDia: 11, bdayMes: 8, faltas: 0, optOut: true },
        { nome: 'Gabi Fontes', tel: '', vis: 8, last: 38, cyc: 36, svc: 'Esmaltação em gel', pro: 'Camila', spent: 390, orig: 'Indicação', bdayDia: null, bdayMes: null, faltas: 1 },
        { nome: 'Juliana Prado', tel: '47993554410', vis: 3, last: 49, cyc: 42, svc: 'Corte', pro: 'Bruna', spent: 270, orig: 'Google', bdayDia: 17, bdayMes: 4, faltas: 0 },
        { nome: 'Carla Mendes', tel: '47998124410', vis: 9, last: 28, cyc: 30, svc: 'Coloração', pro: 'Bruna', spent: 1780, orig: 'Instagram', bdayDia: 1, bdayMes: 11, faltas: 0, cuidado: 'Alergia a esmalte tradicional, usar hipoalergênico' },
        { nome: 'Kátia Moura', tel: '47991356672', vis: 6, last: 105, cyc: 70, svc: 'Progressiva', pro: 'Dani', spent: 1080, orig: 'Instagram', bdayDia: 25, bdayMes: 9, faltas: 0 },
        { nome: 'Débora Souza', tel: '47992775540', vis: 15, last: 16, cyc: 21, svc: 'Corte', pro: 'Bruna', spent: 960, orig: 'Indicação', bdayDia: 6, bdayMes: 6, faltas: 0 },
        { nome: 'Luana Ribeiro', tel: '47987603321', vis: 5, last: 26, cyc: 30, svc: 'Esmaltação em gel', pro: 'Camila', spent: 240, orig: 'Instagram', bdayDia: 2, bdayMes: 11, faltas: 0 },
        { nome: 'Marina Alves', tel: '47988771203', vis: 11, last: 1, cyc: 35, svc: 'Coloração', pro: 'Bruna', spent: 2020, orig: 'Google', bdayDia: 19, bdayMes: 2, faltas: 0 },
        { nome: 'Sofia Andrade', tel: '47990218876', vis: 2, last: 12, cyc: 50, svc: 'Corte', pro: 'Bruna', spent: 160, orig: 'Instagram', bdayDia: 29, bdayMes: 10, faltas: 0 },
        { nome: 'Tatiane Rocha', tel: '47983341209', vis: 1, last: 9, cyc: 45, svc: 'Esmaltação em gel', pro: 'Camila', spent: 90, orig: 'Instagram', bdayDia: 28, bdayMes: 10, faltas: 0 },
        { nome: 'Larissa Manoela', tel: '47995551122', vis: 4, last: 18, cyc: 40, svc: 'Coloração', pro: 'Bruna', spent: 780, orig: 'Instagram', bdayDia: 15, bdayMes: 10, faltas: 0 },
        { nome: 'Amanda Silva', tel: '47994443322', vis: 5, last: 42, cyc: 35, svc: 'Corte', pro: 'Bruna', spent: 450, orig: 'Indicação', bdayDia: 5, bdayMes: 11, faltas: 0 },
        { nome: 'Priscila Santos', tel: '47993332211', vis: 3, last: 65, cyc: 45, svc: 'Esmaltação em gel', pro: 'Camila', spent: 240, orig: 'Google', bdayDia: 12, bdayMes: 11, faltas: 1 },
        { nome: 'Letícia Fernandes', tel: '47992221100', vis: 2, last: 80, cyc: 45, svc: 'Corte', pro: 'Dani', spent: 180, orig: 'Instagram', bdayDia: 20, bdayMes: 12, faltas: 0 },
    ];
    const getPro = (proNome) => {
        if (proNome === 'Camila')
            return proCamila;
        if (proNome === 'Dani')
            return proDani;
        return proBruna;
    };
    const getSvc = (svcNome) => {
        if (svcNome === 'Coloração')
            return svcColoracao;
        if (svcNome === 'Esmaltação em gel')
            return svcManicure;
        if (svcNome === 'Progressiva')
            return svcProgressiva;
        return svcCorte;
    };
    const agora = new Date();
    for (let i = 0; i < clientesLab.length; i++) {
        const item = clientesLab[i];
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
        }
        else {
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
        if (item.cuidado) {
            const temCuidado = await prisma.clienteCuidado.findFirst({ where: { salonId, clienteId: row.id } });
            if (!temCuidado) {
                await prisma.clienteCuidado.create({
                    data: {
                        salonId,
                        clienteId: row.id,
                        tipo: 'alergia',
                        texto: item.cuidado,
                        consentimentoEm: new Date(),
                        consentimentoOrigem: 'balcao',
                    },
                });
            }
        }
        // 8. Atendimentos concluídos com datas, serviços e gastos específicos
        const pro = getPro(item.pro);
        const svc = getSvc(item.svc);
        const valorTotalCentavos = Math.round(item.spent * 100);
        const valorPorVisita = Math.round(valorTotalCentavos / item.vis);
        for (let v = 1; v <= item.vis; v++) {
            // O mais recente (v === 1) tem data exata: agora - last dias
            const diasAtras = v === 1 ? item.last : item.last + (v - 1) * (item.cyc || 35);
            const dataAtendimento = new Date(agora.getTime() - diasAtras * 86400000);
            const aptId = `apt-hist-${row.id}-${v}`;
            // O último pagamento ajusta para fechar o valor total exato
            const valorDestaVisita = v === item.vis
                ? valorTotalCentavos - valorPorVisita * (item.vis - 1)
                : valorPorVisita;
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
            const pagId = `pag-hist-${apt.id}`;
            await prisma.pagamento.upsert({
                where: { id: pagId },
                update: {
                    valorTotal: valorDestaVisita,
                    valorServicos: valorDestaVisita,
                    dataPagamento: dataAtendimento,
                },
                create: {
                    id: pagId,
                    agendamentoId: apt.id,
                    formaPagamento: 'PIX',
                    valorTotal: valorDestaVisita,
                    valorServicos: valorDestaVisita,
                    dataPagamento: dataAtendimento,
                },
            });
        }
        // 9. Faltas recentes (nao_compareceu)
        if (item.faltas > 0) {
            for (let f = 1; f <= item.faltas; f++) {
                const diasFalta = 15 * f + 5;
                const dataFalta = new Date(agora.getTime() - diasFalta * 86400000);
                const faltaAptId = `apt-falta-${row.id}-${f}`;
                await prisma.agendamento.upsert({
                    where: { id: faltaAptId },
                    update: {
                        dataHora: dataFalta,
                        status: 'nao_compareceu',
                    },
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
    // 10. Comandas FECHADAS de hoje (vários horários, formas de pagamento e gorjetas)
    const hojeStr = agora.toISOString().slice(0, 10);
    const competenciaAtual = hojeStr.slice(0, 7);
    const comandasHoje = [
        {
            id: `apt-hoje-fechada-1-${salonId}`,
            clienteNome: 'Renata Costa',
            pro: proBruna,
            svc: svcColoracao,
            horaOffsetHoras: -6,
            forma: 'pix',
            valorServico: 18000,
            gorjeta: 2000,
        },
        {
            id: `apt-hoje-fechada-2-${salonId}`,
            clienteNome: 'Bianca Rocha',
            pro: proCamila,
            svc: svcManicure,
            horaOffsetHoras: -4.5,
            forma: 'credito_vista',
            valorServico: 8000,
            gorjeta: 1500,
        },
        {
            id: `apt-hoje-fechada-3-${salonId}`,
            clienteNome: 'Helena Dias',
            pro: proBruna,
            svc: svcCorte,
            horaOffsetHoras: -3,
            forma: 'dinheiro',
            valorServico: 9000,
            gorjeta: 1000,
        },
        {
            id: `apt-hoje-fechada-4-${salonId}`,
            clienteNome: 'Patrícia Lima',
            pro: proDani,
            svc: svcProgressiva,
            horaOffsetHoras: -1.5,
            forma: 'debito',
            valorServico: 24000,
            gorjeta: 2500,
        },
        {
            id: `apt-hoje-fechada-5-${salonId}`,
            clienteNome: 'Débora Souza',
            pro: proBruna,
            svc: svcCorte,
            horaOffsetHoras: -0.5,
            forma: 'pix',
            valorServico: 9000,
            gorjeta: 0,
        },
    ];
    for (const c of comandasHoje) {
        const cliRow = await prisma.cliente.findFirst({ where: { salonId, nome: c.clienteNome } });
        if (cliRow) {
            const dataHoraApt = new Date(agora.getTime() + c.horaOffsetHoras * 3600000);
            const apt = await prisma.agendamento.upsert({
                where: { id: c.id },
                update: {
                    dataHora: dataHoraApt,
                    status: 'finalizado',
                    profissionalId: c.pro.id,
                    servicoId: c.svc.id,
                },
                create: {
                    id: c.id,
                    salonId,
                    clienteId: cliRow.id,
                    profissionalId: c.pro.id,
                    servicoId: c.svc.id,
                    dataHora: dataHoraApt,
                    duracaoMinutos: c.svc.duracaoMinutos,
                    status: 'finalizado',
                    origem: 'balcao',
                },
            });
            await prisma.pagamento.upsert({
                where: { id: `pag-${apt.id}` },
                update: {
                    formaPagamento: c.forma,
                    valorServicos: c.valorServico,
                    valorGorjeta: c.gorjeta,
                    valorTotal: c.valorServico + c.gorjeta,
                    dataPagamento: dataHoraApt,
                },
                create: {
                    id: `pag-${apt.id}`,
                    agendamentoId: apt.id,
                    formaPagamento: c.forma,
                    valorServicos: c.valorServico,
                    valorGorjeta: c.gorjeta,
                    valorTotal: c.valorServico + c.gorjeta,
                    dataPagamento: dataHoraApt,
                },
            });
        }
    }
    // 11. Agendamentos ativos para Hoje (em atendimento, na espera, próximos)
    const carlaRow = await prisma.cliente.findFirst({ where: { salonId, nome: 'Carla Mendes' } });
    if (carlaRow) {
        await prisma.agendamento.upsert({
            where: { id: `apt-hoje-atendimento-${salonId}` },
            update: {
                status: 'em_atendimento',
                dataHora: new Date(agora.getTime() - 20 * 60000), // começou há 20 min
                iniciadoEm: new Date(agora.getTime() - 20 * 60000),
            },
            create: {
                id: `apt-hoje-atendimento-${salonId}`,
                salonId,
                clienteId: carlaRow.id,
                profissionalId: proBruna.id,
                servicoId: svcColoracao.id,
                dataHora: new Date(agora.getTime() - 20 * 60000),
                iniciadoEm: new Date(agora.getTime() - 20 * 60000),
                duracaoMinutos: 120,
                status: 'em_atendimento',
                origem: 'link',
            },
        });
    }
    const julianaRow = await prisma.cliente.findFirst({ where: { salonId, nome: 'Juliana Prado' } });
    if (julianaRow) {
        await prisma.agendamento.upsert({
            where: { id: `apt-hoje-confirmado-${salonId}` },
            update: {
                status: 'agendado',
                dataHora: new Date(agora.getTime() + 10 * 60000),
                chegadaEm: new Date(agora.getTime() - 5 * 60000),
            },
            create: {
                id: `apt-hoje-confirmado-${salonId}`,
                salonId,
                clienteId: julianaRow.id,
                profissionalId: proBruna.id,
                servicoId: svcCorte.id,
                dataHora: new Date(agora.getTime() + 10 * 60000),
                chegadaEm: new Date(agora.getTime() - 5 * 60000),
                duracaoMinutos: 45,
                status: 'agendado',
                origem: 'link',
            },
        });
    }
    const katiaRow = await prisma.cliente.findFirst({ where: { salonId, nome: 'Kátia Moura' } });
    if (katiaRow) {
        await prisma.agendamento.upsert({
            where: { id: `apt-hoje-agendado-${salonId}` },
            update: {
                status: 'agendado',
                dataHora: new Date(agora.getTime() + 60 * 60000), // daqui a 1h
                chegadaEm: null,
            },
            create: {
                id: `apt-hoje-agendado-${salonId}`,
                salonId,
                clienteId: katiaRow.id,
                profissionalId: proDani.id,
                servicoId: svcProgressiva.id,
                dataHora: new Date(agora.getTime() + 60 * 60000),
                duracaoMinutos: 150,
                status: 'agendado',
                origem: 'link',
            },
        });
    }
    // 12. Despesas de HOJE e do mês
    const despesasHoje = [
        {
            id: `desp-copa-hoje-${salonId}`,
            descricao: 'Café, açúcar e cápsulas da recepção',
            valorCentavos: 6800, // R$ 68,00
            origem: 'CAIXA_FISICO',
            tipo: 'variavel',
        },
        {
            id: `desp-toalhas-hoje-${salonId}`,
            descricao: 'Reposição de toalhas e descartáveis',
            valorCentavos: 12500, // R$ 125,00
            origem: 'CONTA_BANCARIA',
            tipo: 'variavel',
        },
        {
            id: `desp-agua-hoje-${salonId}`,
            descricao: 'Água mineral galão 20L',
            valorCentavos: 2400, // R$ 24,00
            origem: 'CAIXA_FISICO',
            tipo: 'fixa',
        },
    ];
    for (const d of despesasHoje) {
        await prisma.despesa.upsert({
            where: { id: d.id },
            update: {
                valorCentavos: d.valorCentavos,
                origem: d.origem,
                tipo: d.tipo,
                caixaData: hojeStr,
                pagaEm: agora,
            },
            create: {
                id: d.id,
                salonId,
                descricao: d.descricao,
                valorCentavos: d.valorCentavos,
                origem: d.origem,
                tipo: d.tipo,
                competencia: competenciaAtual,
                caixaData: hojeStr,
                pagaEm: agora,
            },
        });
    }
    // Despesa fixa mensal
    await prisma.despesa.upsert({
        where: { id: `desp-luz-${salonId}` },
        update: {
            valorCentavos: 45000,
            pagaEm: new Date(agora.getTime() - 5 * 86400000),
        },
        create: {
            id: `desp-luz-${salonId}`,
            salonId,
            descricao: 'Energia Elétrica (Celesc)',
            origem: 'CONTA_BANCARIA',
            tipo: 'fixa',
            competencia: competenciaAtual,
            valorCentavos: 45000,
            pagaEm: new Date(agora.getTime() - 5 * 86400000),
        },
    });

    // Notificações da equipe (desk-02-notificacoes: 4 itens fiéis ao lab)
    const gestora = await prisma.usuario.findUnique({ where: { email: 'demo@fechou.local' } });
    if (gestora) {
        await prisma.notificacaoEquipe.deleteMany({ where: { salonId, destinatarioUsuarioId: gestora.id } });
        await prisma.notificacaoEquipe.createMany({
            data: [
                {
                    id: `notif-1-${salonId}`,
                    salonId,
                    destinatarioUsuarioId: gestora.id,
                    tipo: 'reserva.nova',
                    recursoId: 'agendamento-sofia',
                    criadoEm: new Date(agora.getTime() - 5 * 60_000),
                    lidaEm: null,
                },
                {
                    id: `notif-2-${salonId}`,
                    salonId,
                    destinatarioUsuarioId: gestora.id,
                    tipo: 'reserva.cancelada',
                    recursoId: 'agendamento-fernanda',
                    criadoEm: new Date(agora.getTime() - 40 * 60_000),
                    lidaEm: null,
                },
                {
                    id: `notif-3-${salonId}`,
                    salonId,
                    destinatarioUsuarioId: gestora.id,
                    tipo: 'mensagem.falhou',
                    recursoId: 'msg-luana',
                    criadoEm: new Date(agora.getTime() - 60 * 60_000),
                    lidaEm: new Date(agora.getTime() - 30 * 60_000),
                },
                {
                    id: `notif-4-${salonId}`,
                    salonId,
                    destinatarioUsuarioId: gestora.id,
                    tipo: 'caixa.diferenca',
                    recursoId: 'caixa-ontem',
                    criadoEm: new Date(agora.getTime() - 24 * 3600_000),
                    lidaEm: new Date(agora.getTime() - 20 * 3600_000),
                },
            ],
        });
    }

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
