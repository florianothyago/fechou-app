// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { definirTela } from '@/features/shell/__tests__/harness'
import { ConfiguracoesPage } from '../screens/configuracoes-page'
import { descreverMudancas } from '../screens/secao-historico'
import { filtrarSecoes } from '../model/secoes'

type Chamada = { url: string; method: string; body: unknown }
type Resposta = { status: number; body?: unknown }
type Rota = (chamada: Chamada) => Resposta | Promise<Resposta> | undefined

const ME = {
  id: 'u1', salonId: 'salao-1', nome: 'Rose', email: 'rose@salao.test', papel: 'gestor', profissionalId: null,
  profissional: null, salao: { nome: 'Studio Exemplo', slug: 'studio-exemplo' },
}
const SALAO = {
  id: 'salao-1', nome: 'Studio Exemplo', slug: 'studio-exemplo', tema: 'day', timeZone: 'America/Sao_Paulo',
  endereco: 'Rua Exemplo, 100 · Blumenau', comoChegar: null, comodidades: ['Estacionamento'],
  whatsapp: '4733331200', instagram: '@studioexemplo',
  horaAbertura: 540, horaFechamento: 1140, cicloRetornoPadraoDias: 60, cooldownPromoDias: 15, reativacaoAuto: false,
  webhookUrl: null, webhookConfigurado: false,
}
const AGENDA = { janelaReservaDias: 60, antecedenciaReservaMin: 120, limiteCancelamentoLinkMin: 1440, listaEsperaAtiva: true, listaEsperaPrazoMin: 30 }
const HORARIOS = {
  horarios: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ diaSemana: d, abreMin: d === 0 || d === 1 ? null : 540, fechaMin: d === 0 || d === 1 ? null : 1140 })),
  feriados: [{ data: '2026-11-20', nome: 'Consciência Negra', fechado: true, abreMin: null, fechaMin: null }],
  legado: false,
}
const GETS: Record<string, unknown> = {
  '/api/auth/me': ME,
  '/api/configuracoes?secao=salao': SALAO,
  '/api/configuracoes?secao=horarios': HORARIOS,
  '/api/configuracoes?secao=agenda-online': AGENDA,
  '/api/configuracoes?secao=mensagens': { aniversarioAtivo: true, aniversarioTexto: 'Ganhe uma hidratação' },
  '/api/configuracoes?secao=dinheiro': { trocoInicialCentavos: 10000 },
  '/api/onboarding/status': {
    completo: false, profissionais: 2, servicos: 3, reguas: 3,
    pendencias: [{ code: 'TIME_ZONE', action: 'configuration' }, { code: 'SCHEDULE', action: 'configuration' }],
  },
  '/api/profissionais': [
    { id: 'p1', nome: 'Bruna Alves', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0 },
    { id: 'p2', nome: 'Dani Rocha', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0 },
  ],
  // Bruna segue o salão; Dani só trabalha de quarta a sexta, das 12 às 20.
  '/api/profissionais/p1/escala': { dias: [] },
  '/api/profissionais/p2/escala': {
    dias: [
      { diaSemana: 3, abreMin: 720, fechaMin: 1200 },
      { diaSemana: 4, abreMin: 720, fechaMin: 1200 },
      { diaSemana: 5, abreMin: 720, fechaMin: 1200 },
    ],
  },
  '/api/profissionais/acessos': [],
  '/api/configuracoes/historico': [
    {
      id: 'h1', usuarioId: 'u1', salonId: 'salao-1', secao: 'agenda-online', autora: 'Rose', criadoEm: '2026-10-29T12:12:00.000Z',
      antes: { ...AGENDA, janelaReservaDias: 30 }, depois: AGENDA,
    },
  ],
}

