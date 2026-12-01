// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { definirTela } from '@/features/shell/__tests__/harness'
import { CadastrosPage } from '../screens/cadastros-page'
import { agruparPorCategoria, apelidoValido, habilitacoesAoEditarServico, lerDuracao, normalizarApelido, regraEmTexto, vinculosAoTrocarRegua } from '../model/model'

type Chamada = { url: string; method: string; body: unknown }
type Resposta = { status: number; body?: unknown }
type Rota = (chamada: Chamada) => Resposta | undefined

const ME = {
  id: 'u1', salonId: 'salao-1', nome: 'Rose', email: 'rose@salao.test', papel: 'gestor', profissionalId: null,
  profissional: null, salao: { nome: 'Studio Exemplo', slug: 'studio-exemplo' },
}
const foto = (id: string) => ({ id, url: `/fotos/${id}.jpg`, ordem: 1 })
const SERVICOS = [
  {
    id: 's1', nome: 'Corte feminino', categoria: 'Cabelo', precoBase: 80, duracaoMinutos: 45, fotos: [foto('f1'), foto('f2')],
    profissionais: [{ id: 'p1', nome: 'Bruna' }],
    upsells: [{ id: 'a1', nome: 'Finalização', preco: 20, duracaoMinutos: 15, modoComissao: 'herda', valorFixo: 0 }],
    reguas: [],
  },
  { id: 's2', nome: 'Botox capilar', categoria: 'Química', precoBase: 180, duracaoMinutos: 120, fotos: [], profissionais: [], upsells: [], reguas: [] },
]
const REGUAS = {
  servicos: [
    { id: 'r1', nome: 'Cabelo padrão', percentualA: 30, percentualB: 20, percentualC: 50, servicos: [{ id: 's1', nome: 'Corte feminino' }] },
    { id: 'r2', nome: 'Química', percentualA: 25, percentualB: 25, percentualC: 50, servicos: [{ id: 's2', nome: 'Botox capilar' }] },
  ],
  adicionais: [],
}
const PROFISSIONAIS = [
  {
    id: 'p1', nome: 'Bruna', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0, whatsapp: '47991203344', especialidade: 'Cabelo',
    servicoIds: ['s1'], regraRepasse: { frequencia: 'diaria', diaSemana: null, hora: '17:00', diasMes: [] },
    apelido: 'bruna', linkPessoal: '/studio-exemplo/bruna', acesso: { status: 'usa_app', conviteExpiraEm: null },
  },
  {
    id: 'p2', nome: 'Dani', tipoVinculo: 'sublocada', geraFinanceiro: false, aluguelMensal: 800, whatsapp: null, especialidade: 'Química',
    servicoIds: [], regraRepasse: null, linkPessoal: '/studio-exemplo/agendar?profissional=p2', acesso: { status: 'sem_acesso', conviteExpiraEm: null },
  },
]
const GETS: Record<string, unknown> = {
  '/api/auth/me': ME,
  '/api/servicos': SERVICOS,
  '/api/reguas': REGUAS,
  '/api/profissionais': PROFISSIONAIS,
}

