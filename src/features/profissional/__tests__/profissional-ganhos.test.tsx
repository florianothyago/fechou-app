// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { corpoMe, definirTela, hojeBase, instalarRede, renderizar } from '../../../../tests/helpers/ui/apoio'
import { getSessionCommandStore } from '@/features/shared/commands/session-command-storage'
import { GanhosProfissionalPage } from '../screens/ganhos-profissional'
import { HistoricoProfissionalPage } from '../screens/historico-profissional'
import { PerfilProfissionalPage, horaCurta, linkPessoal, resumoDaEscala, resumoDosServicos } from '../screens/perfil-profissional'
import { quandoDoRepasse, tituloDoDia, tituloDoPeriodo } from '../model/ganhos-model'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/profissional/ganhos' }))

const eu = { ...corpoMe('profissional'), nome: 'Bruna Lima', profissionalId: 'p-bruna' }
const HOJE = hojeBase().data

const serie = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01'].map((data, i) => ({ data, total: [180, 245, 40, 0, 0, 0, 0][i] }))
const ganhos = (extra: Record<string, unknown> = {}) => ({
  periodo: { de: '2026-10-26', ate: '2026-11-01' },
  total: 465,
  comissoes: 455,
  gorjetas: 10,
  atendimentos: 3,
  serie,
  recibos: [
    { agendamentoId: 'ag-ana', data: `${HOJE}T09:40`, cliente: { id: 'c1', nome: 'Ana Ribeiro' }, servico: { id: 's1', nome: 'Corte' }, minhaParte: 40, gorjeta: 0 },
    { agendamentoId: 'ag-marina', data: '2026-10-27T16:50', cliente: { id: 'c2', nome: 'Marina Alves' }, servico: { id: 's2', nome: 'Coloração' }, minhaParte: 95, gorjeta: 10 },
    { agendamentoId: 'ag-est', data: '2026-10-26T11:00', cliente: { id: 'c3', nome: 'Rita Farias' }, servico: { id: 's1', nome: 'Corte' }, minhaParte: -30, gorjeta: 0 },
  ],
  saldoAPagar: 463.25,
  proximoRepasse: { quando: `${HOJE}T17:00`, regra: 'quinzenal' },
  ...extra,
})

