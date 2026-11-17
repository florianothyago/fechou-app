import { FinanceiroPage, type Aba } from '@/features/financeiro/financeiro-page'

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ aba?: string }>
}) {
  const sp = await searchParams
  const abaValida = sp?.aba === 'painel' || sp?.aba === 'dia' || sp?.aba === 'repasses' || sp?.aba === 'despesas' || sp?.aba === 'mes'
  return <FinanceiroPage abaInicial={abaValida ? (sp.aba as Aba) : undefined} />
}
