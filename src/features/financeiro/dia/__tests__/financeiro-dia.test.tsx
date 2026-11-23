// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installDomStubs } from '@/components/v3/__tests__/harness'
import { corpoMe, hojeBase } from '../../../../../tests/helpers/ui/apoio'
import { definirTela } from '@/features/shell/__tests__/harness'
import { FinanceiroPage } from '../../screens/financeiro-page'
import { diferenca, lerValor, recebidoDoDia, type FinanceiroDia } from '../api/caixa-contract'

type Chamada = { url: string; method: string; body: unknown; headers: Headers }
type Resposta = { status: number; body?: unknown }

const ref = (id: string, nome: string) => ({ id, nome })

function diaAberto(): FinanceiroDia {
  return {
    data: '2026-10-28',
    fechado: false,
    entradas: [
      { forma: 'dinheiro', valor: 175, quantidade: 3 },
      { forma: 'pix', valor: 385, quantidade: 4 },
      { forma: 'debito', valor: 180, quantidade: 2 },
      { forma: 'credito_vista', valor: 310, quantidade: 1 },
      { forma: 'credito_parcelado', valor: 0, quantidade: 0 },
    ],
    pagamentos: [
      { pagamentoId: 'pg1', ocorridoEm: '2026-10-28T12:15:00.000Z', cliente: ref('c-ana', 'Ana Ribeiro'), servico: ref('s1', 'Corte'), profissional: ref('p-bruna', 'Bruna Lima'), forma: 'pix', valor: 80, gorjeta: 10 },
      { pagamentoId: 'pg2', ocorridoEm: '2026-10-28T14:00:00.000Z', cliente: ref('c-helena', 'Helena Vaz'), servico: ref('s2', 'Pé e mão'), profissional: ref('p-camila', 'Camila'), forma: 'dinheiro', valor: 70, gorjeta: 0 },
    ],
    recebido: { valor: 1050, quantidade: 10 },
    gorjetas: 100,
    despesasDia: [{ id: 'd1', descricao: 'Café e água', origem: 'gaveta', valor: 32 }],
    despesasGaveta: 32,
    repasses: 300,
    comandasAbertas: [{ agendamentoId: 'ag-9', cliente: ref('c-gabi', 'Gabi Fontes'), profissional: ref('p-camila', 'Camila'), valorPrevisto: 45, servico: ref('s3', 'Manicure'), horario: '2026-10-28T09:30' }],
    trocoInicial: 100,
    esperado: [
      { forma: 'dinheiro', valor: 243 },
      { forma: 'pix', valor: 85 },
      { forma: 'debito', valor: 180 },
      { forma: 'credito_vista', valor: 310 },
      { forma: 'credito_parcelado', valor: 0 },
    ],
    fechamento: null,
    tardios: [],
  }
}

function diaFechado(): FinanceiroDia {
  const d = diaAberto()
  return {
    ...d,
    fechado: true,
    fechamento: {
      fechadoEm: '2026-10-28T22:12:00.000Z',
      fechadoPor: ref('u1', 'Rose'),
      formas: d.esperado.map((e) => ({
        forma: e.forma,
        esperado: e.valor,
        informado: e.forma === 'dinheiro' ? 223 : e.valor,
        diferenca: e.forma === 'dinheiro' ? -20 : 0,
        motivo: e.forma === 'dinheiro' ? 'Troco errado' : null,
      })),
    },
  }
}

const DESPESAS = {
  itens: [
    { id: 'd1', descricao: 'Café e água', valor: 32, origem: 'gaveta', tipo: 'variavel', competencia: '2026-10', pagaEm: '2026-10-28', recorrenteId: null, criadaEm: '2026-10-28T12:00:00.000Z' },
    { id: 'd2', descricao: 'Aluguel', valor: 2800, origem: 'pix', tipo: 'fixa', competencia: '2026-10', pagaEm: '2026-10-05', recorrenteId: 'r1', criadaEm: '2026-10-05T12:00:00.000Z' },
  ],
  total: 2832,
  porTipo: { fixa: 2800, variavel: 32 },
  lembretes: [],
}