beforeEach(() => {
  definirTela(false)
  sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const base = { 'GET /api/auth/me': { status: 200, body: eu }, 'GET /api/agenda/hoje': { status: 200, body: hojeBase() } }

describe('Ganhos da profissional (pro-09)', () => {
  it('mostra o saldo do próximo repasse, quando sai, a semana por dia e o extrato, sem divisão nem parte do salão', async () => {
    const chamadas = instalarRede({ ...base, [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status: 200, body: ganhos() } })
    renderizar(<GanhosProfissionalPage />)
    const destaque = await screen.findByRole('region', { name: 'A receber no próximo repasse' })
    expect(within(destaque).getByText('R$ 463,25')).toBeTruthy()
    expect(within(destaque).getByText('Hoje às 17:00')).toBeTruthy()
    expect(within(destaque).getByText('Pix')).toBeTruthy()
    expect(screen.getByText('Semana de 26 out a 1 nov')).toBeTruthy()
    expect(screen.getByText('R$ 465,00')).toBeTruthy()
    expect(screen.getByText(/Comissões R\$ 455,00 · Gorjetas R\$ 10,00 \(100% sua\)/)).toBeTruthy()
    const barras = screen.getByRole('list', { name: 'Ganho por dia' })
    expect(within(barras).getAllByRole('listitem')).toHaveLength(7)
    expect(within(barras).getByLabelText('Ter: R$ 245,00')).toBeTruthy()
    expect(within(barras).getByLabelText('Qui: ainda não chegou')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Extrato' })).toBeTruthy()
    expect(screen.getByText('+ R$ 40,00')).toBeTruthy()
    expect(screen.getByText('Estorno')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/sal[aã]o fica|parte do sal[aã]o|divis[aã]o/i)
    expect(chamadas.some((c) => c.url.includes('/api/financeiro'))).toBe(false)
  })

  it('Mês mostra barras por semana (S1–S5) com a soma do servidor; a semana de hoje em destaque', async () => {
    const serieSemanal = [
      { semana: 1, inicio: '2026-10-01', fim: '2026-10-07', valor: 820 },
      { semana: 2, inicio: '2026-10-08', fim: '2026-10-14', valor: 960 },
      { semana: 3, inicio: '2026-10-15', fim: '2026-10-21', valor: 740 },
      { semana: 4, inicio: '2026-10-22', fim: '2026-10-28', valor: 465 },
      { semana: 5, inicio: '2026-10-29', fim: '2026-10-31', valor: 0 },
    ]
    instalarRede({
      ...base,
      [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status: 200, body: ganhos() },
      [`GET /api/profissional/ganhos?periodo=mes&ref=${HOJE}`]: {
        status: 200,
        body: ganhos({ periodo: { de: '2026-10-01', ate: '2026-10-31' }, total: 2985, serieSemanal }),
      },
    })
    renderizar(<GanhosProfissionalPage />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Mês' }))
    const barras = await screen.findByRole('list', { name: 'Ganho por semana' })
    expect(screen.getByText('Ganho por semana')).toBeTruthy()
    expect(screen.getByText('R$ 2.985,00')).toBeTruthy()
    expect(within(barras).getAllByRole('listitem')).toHaveLength(5)
    expect(within(barras).getByLabelText('Semana 2, 8 out a 14 out: R$ 960,00')).toBeTruthy()
    expect(within(barras).getByText('S1')).toBeTruthy()
    const daSemanaDeHoje = within(barras).getAllByRole('listitem').filter((li) => li.dataset.hoje)
    expect(daSemanaDeHoje).toHaveLength(1)
    expect(daSemanaDeHoje[0].textContent).toContain('S4')
  })

  it('Mês pede o período do mês; sem data de repasse mostra só Pix', async () => {
    const chamadas = instalarRede({
      ...base,
      [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status: 200, body: ganhos({ proximoRepasse: null }) },
      [`GET /api/profissional/ganhos?periodo=mes&ref=${HOJE}`]: {
        status: 200,
        body: ganhos({ periodo: { de: '2026-10-01', ate: '2026-10-31' }, serie: [{ data: '2026-10-01', total: 0 }], recibos: [], proximoRepasse: null }),
      },
    })
    renderizar(<GanhosProfissionalPage />)
    const destaque = await screen.findByRole('region', { name: 'A receber no próximo repasse' })
    expect(within(destaque).queryByText(/às/)).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Mês' }))
    await waitFor(() => expect(chamadas.some((c) => c.url === `/api/profissional/ganhos?periodo=mes&ref=${HOJE}`)).toBe(true))
    expect(await screen.findByText('Outubro de 2026')).toBeTruthy()
    expect(screen.getByText('Nenhum atendimento fechado neste período.')).toBeTruthy()
  })

  it.each([500, 503])('resposta HTTP %s injetada mostra erro de ganhos, nunca R$ 0,00', async (status) => {
    instalarRede({ ...base, [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status, body: { erro: 'x' } } })
    renderizar(<GanhosProfissionalPage />)
    const alerta = await screen.findByRole('alert')
    expect(alerta.textContent).toContain('Não foi possível carregar seus ganhos')
    expect(document.body.textContent).not.toContain('R$ 0,00')
  })

  it('THY-60: fechamento pendente que não carrega mostra o erro e deixa tentar de novo', async () => {
    const scope = { salonId: eu.salonId, userId: eu.id }
    getSessionCommandStore().clearScope(scope)
    getSessionCommandStore().prepare(scope, 'closing:ag-falho', { agendamentoId: 'ag-falho', formaPagamento: 'pix' }, ['agendamentoId', 'formaPagamento'])
    let falhar = true
    instalarRede({
      ...base,
      [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status: 200, body: ganhos({ recibos: [] }) },
      'GET /api/atendimentos/ag-falho/fechamento': () =>
        falhar
          ? { status: 503, body: { erro: 'x' } }
          : { status: 200, body: { id: 'ag-falho', client: 'Cliente Voltou', service: 'Corte', serviceId: 's1', price: 90, additions: [], status: 'em_atendimento' } },
    })
    renderizar(<GanhosProfissionalPage />)
    expect(await screen.findByText('Não foi possível carregar os dados deste atendimento.')).toBeTruthy()
    expect(screen.getByText('1 fechamento sem confirmação')).toBeTruthy()
    falhar = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(/Cliente Voltou · Corte/)).toBeTruthy()
    expect(screen.queryByText('Não foi possível carregar os dados deste atendimento.')).toBeNull()
    getSessionCommandStore().clearScope(scope)
  })

  it('tocar numa linha do extrato abre o recibo com a parte dela e a gorjeta', async () => {
    instalarRede({ ...base, [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status: 200, body: ganhos() } })
    renderizar(<GanhosProfissionalPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Marina Alves/ }))
    const folha = await screen.findByRole('dialog')
    expect(within(folha).getByText('sua parte neste atendimento')).toBeTruthy()
    expect(within(folha).getByText('inclui R$ 10,00 de gorjeta')).toBeTruthy()
    expect(within(folha).getByText('Hoje às 17:00 · Pix')).toBeTruthy()
  })

  it('INT-06: não exibe banner fictício sem intenção real e Verificar consulta POST /api/atendimentos/fechar antes de confirmar', async () => {
    const scope = { salonId: eu.salonId, userId: eu.id }
    getSessionCommandStore().clearScope(scope)

    // Sem intenção real no escopo: nenhum banner de fechamento pendente aparece.
    const semMarina = ganhos({ recibos: [] })
    instalarRede({ ...base, [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status: 200, body: semMarina } })
    const primeira = renderizar(<GanhosProfissionalPage />)
    await screen.findByRole('region', { name: 'A receber no próximo repasse' })
    expect(screen.queryByText(/fechamento sem confirmação/)).toBeNull()
    expect(screen.queryByText(/Marina Alves/)).toBeNull()
    primeira.unmount()

    // Com intenção real do escopo autenticado: Verificar envia POST /api/atendimentos/fechar com a mesma chave.
    const intent = getSessionCommandStore().prepare(
      scope,
      'closing:ag-pendente-1',
      { agendamentoId: 'ag-pendente-1', formaPagamento: 'pix' },
      ['agendamentoId', 'formaPagamento'],
    )
    let falharFechamento = true
    const chamadas = instalarRede({
      ...base,
      [`GET /api/profissional/ganhos?periodo=semana&ref=${HOJE}`]: { status: 200, body: semMarina },
      'GET /api/atendimentos/ag-pendente-1/fechamento': {
        status: 200,
        body: { id: 'ag-pendente-1', client: 'Cliente Real', service: 'Corte', serviceId: 's1', price: 120, additions: [], status: 'em_atendimento' },
      },
      'POST /api/atendimentos/fechar': () =>
        falharFechamento
          ? { status: 503, body: { erro: 'Indisponível' } }
          : {
              status: 200,
              body: {
                agendamentoId: 'ag-pendente-1',
                status: 'finalizado',
                valorTotal: 120,
                descontoAplicado: 0,
                valorGorjeta: 0,
                minhaParte: 60,
              },
            },
    })
    renderizar(<GanhosProfissionalPage />)
    expect(await screen.findByText('1 fechamento sem confirmação')).toBeTruthy()
    expect(await screen.findByText(/Cliente Real · Corte · R\$\s?120,00/)).toBeTruthy()

    // Se o servidor falhar (503), mostra alerta e não confirma.
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }))
    expect(await screen.findByText(/Não foi possível confirmar no servidor agora/)).toBeTruthy()
    expect(screen.getByText('1 fechamento sem confirmação')).toBeTruthy()

    // Na nova tentativa com 200 e recibo válido, confirma com a mesma chave de idempotência e remove o banner.
    falharFechamento = false
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }))
    await waitFor(() => expect(screen.queryByText('1 fechamento sem confirmação')).toBeNull())
    const envios = chamadas.filter((c) => c.metodo === 'POST' && c.url === '/api/atendimentos/fechar')
    expect(envios).toHaveLength(2)
    expect(envios[0].cabecalhos.get('Idempotency-Key')).toBe(intent.key)
    expect(envios[1].cabecalhos.get('Idempotency-Key')).toBe(intent.key)
  })
})

