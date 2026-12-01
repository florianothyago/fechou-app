// @vitest-environment jsdom
import React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { installDomStubs } from '@/components/v3/__tests__/harness'
import { CommandIntentStore } from '@/features/shared/commands/command-intent'
import { ClosingFlow, type ClosingAppointment } from '../screens/fluxo-fechamento'
import { ClosingRecoveryPanel, pendingClosingAppointmentIds } from '../screens/painel-recuperacao'

beforeAll(installDomStubs)

const appointment: ClosingAppointment = {
  id: 'appointment-1', client: 'Carla Mendes', service: 'Coloração', serviceId: 'service-1', price: 200, additions: ['Hidratação'],
}
const scope = { salonId: 'salon-1', userId: 'user-1' }

type Handler = (init: RequestInit | undefined) => Response | Promise<Response>
/** Responde por rota; uma lista é consumida em ordem e repete a última resposta. */
function api(routes: Record<string, Handler | Handler[]>) {
  const queues = new Map(Object.entries(routes).map(([key, value]) => [key, Array.isArray(value) ? [...value] : [value]]))
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const queue = queues.get(url)
    if (!queue) throw new Error(`rota inesperada: ${url}`)
    const handler = queue.length > 1 ? queue.shift()! : queue[0]
    return handler(init)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
const calls = (fetchMock: ReturnType<typeof api>, url: string) => fetchMock.mock.calls.filter(call => call[0] === url)
const body = (call: unknown[]) => JSON.parse(String((call[1] as RequestInit).body))

const managerPreview = {
  agendamentoId: 'appointment-1', unit: 'BRL', valorServicos: 200, valorGorjeta: 30, valorTotal: 230, descontoAplicado: 0,
  distribuicao: { salao: 60, profissionais: [{ profissionalId: 'forn-1', valor: 40 }, { profissionalId: 'bruna', valor: 115 }, { profissionalId: 'assist-1', valor: 15 }] },
  previewVersion: 'v1',
}
const managerReceipt = {
  agendamentoId: 'appointment-1', status: 'finalizado', valorTotal: 230, valorCheio: 200, descontoAplicado: 0, gorjeta: 30,
  formaPagamento: 'pix', reguaUsada: 'Régua 30/20/50',
  comissao: { fatiaA: 60, fatiaB: 40, fatiaC: 100, totalProfissional: 170, lucroSalao: 60 },
}

function confirmButton() {
  return screen.getByRole('button', { name: /^(Confirmar|Tentar de novo|Fechando)/ }) as HTMLButtonElement
}

describe('ClosingFlow v3 — profissional (pro-04/05)', () => {
  it('fecha com gorjeta, forma e anotação, mostra só a parte dela e o resultado em etapas', async () => {
    window.sessionStorage.clear()
    const preview = { agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 230, descontoAplicado: 0, valorGorjeta: 30, minhaParte: 115, previewVersion: 'pv-30', proximoRepasse: { quando: '2026-10-28T17:00', regra: 'diaria' } }
    const receipt = { agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 230, descontoAplicado: 0, valorGorjeta: 30, minhaParte: 115, previewVersion: 'pv-30', proximoRepasse: { quando: '2026-10-28T17:00', regra: 'diaria' } }
    const fetchMock = api({
      '/api/atendimentos/previa': init => Response.json(body([null, init]).valorGorjeta === 30 ? preview : { ...preview, valorTotal: 200, valorGorjeta: 0, minhaParte: 85, previewVersion: 'pv-0' }),
      '/api/atendimentos/fechar': () => Response.json(receipt),
    })
    const onConfirmed = vi.fn()
    const onOpenChange = vi.fn()
    render(React.createElement(ClosingFlow, { appointment, actor: { role: 'profissional', profissionalId: 'bruna' }, scope, open: true, onOpenChange, onConfirmed }))

    await screen.findByRole('dialog')
    expect(screen.getByText('Coloração')).toBeTruthy()
    expect(screen.getByText('Hidratação')).toBeTruthy()
    expect(screen.queryByText('Divisão')).toBeNull()
    expect(confirmButton().disabled).toBe(true)

    fireEvent.click(screen.getByRole('radio', { name: 'R$ 30' }))
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    fireEvent.change(screen.getByLabelText('Para a próxima vez'), { target: { value: ' fórmula 7.1 ' } })

    const resumo = await screen.findByLabelText('Resumo da prévia')
    await waitFor(() => expect(resumo.textContent).toContain('R$ 115,00'))
    expect(resumo.textContent).toContain('inclui a gorjeta de R$ 30,00')
    expect(resumo.textContent).toContain('repasse hoje às 17:00')
    await waitFor(() => expect(confirmButton().textContent).toContain('Confirmar R$ 230,00'))

    fireEvent.click(confirmButton())
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith(receipt))
    const sent = body(calls(fetchMock, '/api/atendimentos/fechar')[0])
    expect(sent).toEqual({ agendamentoId: 'appointment-1', formaPagamento: 'pix', valorGorjeta: 30, anotacaoTecnica: 'fórmula 7.1', expectedPreviewVersion: 'pv-30' })

    const recibo = await screen.findByLabelText('Recibo do atendimento')
    expect(within(recibo).getByRole('heading', { name: 'Comanda fechada' })).toBeTruthy()
    expect(recibo.textContent).toContain('Carla Mendes · Pix')
    expect(recibo.textContent).toContain('para você, já com a gorjeta')
    expect(recibo.textContent).toContain('Sua parte: R$ 115,00')
    expect(recibo.textContent).toContain('Hoje às 17:00 · Pix')
    expect(recibo.textContent).not.toContain('Salão')
    expect(onConfirmed).toHaveBeenCalledTimes(1)
    expect(onOpenChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para o Hoje' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('crédito parcelado vira credito_parcelado e "Outro" aceita gorjeta livre', async () => {
    window.sessionStorage.clear()
    const fetchMock = api({
      '/api/atendimentos/previa': () => Response.json({ agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 215, descontoAplicado: 0, valorGorjeta: 15, minhaParte: 100, previewVersion: 'p' }),
      '/api/atendimentos/fechar': () => Response.json({ agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 215, descontoAplicado: 0, valorGorjeta: 15, minhaParte: 100 }),
    })
    render(React.createElement(ClosingFlow, { appointment, actor: { role: 'profissional', profissionalId: 'bruna' }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }))
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('radio', { name: 'Outro' }))
    fireEvent.change(screen.getByLabelText('Gorjeta (R$)'), { target: { value: '15' } })
    fireEvent.click(screen.getByRole('radio', { name: /Crédito/ }))
    fireEvent.click(screen.getByRole('radio', { name: 'Parcelado' }))
    await waitFor(() => expect(confirmButton().textContent).toContain('R$ 215,00'))
    fireEvent.click(confirmButton())
    await screen.findByLabelText('Recibo do atendimento')
    expect(body(calls(fetchMock, '/api/atendimentos/fechar')[0])).toMatchObject({ formaPagamento: 'credito_parcelado', valorGorjeta: 15 })
  })

  it('409 PREVIEW_SUPERADA: avisa, busca a prévia nova e só confirma com a versão nova', async () => {
    window.sessionStorage.clear()
    const v1 = { agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 230, descontoAplicado: 0, valorGorjeta: 30, minhaParte: 115, previewVersion: 'v1' }
    const v2 = { ...v1, valorTotal: 235, minhaParte: 117.5, previewVersion: 'v2' }
    const receipt = { agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 235, descontoAplicado: 0, valorGorjeta: 30, minhaParte: 117.5 }
    const fetchMock = api({
      '/api/atendimentos/previa': [() => Response.json(v1), () => Response.json(v2)],
      '/api/atendimentos/fechar': [
        () => new Response(JSON.stringify({ erro: 'Prévia superada', code: 'PREVIEW_SUPERADA' }), { status: 409 }),
        () => Response.json(receipt),
      ],
    })
    const onConfirmed = vi.fn()
    render(React.createElement(ClosingFlow, { appointment, actor: { role: 'profissional', profissionalId: 'bruna' }, scope, open: true, onOpenChange: vi.fn(), onConfirmed }))
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('radio', { name: 'R$ 30' }))
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    await waitFor(() => expect(confirmButton().textContent).toContain('R$ 230,00'))
    fireEvent.click(confirmButton())

    expect(await screen.findByText(/valores ou regras mudaram no servidor/i)).toBeTruthy()
    await waitFor(() => expect(confirmButton().textContent).toContain('R$ 235,00'))
    expect(onConfirmed).not.toHaveBeenCalled()
    fireEvent.click(confirmButton())
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith(receipt))
    const closes = calls(fetchMock, '/api/atendimentos/fechar')
    expect(body(closes[0]).expectedPreviewVersion).toBe('v1')
    expect(body(closes[1]).expectedPreviewVersion).toBe('v2')
  })

  it('nunca lê o endpoint de profissionais da gestora', async () => {
    const fetchMock = api({
      '/api/atendimentos/previa': () => Response.json({ agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 200, descontoAplicado: 0, valorGorjeta: 0, minhaParte: 85, previewVersion: 'p' }),
    })
    render(React.createElement(ClosingFlow, {
      appointment: { ...appointment, id: 'professional-options' }, actor: { role: 'profissional', profissionalId: 'bruna' },
      scope, open: true, loadAssignmentOptions: true, onOpenChange: vi.fn(), onConfirmed: vi.fn(),
    }))
    await waitFor(() => expect(calls(fetchMock, '/api/atendimentos/previa').length).toBe(1))
    expect(calls(fetchMock, '/api/profissionais')).toHaveLength(0)
    expect(screen.queryByLabelText('Fornecedor principal')).toBeNull()
  })
})