// Datas inclusivas; a lista vem do servidor com as contagens prontas.
const AUSENCIAS = [
  { id: 'a1', profissional: { id: 'p2', nome: 'Dani Rocha' }, tipo: 'ferias', inicio: '2026-12-15', fim: '2026-12-22', clientesAfetadas: 9, avisadas: 9 },
  { id: 'a2', profissional: { id: 'p1', nome: 'Bruna Alves' }, tipo: 'folga', inicio: '2026-11-07', fim: '2026-11-07', clientesAfetadas: 0, avisadas: 0 },
]

let chamadas: Chamada[]
function instalar(rotas: Rota = () => undefined) {
  chamadas = []
  globalThis.fetch = vi.fn(async (entrada: unknown, init?: RequestInit) => {
    const url = String(entrada)
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    const chamada = { url, method, body }
    chamadas.push(chamada)
    const resposta =
      (await rotas(chamada)) ??
      (method === 'GET' && url in GETS ? { status: 200, body: GETS[url] } : undefined) ??
      (method === 'GET' && url.startsWith('/api/configuracoes/ausencias?desde=') ? { status: 200, body: AUSENCIAS } : undefined)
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
      <ConfiguracoesPage />
      <Toaster />
    </QueryClientProvider>,
  )
}

const puts = () => chamadas.filter((c) => c.method === 'PUT')

async function abrirSecao(nome: string) {
  const nav = await screen.findByRole('navigation', { name: 'Seções de configurações' })
  fireEvent.click(within(nav).getByRole('button', { name: new RegExp(nome) }))
}

beforeEach(() => {
  sessionStorage.clear()
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  definirTela(true)
})
afterEach(() => {
  cleanup()
  act(() => {
    toast.dismiss()
  })
  vi.restoreAllMocks()
})

describe('THY-60: falhas de leitura aparecem', () => {
  const ACESSOS = [
    { id: 'u-bruna', nome: 'Bruna Alves', email: 'bruna@salao.test', papel: 'profissional', profissionalId: 'p1' },
    { id: 'u-ana', nome: 'Ana Balcão', email: 'ana@salao.test', papel: 'recepcionista', profissionalId: null },
  ]

  it('acessos com erro não oferece convite para quem já tem acesso e volta ao tentar de novo', async () => {
    let falhar = true
    instalar((c) => (c.url === '/api/profissionais/acessos' ? (falhar ? { status: 503, body: { erro: 'x' } } : { status: 200, body: ACESSOS }) : undefined))
    montar()
    await abrirSecao('Acessos')
    expect(await screen.findByText('Não foi possível carregar os acessos')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Convidar (Bruna|Dani)/ })).toBeNull()
    falhar = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Ana Balcão')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Convidar Dani' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Convidar Bruna' })).toBeNull()
  })

  it('pendências com erro não somem do menu', async () => {
    let falhar = true
    instalar((c) => (c.url === '/api/onboarding/status' && falhar ? { status: 503, body: { erro: 'x' } } : undefined))
    montar()
    await abrirSecao('Salão')
    const nav = screen.getByRole('navigation', { name: 'Seções de configurações' })
    expect(await within(nav).findByText('Não foi possível conferir as pendências.')).toBeTruthy()
    falhar = false
    fireEvent.click(within(nav).getByRole('button', { name: 'Tentar de novo' }))
    expect(await within(nav).findByLabelText('2 pendências')).toBeTruthy()
    expect(within(nav).queryByText('Não foi possível conferir as pendências.')).toBeNull()
  })
})

