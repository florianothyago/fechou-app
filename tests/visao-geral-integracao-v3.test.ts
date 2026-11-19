import {expect,it,vi} from 'vitest'
it('semana reconcilia receita, comissões e proporção mensal na leitura do salão',async()=>{
 vi.resetModules()
 const occ={minutos:100,ocupados:50,profissionais:[{id:'p',nome:'Ana',minutos:100,ocupados:50}],porHora:[{diaSemana:5,hora:9,minutos:100,ocupados:50}],diasUteis:['2026-10-26','2026-10-27','2026-10-28','2026-10-29','2026-10-30','2026-11-01']}
 const tx={usuario:{findUnique:async()=>({id:'u',salonId:'s',papel:'gestor',profissionalId:null,profissional:null})},salon:{findUnique:async()=>({timeZone:'UTC',cicloRetornoPadraoDias:60})},pagamento:{findMany:async()=>[{valorServicos:100,valorGorjeta:0,valorTotal:100,agendamento:{id:'a',dataHora:new Date('2026-10-30T09:00Z'),clienteId:'c',servico:{id:'x',nome:'Corte'},profissional:{id:'p',nome:'Ana'}}}]},ledger:{findMany:async()=>[{valor:-20,tipoMovimento:'comissao_profissional',agendamentoId:'a',estornoDe:null}]},cliente:{findMany:async()=>[{id:'c',telefone:'11999999999',optOutComunicacao:false,agendamentos:[{dataHora:new Date('2026-10-30T09:00Z'),status:'finalizado'}]}]}}
 vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async(_db:unknown,fn:(t:typeof tx)=>unknown)=>fn(tx)}));vi.doMock('@/modules/agenda',()=>({ocupacaoFinanceira:async()=>occ}));vi.doMock('@/modules/financeiro/infrastructure/PrismaMesV3',()=>({consultarMesNaTransacao:async(_tx:unknown,_ctx:unknown,mes:string)=>({mes,aluguelSublocadas:mes==='2026-10'?310:300,despesas:{fixa:mes==='2026-10'?31:30,variavel:0},porDia:mes==='2026-10'?[{data:'2026-10-30',faturamento:100}]:[]})}))
 try{const {visaoGeral}=await import('@/modules/financeiro/infrastructure/PrismaVisaoGeral');const r=await visaoGeral({salonId:'s',userId:'u',role:'gestor',profissionalId:null},'semana','2026-10-30',new Date('2026-10-30T12:00Z'));expect(r.indicadores).toMatchObject({faturamento:100,atendimentos:1,resultado:143,ocupacaoPct:50});expect(r.despesasPorTipo).toEqual({fixa:7,variavel:0});expect(r.clientes).toMatchObject({novas:1,retorno:0});expect(r.servicos[0]).toMatchObject({servico:{id:'x'},faturamento:100})}finally{for(const name of ['@/lib/db','@/shared/serializable-retry/with-serializable-tx','@/modules/agenda','@/modules/financeiro/infrastructure/PrismaMesV3'])vi.doUnmock(name);vi.resetModules()}
})

