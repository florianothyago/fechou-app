// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installDomStubs } from '@/components/v3/__tests__/harness'
import { corpoMe, hojeBase } from '../../../../tests/helpers/ui/apoio'
import { definirTela } from '@/features/shell/__tests__/harness'
import { FinanceiroPage } from '../screens/financeiro-page'
import type { FinanceiroMes } from '../mes/api/mes'
import { somarMes } from '../mes/screens/aba-mes'
import { quandoCivil, textoDaRegra, valorDoExtrato } from '../repasses/api/repasses-contract'

type Chamada = { url: string; method: string; body: unknown; headers: Headers }
type Resposta = { status: number; body?: unknown }

const REPASSES = [
  {
    profissional: { id: 'p-bruna', nome: 'Bruna' },
    saldoAPagar: 345,
    forma: 'pix',
    regra: { frequencia: 'diaria', diaSemana: null, hora: '17:00', diasMes: [] },
    proximoRepasse: { quando: '2026-10-28T17:00', regra: 'diaria' },
    chavePix: 'bruna@pix.com',
    ultimoRepasse: { em: '2026-10-23T18:00:00.000Z', valor: 380 },
    origemSaldo: '3 atendimentos de hoje + gorjetas',
  },
  {
    profissional: { id: 'p-camila', nome: 'Camila' },
    saldoAPagar: 0,
    forma: 'pix',
    regra: { frequencia: 'semanal', diaSemana: 5, hora: '18:00', diasMes: [] },
    proximoRepasse: { quando: '2026-10-30T18:00', regra: 'semanal' },
  },
  { profissional: { id: 'p-dani', nome: 'Dani' }, saldoAPagar: 0, forma: 'pix', regra: null, proximoRepasse: null, aluguel: { valor: 800, pagoNoMes: true } },
]
const SALDOS = {
  profissionais: [
    { profissionalId: 'p-bruna', nome: 'Bruna', tipoVinculo: 'comissionada', geraFinanceiro: true, saldoAPagar: 345 },
    { profissionalId: 'p-camila', nome: 'Camila', tipoVinculo: 'comissionada', geraFinanceiro: true, saldoAPagar: 0 },
    { profissionalId: 'p-dani', nome: 'Dani', tipoVinculo: 'sublocada', geraFinanceiro: false, saldoAPagar: 0 },
  ],
  totalGeral: 345,
}
const mov = (id: string, profissionalId: string, kind: string, amount: number, description: string, canReverse: boolean) => ({
  id,
  kind,
  amount,
  occurredAt: '2026-10-28T19:20:00.000Z',
  profissionalId,
  agendamentoId: null,
  estornoDeId: null,
  reversed: false,
  canReverse,
  description,
})
const MOVIMENTOS = {
  unit: 'BRL',
  items: [
    mov('m1', 'p-bruna', 'comissao_profissional', -60, 'Elisa Torres · Corte + Finalização', true),
    mov('m2', 'p-camila', 'comissao_profissional', -45, 'Laís Moraes · Manicure', true),
    mov('m3', 'p-bruna', 'pagamento_profissional', -410, 'Repasse: Bruna', false),
  ],
  nextCursor: null,
}
const DESPESAS = {
  itens: [
    { id: 'd1', descricao: 'Café e água', valor: 32, origem: 'gaveta', tipo: 'variavel', categoria: 'Produtos', competencia: '2026-10', pagaEm: '2026-10-28', recorrenteId: null, criadaEm: '2026-10-28T12:00:00.000Z' },
    { id: 'd2', descricao: 'Aluguel', valor: 2800, origem: 'pix', tipo: 'fixa', categoria: 'Aluguel', competencia: '2026-10', pagaEm: '2026-10-05', recorrenteId: 'r1', criadaEm: '2026-10-05T12:00:00.000Z' },
  ],
  total: 2832,
  porTipo: { fixa: 2800, variavel: 32 },
  lembretes: [{ recorrenteId: 'r2', descricao: 'Luz (Celesc)', dia: 12 }],
}
const RECORRENTES = [
  { id: 'r1', descricao: 'Aluguel', valor: 2800, diaDoMes: 5, origem: 'pix', ativa: true },
  { id: 'r2', descricao: 'Luz (Celesc)', valor: null, diaDoMes: 12, origem: 'pix', ativa: true },
]
const MES: FinanceiroMes = {
  mes: '2026-10',
  basis: 'appointment-civil',
  faturamento: 38420,
  ficouComSalao: 16520,
  comissoes: 21900,
  gorjetas: 820,
  aluguelSublocadas: 800,
  despesas: { fixa: 4200, variavel: 1980 },
  resultado: 11140,
  repassesPagos: 19500,
  saldoPendente: 2400,
  porProfissional: [
    { profissional: { id: 'p1', nome: 'Bruna Lima' }, atendimentos: 42, faturou: 4800, ticketMedio: 114.28, parteDela: 2400 },
  ],
  porDia: Array.from({ length: 31 }, (_, i) => ({ data: `2026-10-${String(i + 1).padStart(2, '0')}`, faturamento: i < 28 ? 1000 + i : 0 })),
}

