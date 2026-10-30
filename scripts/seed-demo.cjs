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
    const proBruna = await upsertPro('Bruna Hair', 'bruna', '47999990002', 'Cabelo e Coloração', 'COMISSIONADO');
    const proCamila = await upsertPro('Camila Nails', 'camila', '47999990003', 'Manicure e Alongamento', 'COMISSIONADO');
    const proDani = await upsertPro('Dani Mechas', 'dani', '47999990004', 'Loiras e Mechas', 'SUBLOCADO', 120000);
    // 4b. Usuário Profissional (Bruna)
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
    // Vínculos de régua com serviço
    for (const s of [svcColoracao, svcCorte, svcManicure, svcProgressiva]) {
        await prisma.reguaServico.upsert({
            where: { reguaId_servicoId: { reguaId: reguaPadrao.id, servicoId: s.id } },
            update: {},
            create: { salonId, reguaId: reguaPadrao.id, servicoId: s.id },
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
    // 10. Agendamentos futuros para quem tem horário agendado (Carla Mendes, Juliana Prado, Kátia Moura, Débora Souza)
    const renataRow = await prisma.cliente.findFirst({ where: { salonId, nome: 'Carla Mendes' } });
    if (renataRow) {
        await prisma.agendamento.upsert({
            where: { id: `apt-futuro-carla-${salonId}` },
            update: {},
            create: {
                id: `apt-futuro-carla-${salonId}`,
                salonId,
                clienteId: renataRow.id,
                profissionalId: proBruna.id,
                servicoId: svcColoracao.id,
                dataHora: new Date(agora.getTime() + 4 * 3600000), // hoje mais tarde
                duracaoMinutos: 120,
                status: 'confirmado',
                origem: 'link',
            },
        });
    }
    // 11. Despesas do mês
    await prisma.despesa.upsert({
        where: { id: `desp-luz-${salonId}` },
        update: {},
        create: {
            id: `desp-luz-${salonId}`,
            salonId,
            descricao: 'Energia Elétrica (Celesc)',
            origem: 'CONTA_BANCARIA',
            tipo: 'fixa',
            competencia: '2026-10',
            valorCentavos: 45000,
            pagaEm: new Date(agora.getTime() - 5 * 86400000),
        },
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
