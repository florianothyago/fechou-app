'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { HttpError } from '@/features/shared/http/http-error'
import { getClosingPreview, getClosingProfessionals, getClosingRules, submitClosing } from './closing-client'
import {
  moneyField,
  type ClosingActor,
  type ClosingAppointment,
  type ClosingInput,
  type ClosingPreview,
  type ClosingPreviewInput,
  type ClosingReceipt,
  type ClosingRule,
} from './closing-contract'

export type { ClosingActor, ClosingAppointment, ClosingInput, ClosingPreview, ClosingReceipt } from './closing-contract'

export type ClosingFlowProps = {
  appointment: ClosingAppointment
  actor: ClosingActor
  scope: CommandScope | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirmed: (receipt: ClosingReceipt) => void | Promise<void>
  loadAssignmentOptions?: boolean
  assignmentOptions?: {
    fornecedores: { id: string; nome: string }[]
    assistentes: { id: string; nome: string }[]
    allowTaxa: boolean
  }
}

const PAYMENT_METHODS = [
  ['pix', 'PIX'], ['dinheiro', 'Dinheiro'], ['debito', 'Cartão de débito'],
  ['credito_vista', 'Cartão de crédito à vista'], ['credito_parcelado', 'Cartão de crédito parcelado'],
] as const