let chamadas: Chamada[]
function instalar(rotas: (c: Chamada) => Resposta | undefined = () => undefined) {
  chamadas = []
  globalThis.fetch = vi.fn(async (entrada: unknown, init?: RequestInit) => {
    const url = String(entrada)
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body
    const chamada = { url, method, body, headers: new Headers(init?.headers) }
    chamadas.push(chamada)
    const fixa: Record<string, () => Resposta> = {
      '/api/auth/me': () => ({ status: 200, body: corpoMe('gestor') }),
      '/api/agenda/hoje': () => ({ status: 200, body: hojeBase() }),
      '/api/financeiro/dia?data=2026-10-28': () => ({ status: 500 }),
      '/api/financeiro/repasses': () => ({ status: 200, body: REPASSES }),
      '/api/saldos': () => ({ status: 200, body: SALDOS }),
      '/api/financeiro/movimentos?limit=100&profissionalId=p-bruna': () => ({ status: 200, body: { ...MOVIMENTOS, items: MOVIMENTOS.items.filter((m) => m.profissionalId === 'p-bruna') } }),
      '/api/configuracoes?secao=dinheiro': () => ({ status: 200, body: { trocoInicialCentavos: 10000, categoriasDespesa: ['Aluguel', 'Produtos', 'Outros'] } }),
      '/api/financeiro/despesas?mes=2026-10': () => ({ status: 200, body: DESPESAS }),
      '/api/financeiro/despesas/recorrentes': () => ({ status: 200, body: RECORRENTES }),
      '/api/financeiro/mes?mes=2026-10': () => ({ status: 200, body: MES }),
      '/api/financeiro/mes?mes=2026-09': () => ({ status: 200, body: { ...MES, mes: '2026-09', faturamento: 30000, comissoes: 17000, resultado: 9000 } }),
    }
    const resposta = rotas(chamada) ?? (method === 'GET' ? fixa[url]?.() : undefined)
    if (!resposta) throw new Error(`fetch inesperado: ${method} ${url}`)
    return new Response(resposta.body === undefined ? null : JSON.stringify(resposta.body), {
      status: resposta.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as unknown as typeof fetch
}

function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <FinanceiroPage />
    </QueryClientProvider>,
  )
}

const posts = () => chamadas.filter((c) => c.method === 'POST')
async function abrirAba(nome: string) {
  fireEvent.click(await screen.findByRole('radio', { name: nome }))
}

beforeEach(() => {
  installDomStubs()
  sessionStorage.clear()
  definirTela(true)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('textos e contas de apoio', () => {
  it('regra, data civil, mês seguinte e "ficou com o salão" em centavos', () => {
    expect(textoDaRegra(REPASSES[0].regra as never)).toBe('Diário · 17:00 · Pix')
    expect(textoDaRegra(REPASSES[1].regra as never)).toBe('Semanal · sexta · Pix')
    expect(textoDaRegra({ frequencia: 'quinzenal', diaSemana: null, hora: '18:00', diasMes: [1, 16] })).toBe('Quinzenal · dias 1 e 16 · Pix')
    expect(textoDaRegra(null)).toBe('Sem regra · Pix')
    expect(quandoCivil('2026-10-30T18:00')).toBe('sex, 30 out · 18:00')
    expect(somarMes('2026-01', -1)).toBe('2025-12')
    expect(somarMes('2026-12', 1)).toBe('2027-01')
  })
})

describe('extrato do ponto de vista da profissional', () => {
  const m = (id: string, kind: string, amount: number, estornoDeId: string | null = null) => ({ ...mov(id, 'p-bruna', kind, amount, 'x', false), estornoDeId })
  it('comissão +, repasse −; estorno inverte a original', () => {
    const com = m('c', 'comissao_profissional', -178.2)
    const rep = m('r', 'pagamento_profissional', -410)
    const estCom = m('e1', 'estorno', 178.2, 'c')
    const estRep = m('e2', 'estorno', 410, 'r')
    const todos = [com, rep, estCom, estRep]
    expect(valorDoExtrato(com, todos)).toBe(178.2)
    expect(valorDoExtrato(rep, todos)).toBe(-410)
    expect(valorDoExtrato(estCom, todos)).toBe(-178.2)
    expect(valorDoExtrato(estRep, todos)).toBe(410)
  })
})

describe('Financeiro › Repasses', () => {
  it('mostra a pagar por profissional com vínculo, regra e total do servidor; sublocada sem "Pagar"', async () => {
    instalar()
    montar()
    await abrirAba('Repasses')
    const tabela = await screen.findByRole('table', { name: 'Repasses por profissional' })
    const bruna = within(tabela).getByRole('row', { name: /Bruna/ })
    expect(within(bruna).getByText('R$ 345,00')).toBeTruthy()
    expect(within(bruna).getByText('Comissionada')).toBeTruthy()
    expect(within(bruna).getByText('Diário · 17:00 · Pix')).toBeTruthy()
    expect(within(bruna).getByText('3 atendimentos de hoje + gorjetas')).toBeTruthy()
    expect(within(bruna).getByText('23/10 · R$ 380,00')).toBeTruthy()
    const dani = within(tabela).getByRole('row', { name: /Dani/ })
    expect(within(dani).getByText('Sublocada')).toBeTruthy()
    expect(within(dani).getByText('Paga aluguel ao salão')).toBeTruthy()
    expect(within(dani).getByText('aluguel de R$ 800,00/mês ao salão')).toBeTruthy()
    expect(within(dani).getByText('Aluguel do mês pago')).toBeTruthy()
    expect(within(dani).queryByRole('button')).toBeNull()
    expect(within(within(tabela).getByRole('row', { name: /Camila/ })).getByText('Em dia')).toBeTruthy()
    expect(screen.getByText('A pagar às profissionais').parentElement?.textContent).toContain('R$ 345,00')
  })

  it('pagar parte do saldo envia o valor informado com chave de idempotência e fecha o painel', async () => {
    instalar((c) =>
      c.method === 'POST' && c.url === '/api/saldos/pagar' ? { status: 200, body: { profissional: 'Bruna', valorRepasse: 100, saldoRestante: 245 } } : undefined,
    )
    montar()
    await abrirAba('Repasses')
    fireEvent.click(await screen.findByRole('button', { name: 'Pagar Bruna' }))
    const painel = await screen.findByRole('dialog')
    const campo = within(painel).getByLabelText('Valor do repasse') as HTMLInputElement
    expect(campo.value).toBe('345,00')
    fireEvent.change(campo, { target: { value: '100,00' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Registrar repasse' }))
    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(posts()[0].body).toEqual({ profissionalId: 'p-bruna', valor: 100 })
    expect(posts()[0].headers.get('Idempotency-Key')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('valor acima do saldo: o servidor recusa e a tela explica, sem duplicar', async () => {
    instalar((c) =>
      c.method === 'POST' && c.url === '/api/saldos/pagar'
        ? { status: 400, body: { erro: 'Valor excede o saldo disponivel', code: 'VALIDATION_ERROR' } }
        : undefined,
    )
    montar()
    await abrirAba('Repasses')
    fireEvent.click(await screen.findByRole('button', { name: 'Pagar Bruna' }))
    const painel = await screen.findByRole('dialog')
    fireEvent.change(within(painel).getByLabelText('Valor do repasse'), { target: { value: '500' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Registrar repasse' }))
    expect((await within(painel).findByRole('alert')).textContent).toMatch(/passa do que está a pagar agora/)
    expect(posts()).toHaveLength(1)
  })

  it('extrato mostra só as linhas dela; estornar pede confirmação antes de enviar', async () => {
    instalar((c) => (c.method === 'POST' && c.url === '/api/transacoes/m1/estornar' ? { status: 200, body: { id: 'e1' } } : undefined))
    montar()
    await abrirAba('Repasses')
    fireEvent.click(await screen.findByRole('button', { name: 'Pagar Bruna' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ver extrato' }))
    const painel = await screen.findByRole('dialog', { name: /Extrato · Bruna/ })
    expect(await within(painel).findByText('Elisa Torres · Corte + Finalização')).toBeTruthy()
    // O ledger guarda a visão do salão (comissão negativa); o extrato mostra a visão da profissional.
    expect(within(painel).getByText('+ R$ 60,00')).toBeTruthy()
    expect(within(painel).getByText('− R$ 410,00')).toBeTruthy()
    expect(chamadas.some((c) => c.url.includes('profissionalId=p-bruna'))).toBe(true)

    fireEvent.click(within(painel).getByRole('button', { name: 'estornar' }))
    expect(posts()).toHaveLength(0)
    const confirmar = within(painel).getByRole('group', { name: 'Confirmar estorno' })
    expect(confirmar.textContent).toContain('Estornar R$ 60,00?')
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Confirmar estorno' }))
    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(posts()[0].url).toBe('/api/transacoes/m1/estornar')
    expect(posts()[0].headers.get('Idempotency-Key')).toBeTruthy()
  })
})

describe('Financeiro › Despesas', () => {
  it('lista do mês com totais do servidor, filtro por categoria e recorrentes lançadas ou para lembrar', async () => {
    instalar()
    montar()
    await abrirAba('Despesas')
    const tabela = await screen.findByRole('table', { name: 'Despesas de outubro' })
    expect(screen.getByRole('heading', { name: /Despesas de outubro/ }).textContent).toContain('R$ 2.832,00')
    expect(screen.getByText(/fixas R\$ 2\.800,00 · variáveis R\$ 32,00/)).toBeTruthy()
    expect(within(tabela).getByText('Dinheiro da gaveta')).toBeTruthy()
    expect(within(tabela).getByText('Fixa · lançada pela recorrente')).toBeTruthy()
    expect(within(tabela).getAllByText('Produtos').length).toBeGreaterThan(0)
    fireEvent.click(await screen.findByRole('button', { name: 'Produtos' }))
    expect(within(tabela).queryByText('Fixa · lançada pela recorrente')).toBeNull()
    expect(await screen.findByText('R$ 2.800,00 · lançada em 05/10')).toBeTruthy()
    expect(screen.getByText('lembrar')).toBeTruthy()
  })

  it('lançar despesa da gaveta envia descrição, valor, origem, tipo e competência do dia do salão', async () => {
    instalar((c) =>
      c.method === 'POST' && c.url === '/api/financeiro/despesas'
        ? { status: 201, body: { ...DESPESAS.itens[0], id: 'd9', descricao: 'Algodão', valor: 48 } }
        : undefined,
    )
    montar()
    await abrirAba('Despesas')
    fireEvent.click(await screen.findByRole('button', { name: 'Lançar despesa' }))
    const painel = await screen.findByRole('dialog')
    const enviar = () => within(painel).getByRole('button', { name: 'Lançar despesa' }) as HTMLButtonElement
    expect(enviar().disabled).toBe(true)
    fireEvent.change(within(painel).getByLabelText('Descrição'), { target: { value: 'Algodão' } })
    fireEvent.change(within(painel).getByLabelText('Valor'), { target: { value: '48,00' } })
    fireEvent.click(await within(painel).findByRole('button', { name: 'Produtos' }))
    expect(within(painel).getByText('Sai do dinheiro esperado na gaveta no fechamento do caixa.')).toBeTruthy()
    fireEvent.click(enviar())
    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(posts()[0].body).toEqual({ descricao: 'Algodão', valor: 48, origem: 'gaveta', tipo: 'variavel', categoria: 'Produtos', competencia: '2026-10', pagaEm: '2026-10-28' })
  })

  it('"Repetir todo mês" cadastra a recorrente no dia de hoje e pede o lançamento ao servidor', async () => {
    instalar((c) => {
      if (c.method !== 'POST') return undefined
      if (c.url === '/api/financeiro/despesas/recorrentes') return { status: 201, body: { id: 'r9', descricao: 'Contador', valor: 400, diaDoMes: 28, origem: 'pix', ativa: true } }
      if (c.url === '/api/financeiro/despesas/recorrentes/processar') return { status: 200, body: { criadas: 1, competencia: '2026-10' } }
      return undefined
    })
    montar()
    await abrirAba('Despesas')
    fireEvent.click(await screen.findByRole('button', { name: 'Nova' }))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByRole('switch', { name: 'Repetir todo mês' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.change(within(painel).getByLabelText('Descrição'), { target: { value: 'Contador' } })
    fireEvent.change(within(painel).getByLabelText('Valor'), { target: { value: '400' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Lançar e repetir todo mês' }))
    await waitFor(() => expect(posts()).toHaveLength(2))
    expect(posts()[0].body).toEqual({ descricao: 'Contador', valor: 400, origem: 'pix', diaDoMes: 28, ativa: true })
    expect(posts()[1].url).toBe('/api/financeiro/despesas/recorrentes/processar')
    expect(posts().some((c) => c.url === '/api/financeiro/despesas')).toBe(false)
  })
})

describe('Financeiro › Mês', () => {
  it('indicadores e resultado do servidor, planilha do mês e navegação para o mês anterior', async () => {
    instalar()
    montar()
    await abrirAba('Mês')
    expect(await screen.findByText('Resultado do mês')).toBeTruthy()
    expect(screen.getByText('Para profissionais · R$ 2.400,00 ainda a pagar')).toBeTruthy()
    const resultado = screen.getByText('Resultado do mês').parentElement as HTMLElement
    expect(within(resultado).getByText('Ficou com o salão').nextSibling?.textContent).toBe('R$ 16.520,00')
    expect(within(resultado).getByText('Lucro do salão').nextSibling?.textContent).toBe('R$ 11.140,00')
    expect(within(resultado).getByText('Despesas fixas · aluguel, luz, internet, contador').nextSibling?.textContent).toBe('− R$ 4.200,00')
    expect(screen.getByRole('link', { name: 'Baixar para o contador' }).getAttribute('href')).toBe('/api/financeiro/mes?mes=2026-10&formato=csv')
    expect((screen.getByRole('button', { name: 'Próximo mês' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByRole('table', { name: 'Faturamento por dia' })).toBeTruthy()
    expect(await screen.findByText('Por profissional')).toBeTruthy()
    expect(screen.getByText('Bruna Lima')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(await screen.findByText('Setembro 2026')).toBeTruthy()
    expect(await screen.findByText('mês fechado')).toBeTruthy()
    await waitFor(() => expect(chamadas.some((c) => c.url === '/api/financeiro/mes?mes=2026-09')).toBe(true))
  })

  it('mostra coluna Ficou com o salão, sublocadas na tabela por profissional e margem líquida', async () => {
    instalar((c) =>
      c.url === '/api/financeiro/mes?mes=2026-10'
        ? {
            status: 200,
            body: {
              ...MES,
              margemPct: 29,
              porProfissional: [
                { profissional: { id: 'p1', nome: 'Bruna Lima' }, tipoVinculo: 'comissionada', atendimentos: 42, faturou: 4800, ticketMedio: 114.28, parteDela: 2400, ficouComSalao: 2400 },
                { profissional: { id: 'p2', nome: 'Dani Sub' }, tipoVinculo: 'sublocada', atendimentos: 12, faturou: 3200, ticketMedio: 266.67, parteDela: 3200, ficouComSalao: 800 },
              ],
            },
          }
        : undefined,
    )
    montar()
    await abrirAba('Mês')
    expect(await screen.findByRole('columnheader', { name: 'Ficou com o salão' })).toBeTruthy()
    expect(screen.getByText('Sublocada')).toBeTruthy()
    expect(screen.getByText('Margem líquida de 29%')).toBeTruthy()
  })

  it('erro ao ler o mês não vira R$ 0,00', async () => {
    instalar((c) => (c.url === '/api/financeiro/mes?mes=2026-10' ? { status: 500 } : undefined))
    montar()
    await abrirAba('Mês')
    expect(await screen.findByText('Não foi possível carregar o mês')).toBeTruthy()
    expect(screen.queryByText('R$ 0,00')).toBeNull()
  })
})