describe('ClosingFlow v3 — computador (desk-05)', () => {
  it('gestora: divisão completa com nomes, matriz 230/60/40/115/15 enviada e recibo com valores gravados', async () => {
    window.sessionStorage.clear()
    const fetchMock = api({
      '/api/servicos/service-1/reguas': () => Response.json([{ id: 'r', nome: 'Régua 30/20/50' }]),
      '/api/atendimentos/previa': () => Response.json(managerPreview),
      '/api/atendimentos/fechar': () => Response.json(managerReceipt),
    })
    const onConfirmed = vi.fn()
    render(React.createElement(ClosingFlow, {
      appointment: { ...appointment, professional: { id: 'bruna', nome: 'Bruna' } }, actor: { role: 'gestor' }, scope,
      open: true, onOpenChange: vi.fn(), onConfirmed,
      assignmentOptions: { fornecedores: [{ id: 'forn-1', nome: 'Fornecedora Paula' }], assistentes: [{ id: 'assist-1', nome: 'Lia' }], allowTaxa: true },
    }))
    const dialog = await screen.findByRole('dialog', { name: 'Fechar comanda' })
    expect(within(dialog).getByText('Carla Mendes · Bruna')).toBeTruthy()
    await screen.findByDisplayValue('Régua 30/20/50')
    fireEvent.change(screen.getByLabelText('Valor cobrado (R$)'), { target: { value: '200' } })
    fireEvent.change(screen.getByLabelText('Gorjeta (R$)'), { target: { value: '30' } })
    fireEvent.change(screen.getByLabelText('Fornecedor principal'), { target: { value: 'forn-1' } })
    fireEvent.change(screen.getByLabelText('Assistente'), { target: { value: 'assist-1' } })
    fireEvent.change(screen.getByLabelText('Taxa de assistência (R$)'), { target: { value: '15' } })
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))

    const resumo = await screen.findByLabelText('Resumo da prévia')
    for (const text of ['Salão', 'R$ 60,00', 'Fornecedora Paula', 'R$ 40,00', 'Bruna', 'R$ 115,00', 'Lia', 'R$ 15,00']) expect(resumo.textContent).toContain(text)
    await waitFor(() => expect(confirmButton().textContent).toContain('Confirmar R$ 230,00'))
    fireEvent.click(confirmButton())
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith(managerReceipt))
    expect(body(calls(fetchMock, '/api/atendimentos/fechar')[0])).toEqual({
      agendamentoId: 'appointment-1', formaPagamento: 'pix', reguaNome: 'Régua 30/20/50', valorCobrado: 200, valorGorjeta: 30,
      fornecedorPrincipalId: 'forn-1', assistenteId: 'assist-1', taxaAssistente: 15, expectedPreviewVersion: 'v1',
    })
    const gravados = await screen.findByLabelText('Valores gravados')
    for (const text of ['R$ 230,00', 'R$ 30,00', 'R$ 60,00', 'R$ 170,00', 'Régua 30/20/50']) expect(gravados.textContent).toContain(text)
    expect(screen.getByLabelText('Recibo do atendimento').textContent).toContain('recebidos no caixa de hoje')
    expect(screen.getByRole('button', { name: 'Fechar painel' })).toBeTruthy()
  })

  it('gestora: cobrar zero é enviado ao servidor (cortesia)', async () => {
    window.sessionStorage.clear()
    const fetchMock = api({
      '/api/servicos/service-1/reguas': () => Response.json([{ id: 'r', nome: 'Régua 30/20/50' }]),
      '/api/atendimentos/previa': () => Response.json({ ...managerPreview, valorTotal: 0, valorGorjeta: 0, descontoAplicado: 200, distribuicao: { salao: 0, profissionais: [] }, previewVersion: 'z' }),
      '/api/atendimentos/fechar': () => Response.json({ ...managerReceipt, valorTotal: 0, gorjeta: 0, descontoAplicado: 200, formaPagamento: 'dinheiro' }),
    })
    render(React.createElement(ClosingFlow, { appointment: { ...appointment, id: 'zero' }, actor: { role: 'gestor' }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }))
    await screen.findByDisplayValue('Régua 30/20/50')
    fireEvent.change(screen.getByLabelText('Valor cobrado (R$)'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('radio', { name: /Dinheiro/ }))
    await waitFor(() => expect(confirmButton().textContent).toContain('R$ 0,00'))
    fireEvent.click(confirmButton())
    await screen.findByLabelText('Recibo do atendimento')
    expect(body(calls(fetchMock, '/api/atendimentos/fechar')[0])).toMatchObject({ agendamentoId: 'zero', valorCobrado: 0, formaPagamento: 'dinheiro' })
  })

  it('valor inválido não calcula prévia nem envia o fechamento', async () => {
    const fetchMock = api({ '/api/servicos/service-1/reguas': () => Response.json([]) })
    render(React.createElement(ClosingFlow, { appointment: { ...appointment, id: 'invalid' }, actor: { role: 'gestor' }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }))
    await screen.findByRole('dialog')
    fireEvent.change(screen.getByLabelText('Valor cobrado (R$)'), { target: { value: 'abc' } })
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    expect(await screen.findByText('Corrija os valores para ver a prévia.')).toBeTruthy()
    await waitFor(() => expect(confirmButton().disabled).toBe(false))
    fireEvent.click(confirmButton())
    expect(await screen.findByText('Informe um valor monetário válido.')).toBeTruthy()
    expect(calls(fetchMock, '/api/atendimentos/fechar')).toHaveLength(0)
    expect(calls(fetchMock, '/api/atendimentos/previa')).toHaveLength(0)
  })

  it('recepcionista: sem divisão nem valores de comissão, só gorjeta e total', async () => {
    window.sessionStorage.clear()
    const fetchMock = api({
      '/api/atendimentos/previa': () => Response.json({ agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 200, descontoAplicado: 0, valorGorjeta: 0, previewVersion: 'r' }),
      '/api/atendimentos/fechar': () => Response.json({ agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 200, descontoAplicado: 0, valorGorjeta: 0, previewVersion: 'r' }),
    })
    render(React.createElement(ClosingFlow, { appointment, actor: { role: 'recepcionista' }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }))
    await screen.findByRole('dialog')
    expect(screen.queryByText('Divisão')).toBeNull()
    expect(screen.queryByLabelText('Valor cobrado (R$)')).toBeNull()
    expect(screen.queryByLabelText('Régua de comissão')).toBeNull()
    expect(screen.getByLabelText('Gorjeta (R$)')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /Débito/ }))
    await waitFor(() => expect(confirmButton().textContent).toContain('R$ 200,00'))
    fireEvent.click(confirmButton())
    const recibo = await screen.findByLabelText('Recibo do atendimento')
    expect(recibo.textContent).toContain('Carla Mendes · Débito')
    expect(screen.queryByLabelText('Valores gravados')).toBeNull()
    expect(calls(fetchMock, '/api/servicos/service-1/reguas')).toHaveLength(0)
    expect(calls(fetchMock, '/api/profissionais')).toHaveLength(0)
  })

  it('incerto: "Não sabemos se gravou", recupera depois de remontar e verifica com a mesma chave', async () => {
    window.sessionStorage.clear()
    const fetchMock = api({
      '/api/servicos/service-1/reguas': () => Response.json([{ id: 'r', nome: 'Padrão' }]),
      '/api/atendimentos/previa': () => Response.json({ ...managerPreview, agendamentoId: 'recoverable' }),
      '/api/atendimentos/fechar': [() => { throw new TypeError('connection lost') }, () => Response.json({ ...managerReceipt, agendamentoId: 'recoverable' })],
    })
    const props = { appointment: { ...appointment, id: 'recoverable' }, actor: { role: 'gestor' as const }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }
    const first = render(React.createElement(ClosingFlow, props))
    await screen.findByDisplayValue('Padrão')
    fireEvent.change(screen.getByLabelText('Valor cobrado (R$)'), { target: { value: '75' } })
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    await waitFor(() => expect(confirmButton().textContent).toContain('Confirmar R$'))
    fireEvent.click(confirmButton())
    expect(await screen.findByRole('button', { name: 'Verificar agora' })).toBeTruthy()
    expect(screen.getByText('Não feche de novo. Verifique primeiro para não cobrar duas vezes.')).toBeTruthy()
    expect(calls(fetchMock, '/api/atendimentos/fechar')).toHaveLength(1)
    const firstKey = new Headers(calls(fetchMock, '/api/atendimentos/fechar')[0][1]?.headers).get('Idempotency-Key')
    first.unmount()

    render(React.createElement(ClosingFlow, { ...props, onConfirmed: vi.fn() }))
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar agora' }))
    expect(await screen.findByLabelText('Recibo do atendimento')).toBeTruthy()
    const closes = calls(fetchMock, '/api/atendimentos/fechar')
    expect(closes).toHaveLength(2)
    expect(new Headers(closes[1][1]?.headers).get('Idempotency-Key')).toBe(firstKey)
    expect(body(closes[1])).toMatchObject({ valorCobrado: 75 })
  })

  it('mantém o recibo confirmado e avisa quando a atualização da agenda falha', async () => {
    window.sessionStorage.clear()
    api({
      '/api/servicos/service-1/reguas': () => Response.json([{ id: 'r', nome: 'Padrão' }]),
      '/api/atendimentos/previa': () => Response.json({ ...managerPreview, agendamentoId: 'refresh-failure' }),
      '/api/atendimentos/fechar': () => Response.json({ ...managerReceipt, agendamentoId: 'refresh-failure' }),
    })
    render(React.createElement(ClosingFlow, {
      appointment: { ...appointment, id: 'refresh-failure' }, actor: { role: 'gestor' }, scope, open: true, onOpenChange: vi.fn(),
      onConfirmed: vi.fn().mockRejectedValue(new Error('agenda refresh failed')),
    }))
    await screen.findByDisplayValue('Padrão')
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    await waitFor(() => expect(confirmButton().textContent).toContain('Confirmar R$'))
    fireEvent.click(confirmButton())
    expect(await screen.findByLabelText('Recibo do atendimento')).toBeTruthy()
    expect(await screen.findByText(/agenda não atualizou/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Confirmar/ })).toBeNull()
  })

  it('não mostra recibo confirmado depois que a sessão muda', async () => {
    window.sessionStorage.clear()
    api({
      '/api/servicos/service-1/reguas': () => Response.json([{ id: 'r', nome: 'Padrão' }]),
      '/api/atendimentos/previa': () => Response.json({ ...managerPreview, agendamentoId: 'scope-receipt' }),
      '/api/atendimentos/fechar': () => Response.json({ ...managerReceipt, agendamentoId: 'scope-receipt' }),
    })
    const props = { appointment: { ...appointment, id: 'scope-receipt' }, actor: { role: 'gestor' as const }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }
    const { rerender } = render(React.createElement(ClosingFlow, props))
    await screen.findByDisplayValue('Padrão')
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    await waitFor(() => expect(confirmButton().textContent).toContain('Confirmar R$'))
    fireEvent.click(confirmButton())
    expect(await screen.findByLabelText('Recibo do atendimento')).toBeTruthy()
    rerender(React.createElement(ClosingFlow, { ...props, scope: { salonId: 'salon-2', userId: 'user-2' } }))
    await waitFor(() => expect(screen.queryByLabelText('Recibo do atendimento')).toBeNull())
  })

  it('carrega fornecedor e assistente do salão e bloqueia o fechamento se a leitura falhar', async () => {
    let reads = 0
    const fetchMock = api({
      '/api/profissionais': () => {
        reads++
        return reads === 1 ? Response.json({ error: 'offline' }, { status: 503 }) : Response.json([{ id: 'supplier', nome: 'Fornecedor ativo', aluguelMensal: 900 }])
      },
      '/api/servicos/service-1/reguas': () => Response.json([{ id: 'rule', nome: 'Padrão' }]),
      '/api/atendimentos/previa': () => Response.json({ ...managerPreview, agendamentoId: 'manager-options' }),
    })
    render(React.createElement(ClosingFlow, {
      appointment: { ...appointment, id: 'manager-options' }, actor: { role: 'gestor' },
      scope: { salonId: 'salon-options', userId: 'manager-options' },
      open: true, loadAssignmentOptions: true, onOpenChange: vi.fn(), onConfirmed: vi.fn(),
    }))
    expect(await screen.findByText('Não foi possível carregar fornecedor e assistente. Tente novamente antes de fechar.')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    expect(confirmButton().disabled).toBe(true)
    expect(calls(fetchMock, '/api/atendimentos/previa')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Recarregar profissionais' }))
    await screen.findByLabelText('Fornecedor principal')
    expect((screen.getByLabelText('Assistente') as HTMLSelectElement).options[1].value).toBe('supplier')
    await waitFor(() => expect(confirmButton().disabled).toBe(false))
  })
})