const intervalo = { agendamentos: [
  { id: 'ag-ana', horario: '09:00', data: '28/10/2026', cliente: 'Ana Ribeiro', servico: 'Corte', servicoId: 's1', status: 'finalizado', adicionais: [] },
  { id: 'ag-carla', horario: '10:30', data: '28/10/2026', cliente: 'Carla Mendes', servico: 'Coloração', servicoId: 's2', status: 'confirmado', adicionais: [{ id: 'a1', nome: 'Hidratação' }] },
  { id: 'ag-bloq', horario: '12:00', data: '28/10/2026', cliente: '', servico: 'Bloqueio', servicoId: 's0', status: 'bloqueado', adicionais: [] },
  { id: 'ag-nina', horario: '09:30', data: '27/10/2026', cliente: 'Nina Duarte', servico: 'Corte', servicoId: 's1', status: 'nao_compareceu', adicionais: [] },
  { id: 'ag-vera', horario: '09:00', data: '26/10/2026', cliente: 'Vera Lins', servico: 'Corte', servicoId: 's1', status: 'cancelado', adicionais: [] },
] }

describe('Histórico da profissional (pro-10)', () => {
  const rotaIntervalo = `GET /api/profissional/agenda?inicio=2026-09-29&fim=${HOJE}`

  it('lista os últimos 30 dias por dia, filtra Fechados/Faltas e busca por cliente ou serviço', async () => {
    instalarRede({ ...base, [rotaIntervalo]: { status: 200, body: intervalo } })
    renderizar(<HistoricoProfissionalPage />)
    const hoje = await screen.findByRole('region', { name: 'Hoje' })
    expect(within(hoje).getByText('Fechado')).toBeTruthy()
    expect(within(hoje).getByText('Confirmado')).toBeTruthy()
    expect(within(hoje).getByText('10:30 · Coloração + Hidratação')).toBeTruthy()
    expect(within(hoje).queryByText('Bloqueio')).toBeNull()
    expect(screen.getByRole('region', { name: 'Ontem' })).toBeTruthy()

    fireEvent.click(screen.getByRole('radio', { name: 'Faltas' }))
    expect(screen.queryByText('Ana Ribeiro')).toBeNull()
    expect(screen.getByText('Não veio')).toBeTruthy()
    expect(screen.getByText('Cancelado')).toBeTruthy()

    fireEvent.click(screen.getByRole('radio', { name: 'Todos' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar cliente ou serviço' }), { target: { value: 'hidrata' } })
    expect(screen.getByText('Carla Mendes')).toBeTruthy()
    expect(screen.queryByText('Ana Ribeiro')).toBeNull()
  })

  it('só atendimento fechado abre recibo, buscado nos ganhos do dia', async () => {
    instalarRede({
      ...base,
      [rotaIntervalo]: { status: 200, body: intervalo },
      [`GET /api/profissional/ganhos?periodo=dia&ref=${HOJE}`]: { status: 200, body: ganhos() },
    })
    renderizar(<HistoricoProfissionalPage />)
    expect(await screen.findByRole('button', { name: 'Abrir recibo de Ana Ribeiro, 09:00' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Carla Mendes/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir recibo de Ana Ribeiro, 09:00' }))
    const folha = await screen.findByRole('dialog')
    expect(await within(folha).findByText('sua parte neste atendimento')).toBeTruthy()
    expect(within(folha).getByText('R$ 40,00')).toBeTruthy()
  })
})

const perfil = {
  profissional: { id: 'p-bruna', nome: 'Bruna Lima', tipoVinculo: 'comissionada', geraFinanceiro: true, aluguelMensal: 0, ativo: true },
  salao: { nome: 'Studio Exemplo', slug: 'studio-exemplo', horaAbertura: 540, horaFechamento: 1080 },
  linkPessoal: '/studio-exemplo/bruna',
  especialidade: 'Cabelo',
  escala: [0, 1, 2, 3, 4, 5, 6].map((diaSemana) => ({ diaSemana, abreMin: diaSemana >= 2 ? 540 : null, fechaMin: diaSemana >= 2 ? 1080 : null })),
  resumo: { agendamentosHoje: 2, totalAtendidos: 10, saldoAPagar: 300, servicosVinculados: ['Corte', 'Escova', 'Coloração', 'Mechas', 'Barba'].map((nome, i) => ({ id: `s${i}`, nome, precoBase: 50, duracaoMinutos: 30 })) },
}

describe('Perfil da profissional (pro-11)', () => {
  it('mostra especialidade, link pessoal curto, serviços, escala e abre as notificações marcando as não lidas', async () => {
    const chamadas = instalarRede({
      ...base,
      'GET /api/profissional/me': { status: 200, body: perfil },
      'GET /api/notificacoes': {
        status: 200,
        body: {
          itens: [{ id: 'n1', tipo: 'reserva.nova', titulo: 'Nova reserva', texto: 'Um novo horário foi reservado para você.', recurso: { tipo: 'agendamento', id: 'ag' }, criadaEm: new Date().toISOString(), lidaEm: null }],
          naoLidas: 1,
          nextCursor: null,
        },
      },
      'POST /api/notificacoes': { status: 200, body: { naoLidas: 0 } },
    })
    renderizar(<PerfilProfissionalPage />)
    const link = await screen.findByRole('region', { name: 'Seu link de reserva' })
    expect(within(link).getByText(/\/studio-exemplo\/bruna$/)).toBeTruthy()
    expect(within(link).getByRole('link', { name: /Ver como cliente/ }).getAttribute('href')).toBe(`${window.location.origin}/studio-exemplo/bruna`)
    expect(screen.getByText('Cabelo · Studio Exemplo')).toBeTruthy()
    expect(screen.getByText('Corte, Escova, Coloração e mais 2')).toBeTruthy()
    expect(screen.getByText('Ter a Sáb · 9h às 18h')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/R\$/)

    fireEvent.click(screen.getByRole('button', { name: /Notificações/ }))
    const folha = await screen.findByRole('dialog')
    expect(await within(folha).findByText('Nova reserva')).toBeTruthy()
    await waitFor(() => {
      const post = chamadas.find((c) => c.metodo === 'POST' && c.url === '/api/notificacoes')
      expect(post?.corpo).toBe(JSON.stringify({ ids: ['n1'] }))
      expect(post?.cabecalhos.get('Idempotency-Key')).toBeTruthy()
    })
  })

  it('THY-60: exibe o domínio em que o app está aberto', async () => {
    instalarRede({ ...base, 'GET /api/profissional/me': { status: 200, body: perfil } })
    renderizar(<PerfilProfissionalPage />)
    const link = await screen.findByRole('region', { name: 'Seu link de reserva' })
    expect(within(link).getByText(`${window.location.host}/studio-exemplo/bruna`)).toBeTruthy()
  })

  it('THY-60: não diz "Link copiado" quando a cópia falha', async () => {
    vi.stubGlobal('navigator', { onLine: true, userAgent: 'x', clipboard: { writeText: vi.fn(async () => { throw new Error('negado') }) } })
    const ok = vi.spyOn(toast, 'success')
    const falha = vi.spyOn(toast, 'error')
    instalarRede({ ...base, 'GET /api/profissional/me': { status: 200, body: perfil } })
    renderizar(<PerfilProfissionalPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Copiar' }))
    await waitFor(() => expect(falha).toHaveBeenCalledWith(expect.stringContaining('/studio-exemplo/bruna'), expect.anything()))
    expect(ok).not.toHaveBeenCalled()
  })

  it('Sair da conta pede confirmação antes de sair', async () => {
    const chamadas = instalarRede({ ...base, 'GET /api/profissional/me': { status: 200, body: perfil } })
    renderizar(<PerfilProfissionalPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Sair da conta' }))
    expect(screen.getByText('Sair da conta neste aparelho?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(chamadas.some((c) => c.url === '/api/auth/logout')).toBe(false)
  })
})

describe('textos de apoio', () => {
  it('formata período, dia, repasse, serviços, hora e link', () => {
    expect(tituloDoPeriodo({ de: '2026-10-26', ate: '2026-11-01' }, 'semana')).toBe('Semana de 26 out a 1 nov')
    expect(tituloDoPeriodo({ de: '2026-10-01', ate: '2026-10-31' }, 'mes')).toBe('Outubro de 2026')
    expect(tituloDoDia('2026-10-28', '2026-10-28')).toBe('Hoje')
    expect(tituloDoDia('2026-10-27', '2026-10-28')).toBe('Ontem')
    expect(tituloDoDia('2026-10-26', '2026-10-28')).toBe('Segunda, 26')
    expect(quandoDoRepasse('2026-10-29T18:00', '2026-10-28')).toBe('Amanhã às 18:00')
    expect(quandoDoRepasse('2026-10-31T18:00', '2026-10-28')).toBe('Sáb, 31 out às 18:00')
    expect(resumoDosServicos(['Corte'])).toBe('Corte')
    expect(resumoDosServicos(['Corte', 'Escova'])).toBe('Corte e Escova')
    expect(horaCurta(570)).toBe('9h30')
    expect(linkPessoal('https://fechou.app', '/studio/bruna')).toBe('https://fechou.app/studio/bruna')
    const dia = (diaSemana: number, abreMin: number | null, fechaMin: number | null) => ({ diaSemana, abreMin, fechaMin })
    expect(resumoDaEscala([dia(1, 540, 1080), dia(3, 540, 1080), dia(5, 540, 1080)])).toBe('Seg, Qua e Sex · 9h às 18h')
    expect(resumoDaEscala([dia(2, 540, 1080), dia(3, 540, 1080), dia(4, 540, 1080), dia(5, 540, 1080), dia(6, 540, 840)])).toBe('Ter a Sex · 9h às 18h; Sáb · 9h às 14h')
    expect(resumoDaEscala([dia(6, 540, 1080), dia(0, 600, 840)])).toBe('Sáb · 9h às 18h; Dom · 10h às 14h')
    expect(resumoDaEscala([dia(1, null, null)])).toBe('Sem dias de trabalho na escala')
  })
})
