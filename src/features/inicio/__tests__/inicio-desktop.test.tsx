// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FakeEventSource, evento } from '@/features/shared/live/__tests__/fake-event-source'
import { InicioDesktop } from '../screens/inicio-desktop'
import { InicioPage } from '../screens/inicio-page'
import { cliente, corpoMe, definirTela, hojeBase, instalarRede, meDe, renderizar } from '../../../../tests/helpers/ui/apoio'

const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace }), usePathname: () => '/' }))

beforeEach(() => {
  definirTela(true)
  sessionStorage.clear()
  replace.mockReset()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const HOJE = 'GET /api/agenda/hoje'

describe('Início do computador: rotina do dia', () => {
  it('mostra abrir, durante e fechar o dia, na espera com minutos, próximas chegadas, oportunidades e amanhã', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)

    expect(await screen.findByRole('heading', { name: 'Bom dia, Rose' })).toBeTruthy()
    expect(screen.getByText('Quarta, 28 de outubro')).toBeTruthy()

    // Três momentos da rotina; "Durante o dia" é o atual às 10:20.
    expect(screen.getByRole('heading', { name: 'Abrir o dia' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Fechar o dia' })).toBeTruthy()
    const durante = screen.getByRole('heading', { name: 'Durante o dia' }).closest('section')!
    expect(durante.getAttribute('data-atual')).toBe('true')
    expect(within(durante).getByText('agora')).toBeTruthy()
    expect(within(durante).getByText('1 cliente na espera')).toBeTruthy()
    expect(within(durante).getByText('2 horários livres hoje')).toBeTruthy()

    // Na espera, com os minutos e a situação da profissional.
    const espera = screen.getByRole('heading', { name: 'Na espera' }).closest('section')!
    expect(within(espera).getByText('Carla Mendes')).toBeTruthy()
    expect(within(espera).getByText(/chegou há 6 min · 10:30 com Bruna · ela está livre/)).toBeTruthy()
    expect(within(espera).getByRole('button', { name: 'Começar atendimento de Carla Mendes' })).toBeTruthy()

    // Próximas chegadas: "Chegou" só em quem ainda não chegou; falta recente aparece como etiqueta.
    const proximas = screen.getByRole('heading', { name: /Próximas chegadas/ }).closest('section')!
    expect(within(proximas).getByRole('button', { name: 'Kátia Moura chegou' })).toBeTruthy()
    expect(within(proximas).queryByRole('button', { name: 'Carla Mendes chegou' })).toBeNull()
    expect(within(proximas).getByText('2 faltas')).toBeTruthy()
    expect(within(proximas).getByRole('link', { name: 'Ver agenda' }).getAttribute('href')).toBe('/agenda')

    // Oportunidades e amanhã.
    const oportunidades = screen.getByRole('heading', { name: 'Oportunidades' }).closest('section')!
    expect(within(oportunidades).getByText('Dani · 10:30–11:00')).toBeTruthy()
    expect(within(oportunidades).getByText('3h livres')).toBeTruthy()
    const amanha = document.querySelector('[data-slot="inicio-amanha"]')!
    expect(amanha.textContent).toContain('Amanhã · quinta, 29')
    expect(amanha.textContent).toContain('34 atendimentos · 78% ocupado')
    expect(amanha.textContent).toContain('6 clientes ainda sem confirmar · 2 primeira visita')
  })

  it('gestora vê recebido e previsto do servidor; ocupação e livres no segundo indicador', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)
    await screen.findByRole('heading', { name: 'Bom dia, Rose' })
    const dinheiro = screen.getByRole('link', { name: /Recebido hoje/ })
    expect(dinheiro.getAttribute('href')).toBe('/financeiro')
    expect(dinheiro.textContent).toMatch(/Recebido hoje · de R\$\s1\.070 previstos/)
    expect(within(dinheiro).getByText('R$ 124,57')).toBeTruthy()
    const ocupacao = screen.getByRole('link', { name: /Agenda ocupada hoje/ })
    expect(ocupacao.textContent).toContain('36%')
    expect(ocupacao.textContent).toContain('3h30 livres daqui pra frente')
  })

  it('recepcionista não recebe dinheiro: vê quem já chegou e nenhum valor', async () => {
    const semDinheiro = hojeBase()
    delete semDinheiro.dinheiro
    instalarRede({ [HOJE]: { status: 200, body: semDinheiro } })
    renderizar(<InicioDesktop me={meDe('recepcionista', 'Ana Paula')} />)
    await screen.findByRole('heading', { name: 'Bom dia, Ana' })
    expect(screen.getByText('Clientes que já chegaram hoje')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/R\$|reais|previstos|recebido/i)
  })

  it('mostra primeira visita, cuidado com o texto, confirmação e equipe hoje vindos do servidor', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)
    await screen.findByRole('heading', { name: 'Bom dia, Rose' })

    expect(screen.getByText('2 primeira visita (Íris) · 1 com cuidado (Carla: couro cabeludo sensível)')).toBeTruthy()
    const proximas = screen.getByRole('heading', { name: /Próximas chegadas/ }).closest('section')!
    expect(within(proximas).getByText('Primeira vez')).toBeTruthy()
    expect(within(proximas).getByText('Cuidado')).toBeTruthy()
    expect(within(proximas).getByText('Confirmou')).toBeTruthy()
    expect(within(proximas).getAllByText('Não confirmou')).toHaveLength(2)

    const equipe = screen.getByRole('heading', { name: 'Equipe hoje' }).closest('section')!
    expect(within(equipe).getByText('Atendendo Gabi · até 11:00')).toBeTruthy()
    expect(within(equipe).getByText('Livre · Carla às 10:30')).toBeTruthy()
    expect(within(equipe).getByText('Folga hoje')).toBeTruthy()
  })

  it('"N clientes de hoje sem confirmar": WhatsApp de 1 clique e "Confirmou" pelo comando', async () => {
    let confirmou = false
    const depois = hojeBase()
    depois.proximas[2].confirmacao = 'confirmada'
    depois.resumoHoje.semConfirmar = 2
    const chamadas = instalarRede({
      [HOJE]: () => ({ status: 200, body: confirmou ? depois : hojeBase() }),
      'POST /api/agendamentos/ag-3/confirmar': () => {
        confirmou = true
        return { status: 200, body: { ok: true, confirmadoEm: '2026-10-28T13:22:00.000Z' } }
      },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    const abrir = (await screen.findByRole('heading', { name: 'Abrir o dia' })).closest('section')!
    expect(within(abrir).getByText('3 clientes de hoje sem confirmar')).toBeTruthy()
    expect(within(abrir).getByText('Débora 13:30 · Íris 14:00')).toBeTruthy()
    const whats = within(abrir).getByRole('link', { name: 'Pedir confirmação a Débora Souza no WhatsApp' })
    expect(whats.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5547999990000\?text=/)

    fireEvent.click(within(abrir).getByRole('button', { name: 'Débora Souza confirmou' }))
    await waitFor(() => expect(within(abrir).getByText('2 clientes de hoje sem confirmar')).toBeTruthy())
    const envio = chamadas.find((c) => c.metodo === 'POST')!
    expect(envio.url).toBe('/api/agendamentos/ag-3/confirmar')
    expect(envio.cabecalhos.get('Idempotency-Key')).toBeTruthy()
  })

  it('confirmação em outro aparelho aparece sem recarregar (evento agendamento.confirmado)', async () => {
    const depois = hojeBase()
    depois.proximas.forEach((p) => (p.confirmacao = 'confirmada'))
    depois.resumoHoje.semConfirmar = 0
    FakeEventSource.reset()
    let confirmou = false
    instalarRede({ [HOJE]: () => ({ status: 200, body: confirmou ? depois : hojeBase() }) })
    renderizar(<InicioDesktop me={meDe()} />, { aoVivo: FakeEventSource.factory })
    await screen.findByText('3 clientes de hoje sem confirmar')
    confirmou = true
    act(() => {
      FakeEventSource.last.open()
      FakeEventSource.last.message(evento('agendamento.confirmado'))
    })
    expect(await screen.findByText('Todas as clientes de hoje confirmaram')).toBeTruthy()
  })

  it('"Chegou" envia o comando com chave de idempotência e a cliente passa para Na espera sem recarregar', async () => {
    const depois = hojeBase()
    depois.naEspera = [
      ...depois.naEspera,
      { agendamentoId: 'ag-2', cliente: cliente('c-katia', 'Kátia Moura'), profissional: { id: 'p-dani', nome: 'Dani Alves' }, servico: { id: 's-prog', nome: 'Progressiva' }, horario: '2026-10-28T11:00', chegadaEm: '2026-10-28T13:21:00.000Z', esperaMin: 0 },
    ]
    let chegou = false
    const chamadas = instalarRede({
      [HOJE]: () => ({ status: 200, body: chegou ? depois : hojeBase() }),
      'POST /api/agenda/ag-2/chegada': () => {
        chegou = true
        return { status: 200, body: { id: 'ag-2', status: 'agendado', chegadaEm: '2026-10-28T13:21:00.000Z', iniciadoEm: null } }
      },
    })
    renderizar(<InicioDesktop me={meDe()} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Kátia Moura chegou' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Começar atendimento de Kátia Moura' })).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Kátia Moura chegou' })).toBeNull()
    const envio = chamadas.find((c) => c.metodo === 'POST')!
    expect(envio.cabecalhos.get('Idempotency-Key')).toMatch(/^[A-Za-z0-9:_-]{1,200}$/)
    expect(chamadas.filter((c) => c.url === '/api/agenda/hoje').length).toBeGreaterThanOrEqual(2)
  })

  it('"Começar" inicia o atendimento pelo comando', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'POST /api/agenda/ag-1/iniciar': { status: 200, body: { id: 'ag-1', status: 'em_atendimento', chegadaEm: '2026-10-28T13:14:00.000Z', iniciadoEm: '2026-10-28T13:21:00.000Z' } },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar atendimento de Carla Mendes' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'POST' && c.url === '/api/agenda/ag-1/iniciar')).toBe(true))
  })

  it('chegada em outro aparelho aparece sem recarregar (evento ao vivo invalida o Início)', async () => {
    FakeEventSource.reset()
    const depois = hojeBase()
    depois.naEspera = [...depois.naEspera, { agendamentoId: 'ag-3', cliente: cliente('c-debora', 'Débora Souza', { faltasRecentes: 2 }), profissional: { id: 'p-bruna', nome: 'Bruna Lima' }, servico: { id: 's-esc', nome: 'Escova' }, horario: '2026-10-28T13:30', chegadaEm: '2026-10-28T13:22:00.000Z', esperaMin: 1 }]
    let versao = 0
    instalarRede({ [HOJE]: () => ({ status: 200, body: versao ? depois : hojeBase() }) })
    renderizar(<InicioDesktop me={meDe()} />, { aoVivo: FakeEventSource.factory })

    await screen.findByRole('heading', { name: 'Na espera' })
    expect(screen.queryByRole('button', { name: 'Começar atendimento de Débora Souza' })).toBeNull()

    versao = 1
    act(() => {
      FakeEventSource.last.open()
      FakeEventSource.last.message(evento('atendimento.chegada'))
    })
    expect(await screen.findByRole('button', { name: 'Começar atendimento de Débora Souza' })).toBeTruthy()
  })

  it('erro de leitura não esconde o cabeçalho nem a busca e oferece tentar de novo', async () => {
    let falha = true
    instalarRede({ [HOJE]: () => (falha ? { status: 500 } : { status: 200, body: hojeBase() }) })
    renderizar(<InicioDesktop me={meDe()} />)

    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toContain('Não foi possível carregar o dia')
    expect(screen.getByRole('heading', { name: 'Olá, Rose' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Buscar cliente ou atendimento/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Marcar horário' }).getAttribute('href')).toBe('/agenda')
    // Erro nunca vira "agenda vazia".
    expect(screen.queryByText('Ninguém esperando')).toBeNull()

    falha = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', { name: 'Abrir o dia' })).toBeTruthy()
  })
})

describe('Detalhe do atendimento (painel lateral)', () => {
  it('abre com Chegou e faltas recentes; Esc fecha', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)

    fireEvent.click(await screen.findByText('Débora Souza'))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('13:30–14:15 · com Bruna Lima')).toBeTruthy()
    expect(within(painel).getByRole('button', { name: 'Chegou' })).toBeTruthy()
    expect(within(painel).getByRole('button', { name: 'Não veio' })).toBeTruthy()
    expect(within(painel).getByText('2 faltas recentes')).toBeTruthy()
    expect(within(painel).getByText('Vale confirmar a presença na véspera.')).toBeTruthy()

    fireEvent.keyDown(painel, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('THY-60: WhatsApp do detalhe leva o 55 uma vez só', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByText('Débora Souza'))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toBe('https://wa.me/5547999990000')
  })

  it('quem está na espera mostra "Chegou há N min" e Começar', async () => {
    instalarRede({ [HOJE]: { status: 200, body: hojeBase() } })
    renderizar(<InicioDesktop me={meDe()} />)
    const espera = (await screen.findByRole('heading', { name: 'Na espera' })).closest('section')!
    fireEvent.click(within(espera).getByText('Carla Mendes'))
    const painel = await screen.findByRole('dialog')
    expect(within(painel).getByText('Chegou há 6 min')).toBeTruthy()
    expect(within(painel).getByText('esperando Bruna')).toBeTruthy()
    expect(within(painel).getByRole('button', { name: 'Começar' })).toBeTruthy()
    expect(within(painel).queryByRole('button', { name: 'Chegou' })).toBeNull()
  })

  it('"Não veio" grava pelo comando PUT /api/agenda/no-show', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'PUT /api/agenda/no-show': { status: 200, body: { ok: true, status: 'nao_compareceu' } },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByText('Débora Souza'))
    const painel = await screen.findByRole('dialog')
    fireEvent.click(within(painel).getByRole('button', { name: 'Não veio' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'PUT' && c.url === '/api/agenda/no-show')).toBe(true))
    const envio = chamadas.find((c) => c.metodo === 'PUT')!
    expect(JSON.parse(envio.corpo ?? '{}')).toEqual({ agendamentoId: 'ag-3' })
  })

  it('INT-01 e INT-02: falha 503 na comanda não inventa observação nem R$ 170,00 e recupera o valor real ao tentar de novo', async () => {
    let falharComanda = true
    instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'GET /api/atendimentos/ag-3/fechamento': () =>
        falharComanda
          ? { status: 503, body: { erro: 'Falha temporária' } }
          : { status: 200, body: { id: 'ag-3', client: 'Débora Souza', service: 'Escova', serviceId: 's-esc', price: 200, additions: [], status: 'agendado' } },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByText('Débora Souza'))
    const painel = await screen.findByRole('dialog')
    const alerta = await within(painel).findByRole('alert')
    expect(alerta.textContent).toContain('Não foi possível carregar o valor da comanda')
    expect(painel.textContent).not.toContain('Quer o tom um pouco mais claro que da última vez.')
    expect(painel.textContent).not.toContain('170,00')

    falharComanda = false
    fireEvent.click(within(alerta).getByRole('button', { name: 'Tentar de novo' }))
    expect(await within(painel).findAllByText('R$ 200,00')).toHaveLength(2)
  })

  it('INT-03: "Cancelar" abre confirmação operacional; Voltar não escreve e Confirmar cancelamento envia PUT /api/agenda/cancelar', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'PUT /api/agenda/cancelar': { status: 200, body: { ok: true, status: 'cancelado' } },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByText('Débora Souza'))
    const painel = await screen.findByRole('dialog')

    fireEvent.click(within(painel).getByRole('button', { name: 'Cancelar' }))
    expect(within(painel).getByText('Cancelar o atendimento de Débora?')).toBeTruthy()
    expect(chamadas.some((c) => c.metodo === 'PUT' && c.url === '/api/agenda/cancelar')).toBe(false)

    fireEvent.click(within(painel).getByRole('button', { name: 'Voltar' }))
    expect(within(painel).queryByText('Cancelar o atendimento de Débora?')).toBeNull()
    expect(chamadas.some((c) => c.metodo === 'PUT' && c.url === '/api/agenda/cancelar')).toBe(false)

    fireEvent.click(within(painel).getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(within(painel).getByRole('button', { name: 'Confirmar cancelamento' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'PUT' && c.url === '/api/agenda/cancelar')).toBe(true))
    const envio = chamadas.find((c) => c.metodo === 'PUT' && c.url === '/api/agenda/cancelar')!
    expect(JSON.parse(envio.corpo ?? '{}')).toEqual({ agendamentoId: 'ag-3' })
    expect(envio.cabecalhos.get('Idempotency-Key')).toBeTruthy()
  })

  it('"Chegou" recusado (409) explica e não some com a cliente', async () => {
    instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'POST /api/agenda/ag-2/chegada': { status: 409 },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Kátia Moura chegou' }))
    expect((await screen.findByText(/O atendimento mudou/)).getAttribute('role')).toBe('alert')
    expect(screen.getByRole('button', { name: 'Kátia Moura chegou' })).toBeTruthy()
  })
})

