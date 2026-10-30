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
    const proBruna = await upsertPro('Bruna Hair', 'bruna', '47991112233', 'Cabelos, Mechas e Cortes', 'comissionada');
    const proCamila = await upsertPro('Camila Nails', 'camila', '47992223344', 'Manicure e Unhas em Gel', 'comissionada');
    const proDani = await upsertPro('Dani Estética', 'dani', '47993334455', 'Progressiva e Estética', 'sublocada', 120000);
    // 5. Régua de comissão do salão (60% salão / 40% profissional executora)
    const reguaPadrao = await prisma.reguaComissao.upsert({
        where: { id: `regua-padrao-${salonId}` },
        update: {
            nome: 'Régua Padrão Salão',
            percentualA: 60, // Salão
            percentualB: 40, // Executora
            percentualC: 0,
        },
        create: {
            id: `regua-padrao-${salonId}`,
            salonId,
            nome: 'Régua Padrão Salão',
            percentualA: 60,
            percentualB: 40,
            percentualC: 0,
        },
    });
    // 6. Serviços por categoria com régua do salão
    const svcColoracao = await prisma.servico.upsert({
        where: { id: `svc-coloracao-${salonId}` },
        update: {
            nome: 'Coloração & Mechas',
            categoria: 'Cabelo',
            precoBase: 25000, // R$ 250,00
            duracaoMinutos: 120,
            ativo: true,
            descricaoVitrine: 'Coloração completa com produtos importados e tratamento restaurador.',
        },
        create: {
            id: `svc-coloracao-${salonId}`,
            salonId,
            nome: 'Coloração & Mechas',
            categoria: 'Cabelo',
            precoBase: 25000,
            duracaoMinutos: 120,
            ativo: true,
            descricaoVitrine: 'Coloração completa com produtos importados e tratamento restaurador.',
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
    // Vínculos de régua com serviço
    await prisma.reguaServico.upsert({
        where: { reguaId_servicoId: { reguaId: reguaPadrao.id, servicoId: svcColoracao.id } },
        update: {},
        create: { salonId, reguaId: reguaPadrao.id, servicoId: svcColoracao.id },
    });
    await prisma.reguaServico.upsert({
        where: { reguaId_servicoId: { reguaId: reguaPadrao.id, servicoId: svcCorte.id } },
        update: {},
        create: { salonId, reguaId: reguaPadrao.id, servicoId: svcCorte.id },
    });
    await prisma.reguaServico.upsert({
        where: { reguaId_servicoId: { reguaId: reguaPadrao.id, servicoId: svcManicure.id } },
        update: {},
        create: { salonId, reguaId: reguaPadrao.id, servicoId: svcManicure.id },
    });
    // 7. Clientes do lab (20 clientes variadas)
    const dadosClientes = [
        { nome: 'Renata Costa', tel: '47984509921', bdayDia: 14, bdayMes: 3, origem: 'Instagram', cuidado: 'Couro cabeludo sensível, evitar amônia pura' },
        { nome: 'Bianca Rocha', tel: '47996013348', bdayDia: 2, bdayMes: 7, origem: 'Indicação' },
        { nome: 'Helena Dias', tel: '47997021187', bdayDia: 21, bdayMes: 1, origem: 'Google' },
        { nome: 'Vitória Nunes', tel: '47988230045', bdayDia: 9, bdayMes: 12, origem: 'Instagram' },
        { nome: 'Fernanda Lima', tel: '47991887713', bdayDia: null, bdayMes: null, origem: 'Passei na frente' },
        { nome: 'Patrícia Lima', tel: '47989112290', bdayDia: 30, bdayMes: 5, origem: 'Indicação' },
        { nome: 'Aline Martins', tel: '47995406621', bdayDia: 11, bdayMes: 8, origem: 'Instagram', optOut: true },
        { nome: 'Gabi Fontes', tel: '', bdayDia: null, bdayMes: null, origem: 'Indicação' },
        { nome: 'Juliana Prado', tel: '47993554410', bdayDia: 17, bdayMes: 4, origem: 'Google' },
        { nome: 'Carla Mendes', tel: '47998124410', bdayDia: 1, bdayMes: 11, origem: 'Instagram', cuidado: 'Alergia a esmalte tradicional, usar hipoalergênico' },
        { nome: 'Kátia Moura', tel: '47991356672', bdayDia: 25, bdayMes: 9, origem: 'Instagram' },
        { nome: 'Débora Souza', tel: '47992775540', bdayDia: 6, bdayMes: 6, origem: 'Indicação' },
        { nome: 'Luana Ribeiro', tel: '47987603321', bdayDia: 2, bdayMes: 11, origem: 'Instagram' },
        { nome: 'Marina Alves', tel: '47988771203', bdayDia: 19, bdayMes: 2, origem: 'Google' },
        { nome: 'Sofia Andrade', tel: '47990218876', bdayDia: 29, bdayMes: 10, origem: 'Instagram' },
        { nome: 'Tatiane Rocha', tel: '47983341209', bdayDia: 28, bdayMes: 10, origem: 'Instagram' },
        { nome: 'Larissa Manoela', tel: '47995551122', bdayDia: 15, bdayMes: 10, origem: 'Instagram' },
        { nome: 'Amanda Silva', tel: '47994443322', bdayDia: 5, bdayMes: 11, origem: 'Indicação' },
        { nome: 'Priscila Santos', tel: '47993332211', bdayDia: 12, bdayMes: 11, origem: 'Google' },
        { nome: 'Letícia Fernandes', tel: '47992221100', bdayDia: 20, bdayMes: 12, origem: 'Instagram' },
    ];
    const clientesCriadas = [];
    for (const c of dadosClientes) {
        let row = await prisma.cliente.findFirst({ where: { salonId, nome: c.nome } });
        if (!row) {
            row = await prisma.cliente.create({
                data: {
                    salonId,
                    nome: c.nome,
                    telefone: c.tel,
                    aniversarioDia: c.bdayDia,
                    aniversarioMes: c.bdayMes,
                    origem: c.origem,
                    optOutComunicacao: c.optOut ?? false,
                    ativo: true,
                },
            });
        }
        if (c.cuidado) {
            const temCuidado = await prisma.clienteCuidado.findFirst({ where: { salonId, clienteId: row.id } });
            if (!temCuidado) {
                await prisma.clienteCuidado.create({
                    data: {
                        salonId,
                        clienteId: row.id,
                        tipo: 'alergia',
                        texto: c.cuidado,
                        consentimentoEm: new Date(),
                        consentimentoOrigem: 'balcao',
                    },
                });
            }
        }
        clientesCriadas.push(row);
    }
    // 8. Histórico de comandas e atendimentos (últimas 8 semanas)
    const agora = new Date();
    const proList = [proBruna, proCamila, proDani];
    const svcList = [svcColoracao, svcCorte, svcManicure];
    for (let i = 0; i < clientesCriadas.length; i++) {
        const cliente = clientesCriadas[i];
        const numAtendimentos = i < 5 ? 4 : i < 12 ? 2 : 1;
        const p = proList[i % proList.length];
        const s = svcList[i % svcList.length];
        for (let w = 1; w <= numAtendimentos; w++) {
            const dataAtendimento = new Date(agora.getTime() - w * 12 * 86400000);
            const aptId = `apt-hist-${cliente.id}-${w}`;
            const apt = await prisma.agendamento.upsert({
                where: { id: aptId },
                update: {},
                create: {
                    id: aptId,
                    salonId,
                    clienteId: cliente.id,
                    profissionalId: p.id,
                    servicoId: s.id,
                    dataHora: dataAtendimento,
                    duracaoMinutos: s.duracaoMinutos,
                    status: 'finalizado',
                    origem: 'balcao',
                },
            });
            // Pagamento associado
            const pagId = `pag-hist-${apt.id}`;
            await prisma.pagamento.upsert({
                where: { id: pagId },
                update: {},
                create: {
                    id: pagId,
                    agendamentoId: apt.id,
                    formaPagamento: 'PIX',
                    valorTotal: s.precoBase,
                    valorServicos: s.precoBase,
                    dataPagamento: dataAtendimento,
                },
            });
        }
    }
    // 9. Agendamentos para Hoje e Amanhã
    const aptHoje1 = await prisma.agendamento.upsert({
        where: { id: `apt-hoje-1-${salonId}` },
        update: {},
        create: {
            id: `apt-hoje-1-${salonId}`,
            salonId,
            clienteId: clientesCriadas[0].id,
            profissionalId: proBruna.id,
            servicoId: svcColoracao.id,
            dataHora: new Date(agora.getTime() + 2 * 3600000), // daqui a 2 horas
            duracaoMinutos: 120,
            status: 'confirmado',
            origem: 'link',
        },
    });
    const aptAmanha1 = await prisma.agendamento.upsert({
        where: { id: `apt-amanha-1-${salonId}` },
        update: {},
        create: {
            id: `apt-amanha-1-${salonId}`,
            salonId,
            clienteId: clientesCriadas[1].id,
            profissionalId: proCamila.id,
            servicoId: svcManicure.id,
            dataHora: new Date(agora.getTime() + 26 * 3600000), // amanhã
            duracaoMinutos: 60,
            status: 'agendado',
            origem: 'link',
        },
    });
    // 10. Despesas do mês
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
    await prisma.despesa.upsert({
        where: { id: `desp-prod-${salonId}` },
        update: {},
        create: {
            id: `desp-prod-${salonId}`,
            salonId,
            descricao: 'Produtos descartáveis e café',
            origem: 'GAVETA',
            tipo: 'variavel',
            competencia: '2026-10',
            valorCentavos: 12000,
            pagaEm: new Date(agora.getTime() - 2 * 86400000),
        },
    });
    console.log('Seed demo concluído com sucesso em fechou_waves (127.0.0.1:55434)!');
    console.log('Salão: Studio Exemplo (slug: studio-exemplo)');
    console.log('Login gestora: demo@fechou.local / Demo1234!');
    console.log('Login recepcionista: recepcao@fechou.local / Demo1234!');
}
main()
    .catch((e) => {
    console.error('Erro executando seed-demo:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
