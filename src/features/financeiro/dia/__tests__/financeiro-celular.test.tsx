// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { definirTela, instalarRede, renderizar, SALAO } from '../../../../../tests/helpers/ui/apoio'
import { FinanceiroCelular } from '../screens/financeiro-celular'

const DIA = {
  data: '2026-10-28',
  fechado: false,
  entradas: [
    { forma: 'dinheiro', valor: 175, quantidade: 3 },
    { forma: 'pix', valor: 385, quantidade: 4 },
    { forma: 'debito', valor: 0, quantidade: 0 },
    { forma: 'credito_vista', valor: 0, quantidade: 0 },
    { forma: 'credito_parcelado', valor: 0, quantidade: 0 },
  ],
  despesasGaveta: 0,
  repasses: 0,
  comandasAbertas: [],
  trocoInicial: 0,
  esperado: [
    { forma: 'dinheiro', valor: 175 },
    { forma: 'pix', valor: 385 },
    { forma: 'debito', valor: 0 },
    { forma: 'credito_vista', valor: 0 },
    { forma: 'credito_parcelado', valor: 0 },
  ],
  fechamento: null,
  tardios: [],
}
const parc = (faturamento: number, salao: number, comissionadas: number, sublocadas: number) => ({
  periodo: { de: '2026-10-28', ate: '2026-10-28', basis: 'appointment-civil' },
  faturamento,
  salao,
  comissionadas,
  sublocadas,
})

beforeEach(() => definirTela(false))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Financeiro no celular › divisão por parceria', () => {
  it('mostra a divisão do dia e troca para semana e mês lendo o servidor', async () => {
    const chamadas = instalarRede({
      'GET /api/financeiro/dia?data=2026-10-28': { status: 200, body: DIA },
      'GET /api/financeiro/parcerias?periodo=dia&ref=2026-10-28': { status: 200, body: parc(560, 168, 392, 0) },
      'GET /api/financeiro/parcerias?periodo=semana&ref=2026-10-28': { status: 200, body: parc(4380, 1300, 3000, 80) },
    })
    renderizar(<FinanceiroCelular salaoId={SALAO} salaoNome="Studio" data="2026-10-28" timeZone="America/Sao_Paulo" />)

    expect(await screen.findByText('Divisão de hoje')).toBeTruthy()
    expect(await screen.findByText('Profissionais')).toBeTruthy()
    expect(screen.queryByText('Sublocadas')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: 'Semana' }))
    expect(await screen.findByText('Divisão da semana')).toBeTruthy()
    expect(await screen.findByText('Recebido na semana')).toBeTruthy()
    expect(await screen.findByText('Sublocadas')).toBeTruthy()
    expect(chamadas.some((c) => c.url === '/api/financeiro/parcerias?periodo=semana&ref=2026-10-28')).toBe(true)
  })
})