it('enriquece indicadores, divisaoReceita, liquidoSalao por servico, perdas e origens com dados reais', async () => {
  vi.resetModules()
  const occ = {
    minutos: 600,
    ocupados: 300,
    profissionais: [{ id: 'p', nome: 'Ana', minutos: 600, ocupados: 300 }],
    porHora: [
      { diaSemana: 2, hora: 14, minutos: 120, ocupados: 24 },
      { diaSemana: 5, hora: 10, minutos: 120, ocupados: 108 },
    ],
    diasUteis: ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-11-01'],
  }
  const tx = {
    usuario: { findUnique: async () => ({ id: 'u', salonId: 's', papel: 'gestor', profissionalId: null, profissional: null }) },
    salon: { findUnique: async () => ({ timeZone: 'UTC', cicloRetornoPadraoDias: 60 }) },
    pagamento: {
      findMany: async () => [
        {
          valorServicos: 200,
          valorGorjeta: 20,
          valorTotal: 220,
          agendamento: {
            id: 'a1',
            dataHora: new Date('2026-10-30T09:00Z'),
            clienteId: 'c1',
            servico: { id: 's1', nome: 'Mechas' },
            profissional: { id: 'p', nome: 'Ana', especialidade: 'Colorista' },
            adicionais: [{ adicional: { preco: 40 } }],
          },
        },
      ],
    },
    ledger: {
      findMany: async () => [{ valor: -120, tipoMovimento: 'comissao_profissional', agendamentoId: 'a1', estornoDe: null }],
    },
    cliente: {
      findMany: async () => [
        {
          id: 'c1',
          telefone: '11999999999',
          optOutComunicacao: false,
          origem: 'instagram',
          agendamentos: [{ dataHora: new Date('2026-10-30T09:00Z'), status: 'finalizado', servico: { precoBase: 160 }, adicionais: [] }],
        },
        {
          id: 'c2',
          telefone: '11988888888',
          optOutComunicacao: false,
          origem: null,
          agendamentos: [
            { dataHora: new Date('2026-10-29T14:00Z'), status: 'nao_compareceu', servico: { precoBase: 150 }, adicionais: [] },
            { dataHora: new Date('2026-10-20T14:00Z'), status: 'no_show', servico: { precoBase: 150 }, adicionais: [] },
          ],
        },
      ],
    },
    despesa: {
      findMany: async () => [
        { categoria: 'Aluguel', tipo: 'fixa', valorCentavos: 31000, competencia: '2026-10' },
        { categoria: 'Aluguel', tipo: 'fixa', valorCentavos: 30000, competencia: '2026-11' },
      ],
    },
  }
  vi.doMock('@/lib/db', () => ({ db: {} }))
  vi.doMock('@/shared/serializable-retry/with-serializable-tx', () => ({ withSerializableTx: async (_db: unknown, fn: (t: typeof tx) => unknown) => fn(tx) }))
  vi.doMock('@/modules/agenda', () => ({ ocupacaoFinanceira: async () => occ }))
  vi.doMock('@/modules/financeiro/infrastructure/PrismaMesV3', () => ({
    consultarMesNaTransacao: async (_tx: unknown, _ctx: unknown, mes: string) => ({
      mes,
      aluguelSublocadas: 0,
      despesas: { fixa: mes === '2026-10' ? 310 : 300, variavel: 0 },
      porDia: mes === '2026-10' ? [{ data: '2026-10-30', faturamento: 200 }] : [],
    }),
  }))
  try {
    const { visaoGeral } = await import('@/modules/financeiro/infrastructure/PrismaVisaoGeral')
    const r = await visaoGeral({ salonId: 's', userId: 'u', role: 'gestor', profissionalId: null }, 'semana', '2026-10-30', new Date('2026-10-30T12:00Z'))
    expect(r.servicos[0]).toMatchObject({ faturamento: 200, liquidoSalao: 100, margemSalaoPct: 50 })
    expect(r.adicionaisResumo).toMatchObject({ percentualAtendimentos: 100, faturamentoTotal: 40 })
    expect(r.profissionais[0]).toMatchObject({ especialidade: 'Colorista', ticketMedio: 200, retornoPct: 0 })
    expect(r.clientes.porOrigem).toEqual([{ origem: 'instagram', quantidade: 1, pct: 100 }])
    expect(r.clientes.perdas).toMatchObject({ faltasQtd: 1, faltasValor: 150, clientesReincidentesQtd: 1, faltasReincidentesQtd: 2 })
    expect(r.divisaoReceita).toMatchObject({ faturamentoBruto: 200, comissoesEquipe: 100 })
    expect(r.despesasPorCategoria[0]).toMatchObject({ categoria: 'Aluguel', valor: 70 })
    expect(r.janelaOciosa).toMatchObject({ diaSemana: 2, horaInicio: 14, ocupacaoPct: 20 })
  } finally {
    for (const name of ['@/lib/db', '@/shared/serializable-retry/with-serializable-tx', '@/modules/agenda', '@/modules/financeiro/infrastructure/PrismaMesV3']) {
      vi.doUnmock(name)
    }
    vi.resetModules()
  }
})

it('reconhece alias nao-compareceu, ignora sublocada em perdas, inclui inativas em perdas e ancora serieMensal no mês atual no modo ano', async () => {
  vi.resetModules()
  const occ = {
    minutos: 100,
    ocupados: 0,
    profissionais: [],
    porHora: [],
    diasUteis: [],
  }
  const tx = {
    usuario: { findUnique: async () => ({ id: 'u', salonId: 's', papel: 'gestor', profissionalId: null, profissional: null }) },
    salon: { findUnique: async () => ({ timeZone: 'UTC', cicloRetornoPadraoDias: 60 }) },
    pagamento: { findMany: async () => [] },
    ledger: { findMany: async () => [] },
    cliente: {
      findMany: async () => [
        {
          id: 'c-inativa',
          ativo: false,
          telefone: '11999999999',
          optOutComunicacao: false,
          origem: 'instagram',
          agendamentos: [
            {
              dataHora: new Date('2026-11-10T10:00Z'),
              status: 'nao-compareceu',
              profissional: { geraFinanceiro: true },
              servico: { precoBase: 180 },
              adicionais: [],
            },
            {
              dataHora: new Date('2026-11-11T10:00Z'),
              status: 'no_show',
              profissional: { geraFinanceiro: false },
              servico: { precoBase: 200 },
              adicionais: [],
            },
          ],
        },
      ],
    },
    despesa: { findMany: async () => [] },
  }
  vi.doMock('@/lib/db', () => ({ db: {} }))
  vi.doMock('@/shared/serializable-retry/with-serializable-tx', () => ({ withSerializableTx: async (_db: unknown, fn: (t: typeof tx) => unknown) => fn(tx) }))
  vi.doMock('@/modules/agenda', () => ({ ocupacaoFinanceira: async () => occ }))
  vi.doMock('@/modules/financeiro/infrastructure/PrismaMesV3', () => ({
    consultarMesNaTransacao: async (_tx: unknown, _ctx: unknown, mes: string) => ({
      mes,
      aluguelSublocadas: 0,
      despesas: { fixa: 0, variavel: 0 },
      porDia: [],
    }),
  }))
  try {
    const { visaoGeral } = await import('@/modules/financeiro/infrastructure/PrismaVisaoGeral')
    const r = await visaoGeral({ salonId: 's', userId: 'u', role: 'gestor', profissionalId: null }, 'ano', '2026-11-15', new Date('2026-11-15T12:00Z'))
    expect(r.clientes.sumidas).toBe(0)
    expect(r.clientes.perdas).toMatchObject({ faltasQtd: 1, faltasValor: 180 })
    expect(r.clientes.serieMensal[r.clientes.serieMensal.length - 1]?.mes).toBe('2026-11')
  } finally {
    for (const name of ['@/lib/db', '@/shared/serializable-retry/with-serializable-tx', '@/modules/agenda', '@/modules/financeiro/infrastructure/PrismaMesV3']) {
      vi.doUnmock(name)
    }
    vi.resetModules()
  }
})