describe('Fechar comanda no computador (desk-05)', () => {
  const comanda = { id: 'ag-1', client: 'Carla Mendes', service: 'Coloração', serviceId: 's-col', price: 60, additions: [], status: 'agendado' }

  it('gestora abre a comanda pelo detalhe e vê a divisão completa com a executora em destaque', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: hojeBase() },
      'GET /api/atendimentos/ag-1/fechamento': { status: 200, body: comanda },
      'GET /api/servicos/s-col/reguas': { status: 200, body: [{ id: 'r', nome: 'Padrão' }] },
      'GET /api/profissionais': { status: 200, body: [{ id: 'p-bruna', nome: 'Bruna Lima' }] },
      'POST /api/atendimentos/previa': {
        status: 200,
        body: { agendamentoId: 'ag-1', unit: 'BRL', valorServicos: 60, valorGorjeta: 0, valorTotal: 60, descontoAplicado: 0, distribuicao: { salao: 18, profissionais: [{ profissionalId: 'p-bruna', valor: 42 }] }, previewVersion: 'v' },
      },
    })
    renderizar(<InicioDesktop me={meDe()} />)
    fireEvent.click(within((await screen.findByRole('heading', { name: 'Na espera' })).closest('section')!).getByText('Carla Mendes'))
    const detalhe = await screen.findByRole('dialog')
    fireEvent.click(within(detalhe).getByRole('button', { name: 'Fechar comanda' }))

    const painel = await screen.findByRole('dialog', { name: 'Fechar comanda' })
    expect(within(painel).getByText('Carla Mendes · Bruna Lima')).toBeTruthy()
    const resumo = await within(painel).findByLabelText('Resumo da prévia')
    expect(resumo.textContent).toContain('Salão')
    expect(resumo.textContent).toContain('R$ 18,00')
    expect(within(resumo).getByText('Bruna Lima').closest('div')!.className).toContain('text-purple-ink')
    expect(chamadas.some((c) => c.url === '/api/atendimentos/fechar')).toBe(false)
  })

  it('recepcionista fecha sem ver divisão nem ler réguas e equipe', async () => {
    const chamadas = instalarRede({
      [HOJE]: { status: 200, body: { ...hojeBase(), dinheiro: undefined } },
      'GET /api/atendimentos/ag-1/fechamento': { status: 200, body: comanda },
      'POST /api/atendimentos/previa': { status: 200, body: { agendamentoId: 'ag-1', unit: 'BRL', valorGorjeta: 0, valorTotal: 60, descontoAplicado: 0, previewVersion: 'v' } },
    })
    renderizar(<InicioDesktop me={meDe('recepcionista', 'Rose Almeida')} />)
    fireEvent.click(within((await screen.findByRole('heading', { name: 'Na espera' })).closest('section')!).getByText('Carla Mendes'))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Fechar comanda' }))
    const painel = await screen.findByRole('dialog', { name: 'Fechar comanda' })
    fireEvent.click(within(painel).getByRole('radio', { name: /Pix/ }))
    await waitFor(() => expect(within(painel).getByRole('button', { name: 'Confirmar R$ 60,00' })).toBeTruthy())
    expect(within(painel).queryByText('Divisão')).toBeNull()
    expect(chamadas.some((c) => c.url.includes('/reguas') || c.url === '/api/profissionais')).toBe(false)
  })
})