let chamadas: Chamada[]
function instalar(rotas: Rota = () => undefined) {
  chamadas = []
  globalThis.fetch = vi.fn(async (entrada: unknown, init?: RequestInit) => {
    const url = String(entrada)
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body
    const chamada = { url, method, body }
    chamadas.push(chamada)
    const caminho = url.split('?')[0]
    const resposta = rotas(chamada) ?? (method === 'GET' && caminho in GETS ? { status: 200, body: GETS[caminho] } : undefined)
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
      <CadastrosPage />
      <Toaster />
    </QueryClientProvider>,
  )
}

const escritas = () => chamadas.filter((c) => c.method !== 'GET')

beforeEach(() => {
  sessionStorage.clear()
  definirTela(true)
})
afterEach(() => {
  cleanup()
  act(() => {
    toast.dismiss()
  })
  vi.restoreAllMocks()
})

describe('modelo dos cadastros', () => {
  it('apelido: só a-z, 0-9 e hífen, 2–30, sem os reservados', () => {
    expect(normalizarApelido('Bruna Lima')).toBe('bruna-lima')
    expect(normalizarApelido('Ân@gela')).toBe('angela')
    expect(apelidoValido('')).toBe(true)
    expect(apelidoValido('bruna')).toBe(true)
    expect(apelidoValido('b')).toBe(false)
    expect(apelidoValido('agendar')).toBe(false)
  })

  it('lê duração como no lab e agrupa por categoria', () => {
    expect(lerDuracao('1h30')).toBe(90)
    expect(lerDuracao('45 min')).toBe(45)
    expect(lerDuracao('2h')).toBe(120)
    expect(lerDuracao('abc')).toBeNull()
    expect(agruparPorCategoria(SERVICOS as never).map((g) => g.categoria)).toEqual(['Cabelo', 'Química'])
    expect(regraEmTexto({ frequencia: 'semanal', diaSemana: 5, hora: '18:00' })).toBe('Semanal · sexta')
    expect(regraEmTexto({ frequencia: 'quinzenal', diaSemana: null, hora: null })).toBe('Quinzenal · dias 1 e 16')
  })

  it('trocar a régua entra na nova e sai da antiga; quem faz muda só quem entrou ou saiu', () => {
    expect(vinculosAoTrocarRegua('s1', 'r2', REGUAS.servicos as never)).toEqual([
      { id: 'r1', servicoIds: [] },
      { id: 'r2', servicoIds: ['s2', 's1'] },
    ])
    expect(habilitacoesAoEditarServico('s1', ['p2'], PROFISSIONAIS as never)).toEqual([
      { id: 'p1', servicoIds: [] },
      { id: 'p2', servicoIds: ['s1'] },
    ])
  })
})

describe('Cadastros no computador', () => {
  it('Serviços: agrupa por categoria, mostra régua, quem faz e "sem foto" — e todo serviço aparece na vitrine', async () => {
    instalar()
    montar()
    expect(await screen.findByText('Corte feminino')).toBeTruthy()
    expect(screen.getByText('1 serviço sem foto')).toBeTruthy()
    expect(screen.getByText('sem foto')).toBeTruthy()
    expect(screen.getByText('Cabelo padrão')).toBeTruthy()
    expect(screen.getAllByText('Aparece')).toHaveLength(2)
    expect(screen.getByText('R$ 80,00')).toBeTruthy()
    expect(screen.getByText('Finalização')).toBeTruthy()
    expect(screen.queryByRole('switch', { name: /Mostrar na vitrine/ })).toBeNull()
  })

  it('editar serviço: salva dados, habilitações e troca de régua (entra na nova antes de sair da antiga)', async () => {
    instalar((c) => (c.method === 'PUT' ? { status: 200, body: { id: 'x' } } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('row', { name: 'Editar Corte feminino' }))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('Aparece na vitrine')).toBeTruthy()
    fireEvent.change(within(painel).getByLabelText('Preço'), { target: { value: '90,00' } })
    fireEvent.click(within(painel).getByRole('button', { name: /Dani/ }))
    fireEvent.click(within(painel).getByRole('radio', { name: /Química · 25\/25\/50/ }))
    fireEvent.click(within(painel).getByRole('button', { name: 'Salvar serviço' }))

    await waitFor(() => expect(escritas()).toHaveLength(4))
    expect(escritas()[0]).toMatchObject({ url: '/api/servicos', method: 'PUT', body: { id: 's1', precoBase: 90, duracaoMinutos: 45, categoria: 'Cabelo' } })
    expect(escritas()[1]).toMatchObject({ url: '/api/profissionais/p2/servicos', body: { servicoIds: ['s1'] } })
    expect(escritas()[2]).toMatchObject({ url: '/api/reguas', body: { id: 'r2', tipo: 'servico', servicoIds: ['s2', 's1'] } })
    expect(escritas()[3]).toMatchObject({ url: '/api/reguas', body: { id: 'r1', servicoIds: [] } })
    expect(await screen.findByText('Corte feminino salvo · vale para os próximos atendimentos')).toBeTruthy()
  })

  it('foto: exige a autorização e mostra a recusa do servidor quando passa de 3', async () => {
    instalar((c) =>
      c.method === 'POST' && c.url === '/api/servicos/s1/fotos'
        ? { status: 409, body: { erro: 'Limite de fotos atingido', code: 'LIMITE_FOTOS' } }
        : undefined,
    )
    montar()
    fireEvent.click(await screen.findByRole('row', { name: 'Editar Corte feminino' }))
    const painel = await screen.findByRole('dialog')
    const autorizacao = within(painel).getByRole('checkbox', { name: /Tenho autorização/ }) as HTMLInputElement
    fireEvent.click(autorizacao)
    expect((within(painel).getByRole('button', { name: 'Adicionar foto' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(autorizacao)
    const arquivo = new File([new Uint8Array([1, 2, 3])], 'foto.jpg', { type: 'image/jpeg' })
    fireEvent.change(within(painel).getByLabelText('Escolher foto'), { target: { files: [arquivo] } })

    expect(await within(painel).findByText('Cada serviço aceita até 3 fotos. Remova uma para adicionar outra.')).toBeTruthy()
    const envio = chamadas.find((c) => c.method === 'POST')!
    expect(envio.body).toBeInstanceOf(FormData)
    expect((envio.body as FormData).get('autorizacao')).toBe('true')
  })

  it('régua: soma diferente de 100% bloqueia; corrigida, salva com os percentuais', async () => {
    instalar((c) => (c.method === 'PUT' ? { status: 200, body: { id: 'r1' } } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('radio', { name: 'Réguas' }))
    fireEvent.click(await screen.findByRole('button', { name: /Cabelo padrão/ }))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('Soma 100% ✓')).toBeTruthy()
    expect(within(painel).getByText('Corte feminino')).toBeTruthy()

    fireEvent.change(within(painel).getByLabelText('A · Salão em %'), { target: { value: '40' } })
    expect(within(painel).getByText('Soma 110% · precisa dar 100%')).toBeTruthy()
    const salvar = within(painel).getByRole('button', { name: 'Salvar régua' }) as HTMLButtonElement
    expect(salvar.disabled).toBe(true)

    fireEvent.change(within(painel).getByLabelText('C · Execução em %'), { target: { value: '40' } })
    expect(salvar.disabled).toBe(false)
    fireEvent.click(salvar)
    await waitFor(() => expect(escritas()).toHaveLength(1))
    expect(escritas()[0]).toMatchObject({
      url: '/api/reguas', method: 'PUT',
      body: { id: 'r1', tipo: 'servico', nome: 'Cabelo padrão', percentualA: 40, percentualB: 20, percentualC: 40 },
    })
  })

  it('equipe: vínculo, repasse e acesso; convite gera o link para copiar', async () => {
    instalar((c) =>
      c.method === 'POST' && c.url === '/api/profissionais/convite'
        ? { status: 201, body: { conviteUrl: '/convite?token=abc', token: 'abc' } }
        : undefined,
    )
    montar()
    fireEvent.click(await screen.findByRole('radio', { name: 'Equipe' }))
    expect(await screen.findByText('Diário · 17:00')).toBeTruthy()
    expect(screen.getByText('paga aluguel de R$ 800,00/mês')).toBeTruthy()
    expect(screen.getByText('Usa o app')).toBeTruthy()
    expect(screen.getByText('Sem acesso')).toBeTruthy()

    fireEvent.click(screen.getByRole('row', { name: 'Editar Dani' }))
    const painel = await screen.findByRole('dialog')
    expect((within(painel).getByRole('radio', { name: /Sublocada/ }) as HTMLElement).getAttribute('aria-checked')).toBe('true')
    expect((within(painel).getByLabelText('Aluguel mensal') as HTMLInputElement).value).toBe('R$ 800,00')
    fireEvent.change(within(painel).getByLabelText('E-mail para entrar'), { target: { value: 'dani@email.com' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Convidar' }))

    expect(await within(painel).findByText(/\/convite\?token=abc$/)).toBeTruthy()
    expect(escritas()[0]).toMatchObject({ body: { profissionalId: 'p2', email: 'dani@email.com' } })
  })

  it('nova profissional: cria, habilita serviços e grava a regra de repasse', async () => {
    instalar((c) => {
      if (c.method === 'POST' && c.url === '/api/profissionais') return { status: 201, body: { id: 'p9' } }
      if (c.method === 'PUT') return { status: 200, body: {} }
      return undefined
    })
    montar()
    fireEvent.click(await screen.findByRole('radio', { name: 'Equipe' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Nova profissional' }))
    const painel = await screen.findByRole('dialog')
    fireEvent.change(within(painel).getByLabelText('Nome'), { target: { value: 'Lia' } })
    fireEvent.change(within(painel).getByLabelText('WhatsApp'), { target: { value: '47992107788' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Botox capilar' }))
    fireEvent.click(within(painel).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(escritas()).toHaveLength(3))
    expect(escritas()[0]).toMatchObject({ url: '/api/profissionais', method: 'POST', body: { nome: 'Lia', whatsapp: '47992107788', tipoVinculo: 'comissionada' } })
    expect(escritas()[1]).toMatchObject({ url: '/api/profissionais/p9/servicos', body: { servicoIds: ['s2'] } })
    expect(escritas()[2]).toMatchObject({ url: '/api/profissionais/p9/regra-repasse', body: { frequencia: 'semanal', diaSemana: 5, hora: '18:00' } })
  })

  it('apelido do link pessoal: normaliza ao digitar, recusa curto demais e grava no PUT', async () => {
    instalar((c) => (c.method === 'PUT' ? { status: 200, body: {} } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('radio', { name: 'Equipe' }))
    fireEvent.click(await screen.findByRole('row', { name: 'Editar Dani' }))
    const painel = await screen.findByRole('dialog')
    const campo = within(painel).getByLabelText('Apelido do link pessoal') as HTMLInputElement
    expect(campo.value).toBe('')
    expect(within(painel).getByText('studio-exemplo/apelido · vazio usa o link longo')).toBeTruthy()

    fireEvent.change(campo, { target: { value: 'D' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Salvar' }))
    expect(await within(painel).findByText('De 2 a 30 letras, números ou hífen')).toBeTruthy()
    expect(escritas()).toHaveLength(0)

    fireEvent.change(campo, { target: { value: 'Dáni Souza!' } })
    expect(campo.value).toBe('dani-souza')
    fireEvent.click(within(painel).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(escritas().length).toBeGreaterThan(0))
    expect(escritas()[0]).toMatchObject({ url: '/api/profissionais', method: 'PUT', body: { id: 'p2', apelido: 'dani-souza' } })
  })

  it('sublocada: "Vence todo dia N" editável vai no PUT como aluguelVencimentoDia', async () => {
    instalar((c) => (c.method === 'PUT' ? { status: 200, body: {} } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('radio', { name: 'Equipe' }))
    fireEvent.click(await screen.findByRole('row', { name: 'Editar Dani' }))
    const painel = await screen.findByRole('dialog')
    const campo = within(painel).getByLabelText('Vence todo dia') as HTMLInputElement
    expect(campo.value).toBe('5')
    fireEvent.change(campo, { target: { value: '12' } })
    expect(within(painel).getByText(/Vence todo dia 12/)).toBeTruthy()
    fireEvent.click(within(painel).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(escritas().length).toBeGreaterThan(0))
    expect(escritas()[0]).toMatchObject({ url: '/api/profissionais', method: 'PUT', body: { id: 'p2', aluguelVencimentoDia: 12 } })
  })

  it('chave Pix: aparece preenchida e vai no PUT', async () => {
    instalar((c) => (c.method === 'PUT' ? { status: 200, body: {} } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('radio', { name: 'Equipe' }))
    fireEvent.click(await screen.findByRole('row', { name: 'Editar Dani' }))
    const painel = await screen.findByRole('dialog')
    const campo = within(painel).getByLabelText('Chave Pix') as HTMLInputElement
    expect(campo.value).toBe('')
    fireEvent.change(campo, { target: { value: ' dani@pix.com ' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(escritas().length).toBeGreaterThan(0))
    expect(escritas()[0]).toMatchObject({ url: '/api/profissionais', method: 'PUT', body: { id: 'p2', chavePix: 'dani@pix.com' } })
  })

  it('serviço inativo: aparece esmaecido, pede incluirInativos e "Reativar" faz PUT ativo:true', async () => {
    const inativo = { id: 's3', nome: 'Hidratação', categoria: 'Cabelo', precoBase: 60, duracaoMinutos: 30, fotos: [], profissionais: [], upsells: [], reguas: [], ativo: false }
    instalar((c) => {
      if (c.method === 'GET' && c.url.startsWith('/api/servicos')) return { status: 200, body: [...SERVICOS, inativo] }
      if (c.method === 'PUT') return { status: 200, body: {} }
      return undefined
    })
    montar()
    fireEvent.click(await screen.findByRole('row', { name: 'Editar Hidratação' }))
    expect(chamadas.some((c) => c.url === '/api/servicos?incluirInativos=1')).toBe(true)
    const painel = await screen.findByRole('dialog')
    fireEvent.click(within(painel).getByRole('button', { name: 'Reativar' }))
    await waitFor(() => expect(escritas().length).toBeGreaterThan(0))
    expect(escritas()[0]).toMatchObject({ url: '/api/servicos', method: 'PUT', body: { id: 's3', ativo: true } })
  })

  it('celular: só o aviso de que os cadastros ficam no computador', async () => {
    definirTela(false)
    instalar()
    montar()
    expect(screen.getByText('Cadastros completos no computador')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})

describe('Adicionais no serviço (decisão de Thyago, 2026-11-03)', () => {
  const ADICIONAIS = [
    { id: 'a1', nome: 'Finalização', preco: 20, duracaoMinutos: 15, modoComissao: 'herda', valorFixo: 0, reguas: [] },
    { id: 'a2', nome: 'Hidratação', preco: 40, duracaoMinutos: 20, modoComissao: 'herda', valorFixo: 0, reguas: [] },
  ]
  async function abrirServico(rotas: Rota = () => undefined) {
    instalar((c) => (c.method === 'GET' && c.url === '/api/adicionais' ? { status: 200, body: ADICIONAIS } : rotas(c)))
    montar()
    fireEvent.click((await screen.findAllByText('Corte feminino'))[0])
    await screen.findByText('Vincular adicional')
    await waitFor(() => expect(chamadas.some((c) => c.url === '/api/adicionais')).toBe(true))
    await new Promise((r) => setTimeout(r, 0))
  }

  it('vincula um adicional existente', async () => {
    await abrirServico((c) => (c.method === 'POST' && c.url === '/api/servicos/upsell' ? { status: 201, body: { id: 'a2' } } : undefined))
    fireEvent.click(screen.getByText('Vincular adicional'))
    fireEvent.click(await screen.findByRole('button', { name: /Hidratação/ }))
    await waitFor(() => expect(escritas()).toEqual([expect.objectContaining({ url: '/api/servicos/upsell', method: 'POST', body: { servicoId: 's1', adicionalId: 'a2' } })]))
  })

  it('tira o adicional do serviço', async () => {
    await abrirServico((c) => (c.method === 'DELETE' ? { status: 200, body: { ok: true } } : undefined))
    fireEvent.click(screen.getByRole('button', { name: 'Tirar Finalização deste serviço' }))
    await waitFor(() => expect(escritas()[0]?.url).toBe('/api/servicos/upsell?servicoId=s1&adicionalId=a1'))
  })

  it('régua própria só entra depois que a régua existe: um adicional "próprio" sem régua não fecharia a comanda', async () => {
    await abrirServico((c) => {
      if (c.method === 'POST' && c.url === '/api/servicos/upsell') return { status: 201, body: { id: 'novo' } }
      if (c.method === 'POST' && c.url === '/api/reguas') return { status: 201, body: { id: 'r9' } }
      if (c.method === 'PUT' && c.url === '/api/adicionais') return { status: 200, body: { ok: true } }
      return undefined
    })
    fireEvent.click(screen.getByText('Vincular adicional'))
    fireEvent.click(await screen.findByRole('button', { name: 'Criar novo' }))
    fireEvent.change(screen.getByLabelText('Nome do adicional'), { target: { value: 'Ampola' } })
    fireEvent.change(screen.getByLabelText('Preço do adicional'), { target: { value: '30,00' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Régua própria' }))
    fireEvent.change(screen.getByLabelText('Salão %'), { target: { value: '40' } })
    fireEvent.change(screen.getByLabelText('Produto %'), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Execução %'), { target: { value: '50' } })
    // O comando lê a intenção salva ao montar: uma pessoa nunca clica antes disso.
    await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
    fireEvent.click(screen.getByRole('button', { name: 'Criar e vincular' }))
    await waitFor(() => expect(escritas()).toHaveLength(3))
    const [criar, regua, ligar] = escritas()
    expect(criar).toMatchObject({ url: '/api/servicos/upsell', body: { modoComissao: 'herda', nome: 'Ampola', preco: 30 } })
    expect(regua).toMatchObject({ url: '/api/reguas', body: { tipo: 'adicional', tipoId: 'novo', percentualA: 40, percentualB: 10, percentualC: 50 } })
    expect(ligar).toMatchObject({ url: '/api/adicionais', method: 'PUT', body: { id: 'novo', modoComissao: 'proprio' } })
  })

  it('recusa régua própria que não soma 100%', async () => {
    await abrirServico()
    fireEvent.click(screen.getByText('Vincular adicional'))
    fireEvent.click(await screen.findByRole('button', { name: 'Criar novo' }))
    fireEvent.change(screen.getByLabelText('Nome do adicional'), { target: { value: 'Ampola' } })
    fireEvent.change(screen.getByLabelText('Preço do adicional'), { target: { value: '30,00' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Régua própria' }))
    fireEvent.change(screen.getByLabelText('Salão %'), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar e vincular' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Precisam somar 100%')
    expect(escritas()).toHaveLength(0)
  })
})


describe('THY-60: abrir cadastro com leitura em erro', () => {
  it('mostra o erro no painel em vez de não fazer nada, e abre o formulário ao tentar de novo', async () => {
    let falhar = true
    instalar((c) => (c.url.split('?')[0] === '/api/reguas' && falhar ? { status: 503, body: { erro: 'x' } } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Novo serviço' }))
    const painel = await screen.findByRole('dialog')
    expect(await within(painel).findByText('Não foi possível abrir o cadastro')).toBeTruthy()
    falhar = false
    fireEvent.click(within(painel).getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(within(screen.getByRole('dialog')).queryByText('Não foi possível abrir o cadastro')).toBeNull())
    expect(await within(screen.getByRole('dialog')).findByLabelText(/Nome/)).toBeTruthy()
  })
})