let chamadas: Chamada[]
/** O servidor guarda o fechamento: a releitura depois do POST devolve o dia fechado. */
let depoisDeFechar: unknown = null
function instalar(rotas: (c: Chamada) => Resposta | undefined, dia: () => Resposta = () => ({ status: 200, body: diaAberto() })) {
  chamadas = []
  depoisDeFechar = null
  globalThis.fetch = vi.fn(async (entrada: unknown, init?: RequestInit) => {
    const url = String(entrada)
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body
    const chamada = { url, method, body, headers: new Headers(init?.headers) }
    chamadas.push(chamada)
    const fixa: Record<string, () => Resposta> = {
      '/api/auth/me': () => ({ status: 200, body: corpoMe('gestor') }),
      '/api/agenda/hoje': () => ({ status: 200, body: hojeBase() }),
      '/api/financeiro/dia?data=2026-10-28': dia,
      '/api/financeiro/despesas?mes=2026-10': () => ({ status: 200, body: DESPESAS }),
    }
    if (method === 'POST' && url === '/api/financeiro/fechamento-caixa/previa') {
      // O servidor calcula a diferença; o teste simula esse cálculo com o esperado do dia aberto.
      const esperado = diaAberto().esperado
      const formas = (body as { formas: Array<{ forma: string; informado: number }> }).formas.map((f) => {
        const e = esperado.find((x) => x.forma === f.forma)!.valor
        return { forma: f.forma, esperado: e, informado: f.informado, diferenca: Math.round((f.informado - e) * 100) / 100 }
      })
      return new Response(JSON.stringify({ data: '2026-10-28', formas }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    const escrita = rotas(chamada)
    if (escrita && method === 'POST' && escrita.status === 200) depoisDeFechar = escrita.body
    const resposta =
      escrita ??
      (method === 'GET' && url === '/api/financeiro/dia?data=2026-10-28' && depoisDeFechar
        ? { status: 200, body: depoisDeFechar }
        : method === 'GET'
          ? fixa[url]?.()
          : undefined)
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

const posts = () => chamadas.filter((c) => c.method === 'POST' && !c.url.endsWith('/previa'))
const campo = (nome: string) => screen.getByLabelText(nome) as HTMLInputElement

beforeEach(() => {
  installDomStubs()
  sessionStorage.clear()
  definirTela(true)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('modelo do caixa', () => {
  it('lê valores em reais e soma em centavos', () => {
    expect(lerValor('1.250,50')).toBe(1250.5)
    expect(lerValor('243')).toBe(243)
    expect(lerValor('R$ 80,00')).toBe(80)
    expect(lerValor('')).toBeNull()
    expect(lerValor('abc')).toBeNull()
    expect(lerValor('1,234')).toBeNull()
    expect(diferenca(0.3, 0.1 + 0.2)).toBe(0)
    expect(diferenca(223, 243)).toBe(-20)
    expect(recebidoDoDia(diaAberto())).toEqual({ valor: 1050, quantidade: 10 })
  })
})

describe('Financeiro › Dia no computador', () => {
  it('mostra o dia por forma, a gaveta, as despesas do dia e a comanda sem fechamento; erro nunca vira zero', async () => {
    instalar(() => undefined)
    montar()
    expect(await screen.findByText('Recebido hoje · 10 comandas')).toBeTruthy()
    expect(screen.getByText('R$ 1.050,00')).toBeTruthy()
    expect(screen.getByText(/Previsto do dia: R\$ 1\.095,00/)).toBeTruthy()
    expect(screen.getByText('Dinheiro esperado na gaveta')).toBeTruthy()
    expect(screen.getByText(/Troco R\$ 100,00 \+ Dinheiro R\$ 175,00 − Saídas R\$ 32,00/)).toBeTruthy()
    expect(screen.getByText('Caixa de hoje aberto')).toBeTruthy()
    expect(screen.getByText('Crédito parcelado')).toBeTruthy()
    expect(screen.getByRole('table', { name: 'Comandas do dia' })).toBeTruthy()
    expect(screen.getByText('Ana Ribeiro')).toBeTruthy()
    expect(screen.getByText('Gorjetas · 100% das profissionais')).toBeTruthy()
    expect(screen.getByText('Café e água')).toBeTruthy()
    expect(screen.queryByText('Aluguel')).toBeNull()
    expect(screen.getAllByText('Gabi Fontes').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Fechar agora' })).toBeTruthy()
  })

  it('erro de leitura do caixa mostra "Tentar de novo", sem R$ 0,00', async () => {
    instalar(() => undefined, () => ({ status: 500 }))
    montar()
    expect(await screen.findByText('Não foi possível carregar o caixa')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
    expect(screen.queryByText('R$ 0,00')).toBeNull()
  })

  it('caixa legado sem conferência por forma (409) não inventa divisão', async () => {
    instalar(() => undefined, () => ({ status: 409, body: { code: 'CAIXA_LEGADO_SEM_DETALHE' } }))
    montar()
    expect(await screen.findByText('Caixa fechado no sistema anterior')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })

  it('fechar: diferença sem motivo não envia; com motivo envia as cinco formas com chave de idempotência', async () => {
    instalar((c) => (c.method === 'POST' && c.url === '/api/financeiro/fechamento-caixa' ? { status: 200, body: diaFechado() } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar o caixa' }))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('1 comanda sem fechamento')).toBeTruthy()

    const botao = () => within(painel).getByRole('button', { name: /Informe o que foi contado|Escolha o motivo|Fechar o caixa de hoje/ }) as HTMLButtonElement
    expect(botao().textContent).toBe('Informe o que foi contado')
    expect(botao().disabled).toBe(true)
    expect(campo('Pix informado').value).toBe('85,00')

    fireEvent.change(campo('Dinheiro contado'), { target: { value: '223,00' } })
    expect(await within(painel).findByText('falta R$ 20,00')).toBeTruthy()
    await waitFor(() => expect(botao().textContent).toBe('Escolha o motivo da diferença'))
    expect(botao().disabled).toBe(true)
    fireEvent.click(botao())
    expect(posts()).toHaveLength(0)

    fireEvent.click(within(painel).getByRole('button', { name: 'Troco errado' }))
    expect(botao().textContent).toBe('Fechar o caixa de hoje')
    fireEvent.click(botao())

    await waitFor(() => expect(posts()).toHaveLength(1))
    const [envio] = posts()
    expect(envio.body).toEqual({
      data: '2026-10-28',
      formas: [
        { forma: 'dinheiro', informado: 223 },
        { forma: 'pix', informado: 85 },
        { forma: 'debito', informado: 180 },
        { forma: 'credito_vista', informado: 310 },
        { forma: 'credito_parcelado', informado: 0 },
      ],
      motivo: 'Troco errado',
    })
    expect(envio.headers.get('Idempotency-Key')).toBeTruthy()

    // Fechado: somente leitura, com hora, autora, diferença e motivo registrados.
    expect(await screen.findByText(/Caixa de hoje fechado às 19:12 por Rose · faltaram R\$ 20,00/)).toBeTruthy()
    expect(screen.getByText(/Motivo: Troco errado\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Fechar o caixa' })).toBeNull()
    expect(screen.getByRole('columnheader', { name: 'Diferença' })).toBeTruthy()
  })

  it('caixa conferido sem diferença fecha sem pedir motivo', async () => {
    instalar((c) => (c.method === 'POST' ? { status: 200, body: { ...diaFechado(), fechamento: { ...diaFechado().fechamento!, formas: diaFechado().fechamento!.formas.map((f) => ({ ...f, informado: f.esperado, diferenca: 0, motivo: null })) } } } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar o caixa' }))
    const painel = await screen.findByRole('dialog')
    fireEvent.change(campo('Dinheiro contado'), { target: { value: '243' } })
    expect(within(painel).queryByText('Motivo da diferença')).toBeNull()
    fireEvent.click(await within(painel).findByRole('button', { name: 'Fechar o caixa de hoje' }))
    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(posts()[0].body).not.toHaveProperty('motivo')
    expect(await screen.findByText(/tudo conferido/)).toBeTruthy()
  })

  it('recusa do servidor (MOTIVO_OBRIGATORIO) aparece com a frase do caixa', async () => {
    instalar((c) => (c.method === 'POST' ? { status: 400, body: { erro: 'Motivo obrigatório para diferença', code: 'MOTIVO_OBRIGATORIO' } } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar o caixa' }))
    const painel = await screen.findByRole('dialog')
    fireEvent.change(campo('Dinheiro contado'), { target: { value: '243' } })
    fireEvent.click(await within(painel).findByRole('button', { name: 'Fechar o caixa de hoje' }))
    expect(await within(painel).findByText('Há diferença no caixa. Escolha o motivo antes de fechar.')).toBeTruthy()
  })
})

describe('Financeiro no celular', () => {
  it('só consulta: recebido, gaveta e aviso de que o caixa fecha no computador', async () => {
    definirTela(false)
    instalar(() => undefined)
    montar()
    expect(await screen.findByText('Recebido hoje')).toBeTruthy()
    expect(screen.getByText('10 comandas')).toBeTruthy()
    expect(screen.getByText('O caixa fecha no computador')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Fechar o caixa' })).toBeNull()
  })
})