describe('ClosingFlow v3 — itens e retorno', () => {
  const comItens: ClosingAppointment = {
    ...appointment, clienteId: 'cli-1', professional: { id: 'bruna', nome: 'Bruna' },
    itens: [
      { id: 'service-1', nome: 'Coloração', tipo: 'servico', valor: 180 },
      { id: 'add-1', nome: 'Hidratação', tipo: 'adicional', valor: 20 },
    ],
  }
  const previa = { agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 200, descontoAplicado: 0, valorGorjeta: 0, minhaParte: 100, previewVersion: 'p' }

  it('liga/desliga adicional e adiciona outro: adicionalIds vai na prévia e no fechamento', async () => {
    window.sessionStorage.clear()
    const fetchMock = api({
      '/api/servicos': () => Response.json([{ id: 'service-1', upsells: [{ id: 'add-1', nome: 'Hidratação', preco: 20 }, { id: 'add-2', nome: 'Selagem', preco: 35 }] }]),
      '/api/atendimentos/previa': () => Response.json(previa),
      '/api/atendimentos/fechar': () => Response.json({ agendamentoId: 'appointment-1', unit: 'BRL', valorTotal: 215, descontoAplicado: 0, valorGorjeta: 0, minhaParte: 100 }),
      '/api/clientes/cli-1/sugestao-retorno?profissionalId=bruna': () => Response.json({ cicloDias: 35, ritmoSemanas: 5, horarios: ['2026-12-02T10:30', '2026-12-03T10:30'], servicoId: 'service-1', profissionalId: 'bruna' }),
      '/api/agenda': () => Response.json({ id: 'novo' }, { status: 201 }),
    })
    const onOpenChange = vi.fn()
    render(React.createElement(ClosingFlow, { appointment: comItens, actor: { role: 'profissional', profissionalId: 'bruna' }, scope, open: true, onOpenChange, onConfirmed: vi.fn() }))
    await screen.findByRole('dialog')
    expect(screen.getByText('R$ 180,00')).toBeTruthy()

    fireEvent.click(screen.getByRole('switch', { name: 'Hidratação' }))
    fireEvent.click(await screen.findByRole('button', { name: '+ Adicionar' }))
    fireEvent.click(within(screen.getByRole('list', { name: 'Adicionais disponíveis' })).getByRole('button', { name: /Selagem/ }))
    fireEvent.click(screen.getByRole('radio', { name: /Pix/ }))
    await waitFor(() => {
      const ultima = calls(fetchMock, '/api/atendimentos/previa').at(-1)
      expect(ultima && body(ultima).adicionalIds).toEqual(['add-2'])
    })
    await waitFor(() => expect(confirmButton().disabled).toBe(false))
    fireEvent.click(confirmButton())
    await screen.findByLabelText('Recibo do atendimento')
    expect(body(calls(fetchMock, '/api/atendimentos/fechar')[0]).adicionalIds).toEqual(['add-2'])

    expect(await screen.findByText('Ela costuma voltar a cada 5 semanas')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /03 dez/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Agendar 03 dez e voltar' }))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(body(calls(fetchMock, '/api/agenda')[0])).toEqual({ profissionalId: 'bruna', servicoId: 'service-1', clienteId: 'cli-1', dataHora: '2026-12-03T10:30' })
  })

  it('THY-60: falha ao carregar adicionais aparece e permite tentar de novo', async () => {
    window.sessionStorage.clear()
    api({
      '/api/servicos': [
        () => Response.json({ erro: 'x' }, { status: 503 }),
        () => Response.json([{ id: 'service-1', upsells: [{ id: 'add-2', nome: 'Selagem', preco: 35 }] }]),
      ],
      '/api/atendimentos/previa': () => Response.json(previa),
    })
    const { baseElement } = render(React.createElement(ClosingFlow, { appointment: { ...comItens, id: 'falha-adicionais' }, actor: { role: 'profissional', profissionalId: 'bruna' }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }))
    const tela = within(baseElement as HTMLElement)
    expect(await tela.findByText('Não foi possível carregar os adicionais.')).toBeTruthy()
    fireEvent.click(tela.getByRole('button', { name: 'Tentar de novo' }))
    expect(await tela.findByRole('button', { name: '+ Adicionar' })).toBeTruthy()
    expect(tela.queryByText('Não foi possível carregar os adicionais.')).toBeNull()
  })

  it('sem mexer nos itens não manda adicionalIds', async () => {
    window.sessionStorage.clear()
    const fetchMock = api({
      '/api/servicos': () => Response.json([]),
      '/api/atendimentos/previa': () => Response.json(previa),
    })
    render(React.createElement(ClosingFlow, { appointment: comItens, actor: { role: 'profissional', profissionalId: 'bruna' }, scope, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }))
    await screen.findByRole('dialog')
    await waitFor(() => expect(calls(fetchMock, '/api/atendimentos/previa').length).toBeGreaterThan(0))
    expect(body(calls(fetchMock, '/api/atendimentos/previa')[0])).not.toHaveProperty('adicionalIds')
  })
})

describe('ClosingRecoveryPanel', () => {
  it('resumes a pending appointment outside the current list without reading another scope', async () => {
    window.sessionStorage.clear()
    const store = new CommandIntentStore(window.sessionStorage, () => 'pending-key')
    const allowed = ['agendamentoId', 'formaPagamento']
    store.prepare({ salonId: 'salon-a', userId: 'user-a' }, 'closing:older-appointment', { agendamentoId: 'older-appointment', formaPagamento: 'pix' }, allowed)
    store.prepare({ salonId: 'salon-b', userId: 'user-b' }, 'closing:other-appointment', { agendamentoId: 'other-appointment', formaPagamento: 'pix' }, allowed)
    const context = { id: 'older-appointment', client: 'Cliente atual', service: 'Serviço', serviceId: 'service-9', price: 85, additions: ['Hidratação'], status: 'fechado' }
    const fetchMock = vi.fn().mockResolvedValue(Response.json(context))
    vi.stubGlobal('fetch', fetchMock)
    const onResume = vi.fn()
    render(React.createElement(ClosingRecoveryPanel, { scope: { salonId: 'salon-a', userId: 'user-a' }, revision: 0, onResume }))

    fireEvent.click(await screen.findByRole('button', { name: 'Retomar fechamento' }))
    expect(onResume).toHaveBeenCalledWith({ id: context.id, client: context.client, service: context.service, serviceId: context.serviceId, price: context.price, additions: context.additions })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/atendimentos/older-appointment/fechamento')
  })

  it('keeps a pending lane when context lookup fails and offers an explicit recovery retry', async () => {
    window.sessionStorage.clear()
    const recoveryScope = { salonId: 'salon-retry', userId: 'user-retry' }
    new CommandIntentStore(window.sessionStorage, () => 'retry-key').prepare(recoveryScope, 'closing:missing-appointment', {
      agendamentoId: 'missing-appointment', formaPagamento: 'pix',
    }, ['agendamentoId', 'formaPagamento'])
    const context = { id: 'missing-appointment', client: 'Cliente', service: 'Corte', serviceId: 'service-1', price: 50, additions: [], status: 'agendado' }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json(context))
    vi.stubGlobal('fetch', fetchMock)
    render(React.createElement(ClosingRecoveryPanel, { scope: recoveryScope, revision: 0, onResume: vi.fn() }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(pendingClosingAppointmentIds(recoveryScope)).toEqual(['missing-appointment'])
    fireEvent.click(screen.getByRole('button', { name: 'Tentar recuperar' }))
    expect(await screen.findByRole('button', { name: 'Retomar fechamento' })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