describe('InicioPage', () => {
  it('abre o Início da recepcionista a partir da sessão, sem consultar o assistente inicial', async () => {
    const chamadas = instalarRede({
      'GET /api/auth/me': { status: 200, body: corpoMe('recepcionista') },
      [HOJE]: { status: 200, body: hojeBase() },
    })
    renderizar(<InicioPage />)
    expect(await screen.findByRole('heading', { name: 'Bom dia, Rose' })).toBeTruthy()
    expect(chamadas.some((c) => c.url === '/api/onboarding/status')).toBe(false)
  })

  it('gestora com salão completo não vê o assistente inicial', async () => {
    instalarRede({
      'GET /api/auth/me': { status: 200, body: corpoMe('gestor') },
      [HOJE]: { status: 200, body: hojeBase() },
      'GET /api/onboarding/status': { status: 200, body: { completo: true } },
    })
    renderizar(<InicioPage />)
    await screen.findByRole('heading', { name: 'Bom dia, Rose' })
    expect(screen.queryByText('Servico')).toBeNull()
    expect(replace).not.toHaveBeenCalled()
  })

  it('gestora com onboarding incompleto vai para /onboarding, exceto quando pulou na sessão atual', async () => {
    const chamadas = instalarRede({
      'GET /api/auth/me': { status: 200, body: corpoMe('gestor') },
      [HOJE]: { status: 200, body: hojeBase() },
      'GET /api/onboarding/status': { status: 200, body: { completo: false } },
    })
    const primeira = renderizar(<InicioPage />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/onboarding'))
    primeira.unmount()

    replace.mockReset()
    sessionStorage.setItem('fechou:onboarding-pulado:salao-1', '1')
    const antes = chamadas.filter((c) => c.url === '/api/onboarding/status').length
    renderizar(<InicioPage />)
    await screen.findByRole('heading', { name: 'Bom dia, Rose' })
    expect(replace).not.toHaveBeenCalled()
    expect(chamadas.filter((c) => c.url === '/api/onboarding/status').length).toBe(antes)
  })
})