function fmt(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function visibleError(error: Error | null) {
  if (!error) return null
  if (error instanceof HttpError && error.kind === 'conflict') {
    return 'Os valores ou regras mudaram no servidor. Confira a nova prévia antes de confirmar o fechamento.'
  }
  return error.message || null
}

export function ClosingFlow(props: ClosingFlowProps) {
  const { appointment, actor, scope, open, onOpenChange, onConfirmed } = props
  const [loadedProfessionals, setLoadedProfessionals] = useState<{ id: string; nome: string }[] | null>(null)
  const [assignmentError, setAssignmentError] = useState<string | null>(null)
  const loadAssignments = props.loadAssignmentOptions === true && actor.role === 'gestor' && !props.assignmentOptions
  const assignmentOptions = props.assignmentOptions ?? (loadAssignments && loadedProfessionals ? {
    fornecedores: loadedProfessionals, assistentes: loadedProfessionals, allowTaxa: true,
  } : undefined)
  const [payment, setPayment] = useState('pix')
  const [charged, setCharged] = useState('')
  const [tip, setTip] = useState('')
  const [rule, setRule] = useState('')
  const [rules, setRules] = useState<ClosingRule[]>([])
  const [ruleError, setRuleError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [supplierId, setSupplierId] = useState('')
  const [assistantId, setAssistantId] = useState('')
  const [assistantFee, setAssistantFee] = useState('')
  const [preview, setPreview] = useState<ClosingPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || actor.role !== 'gestor') return
    const abort = new AbortController()
    void getClosingRules(appointment.serviceId, abort.signal).then(options => {
      setRuleError(null)
      setRules(options)
      setRule(current => current || options[0]?.nome || '')
    }).catch(error => {
      if (!abort.signal.aborted) setRuleError(error instanceof Error ? error.message : 'Não foi possível carregar as réguas.')
    })
    return () => abort.abort()
  }, [actor.role, appointment.serviceId, open])

  const lane = `closing:${appointment.id}`
  const command = useCommandController<ClosingReceipt>({
    scope,
    lane,
    allowedFields: [
      'agendamentoId',
      'formaPagamento',
      'reguaNome',
      'valorCobrado',
      'valorGorjeta',
      'fornecedorPrincipalId',
      'assistenteId',
      'taxaAssistente',
      'expectedPreviewVersion',
    ],
    send: async (payload, key, signal) => {
      try {
        return await submitClosing(payload as unknown as ClosingInput, key, signal)
      } catch (error) {
        if (error instanceof HttpError && error.kind === 'conflict') {
          const { expectedPreviewVersion: _ignored, ...previewPayload } = payload as unknown as ClosingInput
          void _ignored
          void getClosingPreview(previewPayload, signal)
            .then(fresh => {
              setPreview(fresh)
              setPreviewError(null)
            })
            .catch(() => {})
        }
        throw error
      }
    },
    onConfirmed: async receipt => {
      await onConfirmed(receipt)
      onOpenChange(false)
    },
  })

  const isBusy = command.status === 'sending'
  const isUncertain = command.status === 'uncertain'
  const needsRecovery = isUncertain || command.status === 'prepared'
  const isConfirmed = command.status === 'confirmed' && command.receipt !== null
  const assignmentsUnavailable = loadAssignments && loadedProfessionals === null && !needsRecovery && !isConfirmed
  useEffect(() => {
    if (!open || !scope || !loadAssignments || loadedProfessionals !== null || assignmentError || needsRecovery || isConfirmed) return
    const abort = new AbortController()
    void getClosingProfessionals(abort.signal).then(professionals => {
      if (!abort.signal.aborted) setLoadedProfessionals(professionals)
    }).catch(() => {
      if (!abort.signal.aborted) setAssignmentError('Não foi possível carregar fornecedor e assistente. Tente novamente antes de fechar.')
    })
    return () => abort.abort()
  }, [open, scope, loadAssignments, loadedProfessionals, assignmentError, needsRecovery, isConfirmed])
  const locked = isBusy || needsRecovery || isConfirmed
  const pendingInput = command.intent && ['prepared', 'sending', 'uncertain'].includes(command.intent.state)
    ? command.intent.payload as unknown as Partial<ClosingInput>
    : null
  const shownPayment = pendingInput?.formaPagamento ?? payment
  const shownRule = pendingInput?.reguaNome ?? rule
  const shownCharged = pendingInput?.valorCobrado === undefined ? charged : String(pendingInput.valorCobrado)
  const shownTip = pendingInput?.valorGorjeta === undefined ? tip : String(pendingInput.valorGorjeta)
  const shownSupplierId = pendingInput?.fornecedorPrincipalId ?? supplierId
  const shownAssistantId = pendingInput?.assistenteId ?? assistantId
  const shownAssistantFee = pendingInput?.taxaAssistente === undefined ? assistantFee : String(pendingInput.taxaAssistente)
  const activeReceipt = command.receipt
  const chargedAmount = useMemo(() => moneyField(charged), [charged])
  const tipAmount = useMemo(() => moneyField(tip), [tip])
  const assistantFeeAmount = useMemo(() => moneyField(assistantFee), [assistantFee])
  const optionalAssignmentsAllowed = Boolean(assignmentOptions && (assignmentOptions.fornecedores.length || assignmentOptions.assistentes.length || assignmentOptions.allowTaxa))

  const buildPreviewInput = (): ClosingPreviewInput | null => {
    if (Number.isNaN(chargedAmount) || Number.isNaN(tipAmount)) return null
    if (assignmentOptions?.allowTaxa && assistantFee.trim() && Number.isNaN(assistantFeeAmount)) return null
    const input: ClosingPreviewInput = { agendamentoId: appointment.id, formaPagamento: payment }
    if (actor.role === 'gestor' && rule) input.reguaNome = rule
    if (chargedAmount !== undefined) input.valorCobrado = chargedAmount
    if (tipAmount !== undefined) input.valorGorjeta = tipAmount
    if (optionalAssignmentsAllowed && supplierId) input.fornecedorPrincipalId = supplierId
    if (optionalAssignmentsAllowed && assistantId) input.assistenteId = assistantId
    if (assignmentOptions?.allowTaxa && assistantFee.trim() && assistantFeeAmount !== undefined) {
      input.taxaAssistente = assistantFeeAmount
    }
    return input
  }

  const invalidatePreview = () => {
    setPreview(null)
    setPreviewError(null)
  }

  const requestPreview = async () => {
    setFieldError(null)
    setPreviewError(null)
    if (!scope) {
      setFieldError('Carregue sua sessão para calcular a prévia.')
      return
    }
    const previewInput = buildPreviewInput()
    if (!previewInput) {
      setFieldError('Informe valores monetários válidos para calcular a prévia.')
      return
    }
    setPreviewLoading(true)
    try {
      const result = await getClosingPreview(previewInput)
      setPreview(result)
    } catch (error) {
      setPreview(null)
      setPreviewError(error instanceof Error ? error.message : 'Não foi possível calcular a prévia no servidor.')
    } finally {
      setPreviewLoading(false)
    }
  }

  const execute = () => {
    setFieldError(null)
    if (assignmentsUnavailable) return
    if (!scope) {
      setFieldError('Carregue sua sessão para fechar este atendimento.')
      return
    }
    if (Number.isNaN(chargedAmount) || Number.isNaN(tipAmount)) {
      setFieldError('Informe um valor monetário válido.')
      return
    }
    const input: ClosingInput = { agendamentoId: appointment.id, formaPagamento: payment }
    if (actor.role === 'gestor' && rule) input.reguaNome = rule
    if (chargedAmount !== undefined) input.valorCobrado = chargedAmount
    if (tipAmount !== undefined) input.valorGorjeta = tipAmount
    if (optionalAssignmentsAllowed && supplierId) input.fornecedorPrincipalId = supplierId
    if (optionalAssignmentsAllowed && assistantId) input.assistenteId = assistantId
    if (assignmentOptions?.allowTaxa && assistantFee.trim()) {
      if (Number.isNaN(assistantFeeAmount)) {
        setFieldError('Informe uma taxa de assistência válida.')
        return
      }
      input.taxaAssistente = assistantFeeAmount
    }
    if (preview?.previewVersion) {
      input.expectedPreviewVersion = preview.previewVersion
    }
    void command.execute(input as unknown as import('@/features/shared/commands/command-intent').CommandPayload)
  }

  return <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Fechar atendimento</DialogTitle>
          <DialogDescription>{appointment.client} · {appointment.service}{appointment.additions.length ? ` + ${appointment.additions.join(', ')}` : ''}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="closing-payment" className="text-sm font-semibold">Forma de pagamento</label>
            <select id="closing-payment" value={shownPayment} disabled={locked} onChange={event => { invalidatePreview(); setPayment(event.target.value) }} className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm">
              {PAYMENT_METHODS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </div>
          {actor.role === 'gestor' && rules.length > 0 && <div className="space-y-2">
            <label htmlFor="closing-rule" className="text-sm font-semibold">Régua de comissão</label>
            <select id="closing-rule" value={shownRule} disabled={locked} onChange={event => { invalidatePreview(); setRule(event.target.value) }} className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm">
              {rules.map(option => <option value={option.nome} key={option.id}>{option.nome}</option>)}
            </select>
          </div>}
          {ruleError && <p role="status" className="text-sm text-amber-700">{ruleError}</p>}
          <p className="rounded-xl bg-muted p-3 text-sm">{appointment.client} · {appointment.service}<br />Valor de referência: <strong>{fmt(appointment.price)}</strong>{appointment.additions.length > 0 && <><br />Adicionais: {appointment.additions.join(', ')}</>}</p>
          <MoneyField label="Valor cobrado (R$)" value={shownCharged} onChange={val => { invalidatePreview(); setCharged(val) }} disabled={locked} />
          <MoneyField label="Gorjeta (R$)" value={shownTip} onChange={val => { invalidatePreview(); setTip(val) }} disabled={locked} />

          {assignmentsUnavailable && (assignmentError ? <div role="alert" className="space-y-2 text-sm text-destructive">
            <p>{assignmentError}</p>
            <Button type="button" variant="outline" onClick={() => setAssignmentError(null)}>Recarregar profissionais</Button>
          </div> : <p role="status" className="text-sm text-muted-foreground">Carregando fornecedor e assistente…</p>)}

          {optionalAssignmentsAllowed && <>
            {assignmentOptions!.fornecedores.length > 0 && <SelectField label="Fornecedor principal" value={shownSupplierId} options={assignmentOptions!.fornecedores} onChange={val => { invalidatePreview(); setSupplierId(val) }} disabled={locked} />}
            {assignmentOptions!.assistentes.length > 0 && <SelectField label="Assistente" value={shownAssistantId} options={assignmentOptions!.assistentes} onChange={val => { invalidatePreview(); setAssistantId(val) }} disabled={locked} />}
            {assignmentOptions!.allowTaxa && <MoneyField label="Taxa de assistência (R$)" value={shownAssistantFee} onChange={val => { invalidatePreview(); setAssistantFee(val) }} disabled={locked} />}
          </>}

          {!isConfirmed && !needsRecovery && (
            <div className="space-y-2 rounded-xl border bg-muted/40 p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Prévia autorizada do servidor</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!command.hydrated || !scope || isBusy || previewLoading || assignmentsUnavailable}
                  onClick={() => void requestPreview()}
                >
                  {previewLoading ? (
                    <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />Calculando…</>
                  ) : (
                    <><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Calcular prévia</>
                  )}
                </Button>
              </div>
              {previewError && <p role="alert" className="text-xs text-destructive">{previewError}</p>}
              {preview && (
                <dl aria-label="Resumo da prévia" className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-xs">
                  <ReceiptValue label="Serviços" value={preview.valorServicos} />
                  <ReceiptValue label="Gorjeta" value={preview.valorGorjeta} />
                  <ReceiptValue label="Desconto" value={preview.descontoAplicado} />
                  <ReceiptValue label="Total a cobrar" value={preview.valorTotal} strong />
                  <ReceiptValue label="Salão" value={preview.distribuicao.salao} />
                  <ReceiptValue
                    label="Profissionais"
                    value={preview.distribuicao.profissionais.reduce((sum, p) => sum + p.valor, 0)}
                  />
                </dl>
              )}
            </div>
          )}

          {fieldError && <p role="alert" className="text-sm text-destructive">{fieldError}</p>}
          {visibleError(command.error) && !needsRecovery && <p role="alert" className="text-sm text-destructive">{visibleError(command.error)}</p>}
          {command.refreshError && <p role="status" className="text-sm text-amber-700">Fechamento confirmado. A agenda não atualizou; recarregue a tela. Não repita o fechamento.</p>}
          {needsRecovery && <div role="alert" className="space-y-2 rounded-xl border border-amber-500/50 p-3 text-sm">
            <p>{isUncertain ? 'Não foi possível confirmar a resposta. A operação pode ter sido gravada. Retome esta tentativa para conferir o resultado, sem iniciar outro fechamento.' : 'Há um fechamento preparado que ainda não foi enviado. Continue com os dados e a chave salvos.'}</p>
            <Button type="button" variant="outline" onClick={() => void command.retry()}>Tentar novamente</Button>
          </div>}

          {!isConfirmed && <Button type="button" className="w-full" onClick={execute} disabled={!command.hydrated || !scope || isBusy || needsRecovery || assignmentsUnavailable}>
            {isBusy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Fechando…</> : 'Confirmar fechamento'}
          </Button>}
          {actor.profissionalId && <span className="sr-only">Profissional autenticado</span>}
        </div>
      </DialogContent>
    </Dialog>

    {activeReceipt && <section aria-label="Recibo do atendimento" aria-live="polite" className="mt-3 rounded-xl border bg-background p-4 text-sm shadow-sm">
      <h3 className="mb-3 flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-green-600" /> Fechamento confirmado</h3>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
        <ReceiptValue label="Total recebido" value={activeReceipt.valorTotal} strong />
        <ReceiptValue label="Gorjeta" value={activeReceipt.gorjeta} />
        <ReceiptValue label="Fatia A" value={activeReceipt.comissao.fatiaA} />
        <ReceiptValue label="Fatia B" value={activeReceipt.comissao.fatiaB} />
        <ReceiptValue label="Fatia C" value={activeReceipt.comissao.fatiaC} />
        <ReceiptValue label="Total profissional" value={activeReceipt.comissao.totalProfissional} />
        <ReceiptValue label="Lucro salão" value={activeReceipt.comissao.lucroSalao} />
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">Régua: {activeReceipt.reguaUsada} · {activeReceipt.formaPagamento}</p>
    </section>}
    {command.status === 'rejected' && <p className="mt-2 flex items-center gap-2 text-sm text-destructive"><AlertCircle className="h-4 w-4" />O servidor recusou este fechamento.</p>}
  </>
}

function MoneyField({ label, value, onChange, disabled = false }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  return <div className="space-y-1.5">
    <label className="text-sm font-semibold">{label}</label>
    <input aria-label={label} type="text" inputMode="decimal" value={value} disabled={disabled} onChange={event => onChange(event.target.value)} className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm" />
  </div>
}

function SelectField({ label, value, options, onChange, disabled = false }: { label: string; value: string; options: { id: string; nome: string }[]; onChange: (value: string) => void; disabled?: boolean }) {
  return <div className="space-y-1.5">
    <label className="text-sm font-semibold">{label}</label>
    <select aria-label={label} value={value} disabled={disabled} onChange={event => onChange(event.target.value)} className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm">
      <option value="">Selecione</option>{options.map(option => <option value={option.id} key={option.id}>{option.nome}</option>)}
    </select>
  </div>
}

function ReceiptValue({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return <div><dt className="text-muted-foreground">{label}</dt><dd className={strong ? 'font-bold' : 'font-medium'}>{fmt(value)}</dd></div>
}
