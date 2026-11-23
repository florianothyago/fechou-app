import { Loader2Icon, RefreshCwIcon, WalletIcon } from 'lucide-react'
import { Money, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { ClosingActor, ClosingPreview } from '../api/fechamento-contract'
import { ME_COLOR, OTHER_COLORS, SALON_COLOR } from '../model/fechamento-opcoes'
// Prévia da divisão do fechamento, saída de `screens/fluxo-fechamento.tsx` (UI-FUND-04 D1, só movimento).

export function formatRepasseInfo(proximoRepasse?: { quando: string; regra: string } | null) {
  if (!proximoRepasse?.quando) return null
  const horaMatch = proximoRepasse.quando.match(/T(\d{2}:\d{2})/)
  const hora = horaMatch ? horaMatch[1] : null
  if (!hora) return null
  return {
    hora,
    previewRepasse: `repasse hoje às ${hora}`,
    resultRepasse: `Hoje às ${hora} · Pix`,
  }
}

export function PreviewView({ role, preview, loading, error, invalid, onRetry, names, meId }: {
  role: ClosingActor['role']
  preview: ClosingPreview | null
  loading: boolean
  error: string | null
  invalid: boolean
  onRetry: () => void
  names: Map<string, string>
  meId: string | null
}) {
  const box = 'rounded-tile bg-tile p-4 shadow-lift ring-1 ring-inset ring-ink/7'
  if (invalid) return <div className={cn(box, 'text-body-sm text-ink-2')}>Corrija os valores para ver a prévia.</div>
  if (error) {
    return (
      <div role="alert" className={cn(box, 'text-body-sm text-ink-2')}>
        <p>Não foi possível calcular a prévia no servidor. {error}</p>
        <button type="button" onClick={onRetry} className={cn('mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink', focusRing)}>
          <RefreshCwIcon className="size-3.5" aria-hidden="true" />Tentar de novo
        </button>
      </div>
    )
  }
  if (!preview) {
    return (
      <div role="status" className={cn(box, 'flex items-center gap-2 text-body-sm text-ink-2')}>
        {loading ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
        Calculando a prévia…
      </div>
    )
  }
  if (role === 'profissional') {
    const valor = preview.minhaParte
    const gorjeta = preview.valorGorjeta
    const repasse = formatRepasseInfo(preview?.proximoRepasse)
    const textoRepasse = repasse ? repasse.previewRepasse : 'repasse previsto'
    return (
      <div aria-label="Resumo da prévia" className={cn(box, 'flex items-center gap-3.5')}>
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-ink/14 text-purple-ink">
          <WalletIcon className="size-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <Money value={valor} className="text-[28px] text-ink" />
          <div className="text-label text-ink-2">
            {gorjeta > 0 ? `inclui a gorjeta de ${formatBRL(gorjeta)} · ` : ''}{textoRepasse}
          </div>
        </div>
      </div>
    )
  }
  const dist = preview.distribuicao
  if (!dist) return <div aria-label="Resumo da prévia" className={cn(box, 'text-body-sm text-ink-2')}>Total {formatBRL(preview.valorTotal)}</div>
  let other = 0
  const parts = [
    { key: 'salao', label: 'Salão', value: dist.salao, color: SALON_COLOR, me: false },
    ...dist.profissionais.map(p => {
      const me = p.profissionalId === meId
      return { key: p.profissionalId, label: names.get(p.profissionalId) ?? 'Profissional', value: p.valor, color: me ? ME_COLOR : OTHER_COLORS[other++ % OTHER_COLORS.length], me }
    }),
  ]
  return (
    <div aria-label="Resumo da prévia" className={box}>
      <div aria-hidden="true" className="flex h-2.5 gap-1 overflow-hidden rounded-full">
        {parts.filter(p => p.value > 0).map(p => <i key={p.key} className="block h-full rounded-full" style={{ flex: p.value, background: p.color }} />)}
      </div>
      <dl className="mt-3.5 flex flex-col gap-2.5">
        {parts.map(p => (
          <div key={p.key} className={cn('flex items-center gap-2.5 text-body-lg', p.me ? 'font-semibold text-purple-ink' : 'text-ink')}>
            <i aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} />
            <dt className="min-w-0 flex-1 truncate">{p.label}</dt>
            <dd className="font-semibold tabular-nums">{formatBRL(p.value)}</dd>
          </div>
        ))}
      </dl>
      {preview.valorGorjeta > 0 || preview.descontoAplicado > 0 ? (
        <p className="mt-3 text-label text-ink-2">
          {[preview.valorGorjeta > 0 ? `Gorjeta ${formatBRL(preview.valorGorjeta)}` : null, preview.descontoAplicado > 0 ? `desconto ${formatBRL(preview.descontoAplicado)}` : null].filter(Boolean).join(' · ')}
        </p>
      ) : null}
    </div>
  )
}