describe('Configurações no computador', () => {
  it('mostra serviços pendentes mesmo com caminho reservável', async () => {
    instalar(c => c.url === '/api/onboarding/status' ? {status:200,body:{completo:true,profissionais:1,servicos:3,reguas:1,pendencias:[{code:'SERVICE_PROFESSIONAL',entityId:'s2',entityName:'Escova'},{code:'APPLICABLE_COMMISSION_RULE',entityId:'s3',entityName:'Corte'}]}} : undefined)
    montar()
    await abrirSecao('O que falta')
    expect(await screen.findByText('Escolher profissional para Escova')).toBeTruthy()
    expect(screen.getByText('Definir a régua de comissão para Corte')).toBeTruthy()
    expect(screen.getByText('Salão pronto para reservas')).toBeTruthy()
    expect(screen.getByText('2 itens pendentes')).toBeTruthy()
  })

  it('"O que falta" lista as pendências do servidor e Resolver abre a seção certa', async () => {
    instalar()
    montar()
    expect(await screen.findByText('Confirmar o fuso horário do salão')).toBeTruthy()
    expect(screen.getByText('Definir o horário de funcionamento por dia')).toBeTruthy()
    expect(screen.getByText('Configuração em andamento')).toBeTruthy()
    expect(screen.getByText('2 itens pendentes')).toBeTruthy()
    expect(screen.getByLabelText('2 pendências')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Resolver: Confirmar o fuso horário do salão' }))
    expect(await screen.findByRole('heading', { name: 'Salão' })).toBeTruthy()
    expect(((await screen.findByLabelText('Nome do salão')) as HTMLInputElement).value).toBe('Studio Exemplo')
  })

  it('busca por palavra do lab filtra as seções (sem acento) e Enter abre a primeira', async () => {
    expect(filtrarSecoes('ferias').map((s) => s.id)).toEqual(['escala'])
    expect(filtrarSecoes('lembrete').map((s) => s.id)).toEqual(['mensagens'])
    instalar()
    montar()
    const campo = await screen.findByLabelText('Buscar ajuste')
    fireEvent.change(campo, { target: { value: 'troco' } })
    const nav = screen.getByRole('navigation', { name: 'Seções de configurações' })
    expect(within(nav).queryByRole('button', { name: /Salão/ })).toBeNull()
    fireEvent.keyDown(campo, { key: 'Enter' })
    expect(await screen.findByRole('heading', { name: 'Dinheiro' })).toBeTruthy()
    fireEvent.change(campo, { target: { value: 'zzzz' } })
    expect(screen.getByText(/Nenhum ajuste encontrado/)).toBeTruthy()
  })

  it('Agenda online: a prévia acompanha o rascunho, Salvar envia só o campo mudado e Desfazer volta o valor anterior', async () => {
    instalar(({ method, body }) =>
      method === 'PUT'
        ? { status: 200, body: { ...AGENDA, ...((body as { dados: object }).dados) } }
        : undefined,
    )
    montar()
    await abrirSecao('Agenda online')
    const prev = await screen.findByLabelText('Prévia: como a cliente vê')
    expect(within(prev).getByText('Reservas até 2 h antes')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()

    const antecedencia = screen.getByRole('group', { name: 'Antecedência mínima' })
    fireEvent.click(within(antecedencia).getByRole('button', { name: '1 dia' }))
    expect(within(prev).getByText('Reservas até 1 dia antes')).toBeTruthy()
    expect(screen.getByText('Alterações ainda não salvas.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Agenda online salvo')).toBeTruthy()
    expect(puts()).toHaveLength(1)
    expect(puts()[0].body).toEqual({ secao: 'agenda-online', dados: { antecedenciaReservaMin: 1440 } })

    fireEvent.click(await screen.findByRole('button', { name: /Desfazer/ }))
    await waitFor(() => expect(puts()).toHaveLength(2))
    expect(puts()[1].body).toEqual({ secao: 'agenda-online', dados: { antecedenciaReservaMin: 120 } })
    await waitFor(() => expect(within(screen.getByLabelText('Prévia: como a cliente vê')).getByText('Reservas até 2 h antes')).toBeTruthy())
  })

  it('valor fora da faixa mostra o erro do servidor e mantém o rascunho', async () => {
    instalar(({ method }) => (method === 'PUT' ? { status: 400, body: { erro: 'Valor fora da faixa', code: 'VALIDATION_ERROR' } } : undefined))
    montar()
    await abrirSecao('Agenda online')
    const campo = await screen.findByLabelText('Janela de agendamento em dias')
    fireEvent.change(campo, { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Valor fora da faixa')
    expect((screen.getByLabelText('Janela de agendamento em dias') as HTMLInputElement).value).toBe('0')
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeTruthy()
    expect(screen.queryByText('Agenda online salvo')).toBeNull()
  })

  it('campo numérico vazio trava o Salvar sem chamar o servidor', async () => {
    instalar()
    montar()
    await abrirSecao('Agenda online')
    fireEvent.change(await screen.findByLabelText('Janela de agendamento em dias'), { target: { value: '' } })
    expect((screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled).toBe(true)
    expect(puts()).toHaveLength(0)
  })

  it('resposta perdida na rede vira "tentar de novo" com a mesma tentativa', async () => {
    let falhou = false
    instalar(({ method, body }) => {
      if (method !== 'PUT') return undefined
      if (!falhou) {
        falhou = true
        throw new TypeError('rede')
      }
      return { status: 200, body: { ...AGENDA, ...((body as { dados: object }).dados) } }
    })
    montar()
    await abrirSecao('Agenda online')
    const janela = await screen.findByRole('group', { name: 'Janela de agendamento' })
    fireEvent.click(within(janela).getByRole('button', { name: '90 dias' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText(/Não deu para confirmar se salvou/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Agenda online salvo')).toBeTruthy()
    expect(puts()).toHaveLength(2)
    expect(puts()[1].body).toEqual(puts()[0].body)
  })

  it('Horários: feriado novo é data civil, o PUT leva as duas listas e o servidor pode recusar', async () => {
    instalar(({ method }) => (method === 'PUT' ? { status: 400, body: { erro: 'Data inválida' } } : undefined))
    montar()
    await abrirSecao('Horários e feriados')
    expect(await screen.findByText('20/11')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-12-25' } })
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Natal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar data' }))
    expect(screen.getByText('25/12')).toBeTruthy()
    fireEvent.click(screen.getByRole('switch', { name: 'Segunda aberto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Data inválida')
    const corpo = puts()[0].body as { secao: string; dados: { horarios: Array<{ diaSemana: number; abreMin: number | null }>; feriados: Array<{ data: string; fechado: boolean }> } }
    expect(corpo.secao).toBe('horarios')
    expect(corpo.dados.feriados.map((f) => f.data)).toEqual(['2026-11-20', '2026-12-25'])
    expect(corpo.dados.horarios).toHaveLength(7)
    expect(corpo.dados.horarios[1]).toEqual({ diaSemana: 1, abreMin: 540, fechaMin: 1140 })
  })

  it('Histórico mostra autora, antes e depois', async () => {
    instalar()
    montar()
    await abrirSecao('Histórico')
    const tabela = await screen.findByRole('table')
    expect(within(tabela).getByText('Rose')).toBeTruthy()
    expect(within(tabela).getByText('Dias à frente na agenda online')).toBeTruthy()
    expect(within(tabela).getByText('30 dias')).toBeTruthy()
    expect(within(tabela).getByText('60 dias')).toBeTruthy()
  })

  it('descreverMudancas lista só o que mudou e nunca mostra endereço de envio', () => {
    const m = descreverMudancas({
      antes: { nome: 'A', webhookUrl: 'https://x.test/h?t=1', trocoInicialCentavos: 0 },
      depois: { nome: 'B', webhookUrl: 'https://y.test/h?t=2', trocoInicialCentavos: 0 },
    })
    expect(m).toEqual([{ campo: 'nome', rotulo: 'Nome do salão', antes: 'A', depois: 'B' }])
  })

  it('Acessos: convite de recepcionista envia só o e-mail e entrega o link sem mostrar o segredo', async () => {
    instalar(({ url, method }) =>
      method === 'POST' && url === '/api/recepcionistas/convite'
        ? { status: 201, body: { ok: true, token: 'SEGREDO-DO-TOKEN', conviteUrl: '/aceitar-convite?token=SEGREDO-DO-TOKEN', email: 'ana@salao.test', role: 'recepcionista' } }
        : undefined,
    )
    montar()
    await abrirSecao('Acessos')
    expect(await screen.findByText('Bruna Alves')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '+ Convidar recepcionista' }))
    fireEvent.change(screen.getByLabelText(/E-mail de recepcionista/), { target: { value: 'ana@salao.test' } })
    await waitFor(() => expect((screen.getByRole('button', { name: 'Criar convite' }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect(await screen.findByText('Convite criado para ana@salao.test')).toBeTruthy()
    const post = chamadas.find((c) => c.method === 'POST')
    expect(post?.body).toEqual({ email: 'ana@salao.test' })
    expect((screen.getByLabelText('Link do convite') as HTMLInputElement).value).toContain('/aceitar-convite?token=')
    expect(document.body.textContent).not.toContain('"token"')
  })

  it('Acessos: convite de profissional leva profissionalId e e-mail', async () => {
    instalar(({ url, method }) =>
      method === 'POST' && url === '/api/profissionais/convite'
        ? { status: 201, body: { ok: true, token: 't', conviteUrl: '/aceitar-convite?token=t', email: 'bruna@salao.test', profissionalId: 'p1' } }
        : undefined,
    )
    montar()
    await abrirSecao('Acessos')
    fireEvent.click(await screen.findByRole('button', { name: 'Convidar Bruna' }))
    fireEvent.change(screen.getByLabelText(/E-mail de Bruna/), { target: { value: 'bruna@salao.test' } })
    await waitFor(() => expect((screen.getByRole('button', { name: 'Criar convite' }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }))
    expect(await screen.findByText('Convite criado para bruna@salao.test')).toBeTruthy()
    expect(chamadas.find((c) => c.method === 'POST')?.body).toEqual({ profissionalId: 'p1', email: 'bruna@salao.test' })
  })

  it('Salão como no lab: nome, endereço, WhatsApp, Instagram e destaques; PUT só com o que mudou', async () => {
    instalar(({ method, body }) =>
      method === 'PUT' ? { status: 200, body: { ...SALAO, ...((body as { dados: object }).dados) } } : undefined,
    )
    montar()
    await abrirSecao('Salão')
    expect(((await screen.findByLabelText('Endereço do salão')) as HTMLInputElement).value).toBe('Rua Exemplo, 100 · Blumenau')
    expect((screen.getByLabelText('WhatsApp do salão') as HTMLInputElement).value).toBe('(47) 3333-1200')
    expect((screen.getByLabelText('Instagram do salão') as HTMLInputElement).value).toBe('@studioexemplo')
    // Fuso, link e "como chegar" saem da tela Salão (Thyago, 2026-10-30).
    expect(screen.queryByLabelText('Fuso horário do salão')).toBeNull()
    expect(screen.queryByLabelText('Como chegar ao salão')).toBeNull()
    expect(screen.queryByLabelText('Link do salão (slug)')).toBeNull()
    const destaques = screen.getByRole('group', { name: 'Destaques da vitrine' })
    expect(within(destaques).getByRole('button', { name: 'Estacionamento' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.change(screen.getByLabelText('WhatsApp do salão'), { target: { value: '(47) 99999-0000' } })
    fireEvent.change(screen.getByLabelText('Instagram do salão'), { target: { value: 'Studio.Novo' } })
    fireEvent.click(within(destaques).getByRole('button', { name: 'Wi-Fi' }))
    fireEvent.change(screen.getByLabelText('Endereço do salão'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(puts()[0].body).toEqual({
      secao: 'salao',
      dados: { whatsapp: '47999990000', instagram: '@studio.novo', comodidades: ['Estacionamento', 'Wi-Fi'], endereco: null },
    })
  })

  it('Salão: WhatsApp incompleto não deixa salvar', async () => {
    instalar()
    montar()
    await abrirSecao('Salão')
    fireEvent.change(await screen.findByLabelText('WhatsApp do salão'), { target: { value: '4733' } })
    expect(screen.getByText('Use DDD e número (10 ou 11 dígitos)')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('Escala: hora própria, folga e "não trabalha" por dia; tocar abre o editor do dia', async () => {
    instalar(({ method, url, body }) =>
      method === 'PUT' && url.startsWith('/api/profissionais/') ? { status: 200, body } : undefined,
    )
    montar()
    await abrirSecao('Escala da equipe')
    const tabela = await screen.findByRole('table', { name: 'Escala da equipe' })
    expect(within(tabela).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Profissional', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'])
    expect(await within(tabela).findByRole('button', { name: /Dani Rocha na quarta: trabalha 12–20/ })).toBeTruthy()
    expect(within(tabela).getByRole('button', { name: /Dani Rocha na terça: não trabalha/ })).toBeTruthy()
    expect(within(tabela).getByText('segue o salão')).toBeTruthy()

    // Bruna segue o salão: a primeira folga grava a semana inteira, só com o sábado de folga.
    fireEvent.click(await within(tabela).findByRole('button', { name: /Bruna Alves no sábado: trabalha 09–19/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Folga' }))
    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(puts()[0]).toMatchObject({ url: '/api/profissionais/p1/escala' })
    expect(puts()[0].body).toEqual({
      dias: [
        { diaSemana: 2, abreMin: 540, fechaMin: 1140 },
        { diaSemana: 3, abreMin: 540, fechaMin: 1140 },
        { diaSemana: 4, abreMin: 540, fechaMin: 1140 },
        { diaSemana: 5, abreMin: 540, fechaMin: 1140 },
        { diaSemana: 6, abreMin: null, fechaMin: null },
      ],
    })
    expect(await within(tabela).findByRole('button', { name: /Bruna Alves no sábado: folga/ })).toBeTruthy()
    expect(await screen.findByText('Escala da Bruna salva')).toBeTruthy()

    // Hora própria da Dani na quarta, dentro do horário do salão.
    fireEvent.click(within(tabela).getByRole('button', { name: /Dani Rocha na quarta/ }))
    fireEvent.change(await screen.findByLabelText('Entrada de Dani na quarta'), { target: { value: '600' } })
    fireEvent.change(screen.getByLabelText('Saída de Dani na quarta'), { target: { value: '1080' } })
    fireEvent.click(screen.getByRole('button', { name: 'Trabalha' }))
    await waitFor(() => expect(puts()).toHaveLength(2))
    expect(puts()[1]).toMatchObject({ url: '/api/profissionais/p2/escala' })
    expect((puts()[1].body as { dias: unknown[] }).dias).toContainEqual({ diaSemana: 3, abreMin: 600, fechaMin: 1080 })
    expect(await within(tabela).findByRole('button', { name: /Dani Rocha na quarta: trabalha 10–18/ })).toBeTruthy()
  })

  it('Escala: "Efeito na agenda online" ao lado diz quem a cliente não vê', async () => {
    instalar()
    montar()
    await abrirSecao('Escala da equipe')
    const efeito = await screen.findByRole('complementary', { name: 'Efeito na agenda online' })
    expect(await within(efeito).findByText('Terça com a Dani')).toBeTruthy()
    expect(within(efeito).getByText('Sem horário: ela não trabalha às terças. A cliente vê os horários da Bruna.')).toBeTruthy()
  })

  it('Folgas e férias: lista com clientes avisadas; nova férias mostra quem avisar e registra o aviso', async () => {
    const afetado = { agendamentoId: 'ag-9', clienteNome: 'Ana Lima', telefone: '47999990000', dataHora: '2027-01-12T14:00' }
    const criada = { id: 'a3', profissional: { id: 'p1', nome: 'Bruna Alves' }, tipo: 'ferias', inicio: '2027-01-10', fim: '2027-01-20', clientesAfetadas: 1, avisadas: 0 }
    instalar(({ method, url }) => {
      if (method === 'POST' && url === '/api/configuracoes/ausencias') return { status: 201, body: { ...criada, afetados: [afetado] } }
      if (method === 'POST' && url === '/api/configuracoes/ausencias/a3/avisos') return { status: 200, body: { ...criada, avisadas: 1 } }
      return undefined
    })
    montar()
    await abrirSecao('Escala da equipe')
    expect(await screen.findByText('Dani · Férias')).toBeTruthy()
    expect(screen.getByText('15 a 22 de dezembro · 9 clientes avisadas para remarcar')).toBeTruthy()
    expect(screen.getByText('sáb, 7 de novembro · nenhuma cliente marcada')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '+ Adicionar folga ou férias' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Férias' }))
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2027-01-10' } })
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2027-01-20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    const avisar = await screen.findByRole('link', { name: 'Avisar Ana Lima no WhatsApp' })
    const post = chamadas.find((c) => c.method === 'POST' && c.url === '/api/configuracoes/ausencias')
    expect(post?.body).toEqual({ profissionalId: 'p1', tipo: 'ferias', inicio: '2027-01-10', fim: '2027-01-20' })
    expect(avisar.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5547999990000\?text=/)
    fireEvent.click(avisar)
    expect(await screen.findByText('Avisada')).toBeTruthy()
    expect(chamadas.find((c) => c.url === '/api/configuracoes/ausencias/a3/avisos')?.body).toEqual({ agendamentoId: 'ag-9' })
  })

  it('Folgas e férias: Editar permite remover', async () => {
    instalar(({ method, url }) => (method === 'DELETE' && url === '/api/configuracoes/ausencias/a2' ? { status: 200, body: { ok: true } } : undefined))
    montar()
    await abrirSecao('Escala da equipe')
    fireEvent.click(await screen.findByRole('button', { name: 'Editar folga de Bruna Alves' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Remover folga' }))
    await waitFor(() => expect(chamadas.some((c) => c.method === 'DELETE' && c.url === '/api/configuracoes/ausencias/a2')).toBe(true))
    expect(await screen.findByText('Folga da Bruna removida')).toBeTruthy()
  })

  it('seções sem backend aparecem como "Em breve", sem campo para editar', async () => {
    instalar()
    montar()
    await abrirSecao('Integrações')
    expect(await screen.findByText('Envio de 1 clique')).toBeTruthy()
    expect(screen.getByText('Ativo')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Conectar WhatsApp' }) as HTMLButtonElement).disabled).toBe(true)

    await abrirSecao('Dinheiro')
    expect(await screen.findByText('Regra padrão de repasse')).toBeTruthy()
    expect(screen.getAllByText('Em breve').length).toBeGreaterThan(0)
  })

  it('erro ao carregar uma seção mostra "tentar de novo", nunca um formulário vazio', async () => {
    instalar(({ url }) => (url === '/api/configuracoes?secao=salao' ? { status: 500 } : undefined))
    montar()
    await abrirSecao('Salão')
    expect(await screen.findByText('Não foi possível carregar')).toBeTruthy()
    expect(screen.queryByLabelText('Nome do salão')).toBeNull()
  })
})

describe('Configurações no celular', () => {
  it('mostra o resumo e o aviso de ajustes no computador, sem nenhum campo de edição', async () => {
    definirTela(false)
    instalar()
    montar()
    expect(await screen.findByText('Ajustes completos no computador')).toBeTruthy()
    expect(await screen.findByText('Dados do salão')).toBeTruthy()
    expect(screen.getByText('Studio Exemplo · /studio-exemplo')).toBeTruthy()
    expect(screen.getByText('Ter a Sáb · 09:00 às 19:00')).toBeTruthy()
    expect(screen.getByText('Até 60 dias à frente')).toBeTruthy()
    expect(screen.getByText('2 profissionais')).toBeTruthy()
    expect(screen.getByText('R$ 100,00')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ver como cliente/ }).getAttribute('href')).toBe('/studio-exemplo/agendar')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
    expect(chamadas.some((c) => c.method !== 'GET')).toBe(false)
  })
})
