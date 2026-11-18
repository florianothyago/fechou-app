'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  BanknoteIcon,
  CheckIcon,
  ChevronLeftIcon,
  CircleHelpIcon,
  CreditCardIcon,
  DiamondIcon,
  Loader2Icon,
  RefreshCwIcon,
  ScissorsIcon,
  SparklesIcon,
  WalletIcon,
  XIcon,
} from 'lucide-react'
import { Money, Segmented, Sheet3, SidePanel, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandPayload, CommandScope } from '@/features/shared/commands/command-intent'
import { HttpError } from '@/features/shared/http/http-error'
import { cn } from '@/lib/utils'
import { getClosingPreview, getClosingProfessionals, getClosingRules, getReturnSuggestion, getServiceAddons, scheduleReturn, submitClosing } from '../api/fechamento-client'
import {
  moneyField,
  receiptTip,
  type ClosingActor,
  type ClosingAppointment,
  type ClosingInput,
  type ClosingItem,
  type ClosingPreview,
  type ClosingPreviewInput,
  type ClosingReceipt,
  type ClosingReturnSuggestion,
  type ClosingRule,
} from '../api/fechamento-contract'
import { Banner, ItemRow, MoneyField, SectionTitle, SelectField } from '../components/fechamento-campos'
import { PreviewView } from '../components/fechamento-previa'
import {
  METHODS, PREVIEW_DELAY_MS, TIP_OPTIONS, firstName, formatReturnOption, methodToPayment, paymentToMethod, tipChoiceFor,
  type Method, type TipChoice,
} from '../model/fechamento-opcoes'
import { ClosingResult } from './fechamento-resultado'

export type { ClosingActor, ClosingAppointment, ClosingInput, ClosingPreview, ClosingReceipt } from '../api/fechamento-contract'

export type ClosingFlowProps = {
  appointment: ClosingAppointment
  actor: ClosingActor
  scope: CommandScope | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirmed: (receipt: ClosingReceipt) => void | Promise<void>
  /** `sheet`: celular da profissional (lab `pro-04/05`); `panel`: painel do computador (lab `desk-05`). */
  layout?: 'sheet' | 'panel'
  loadAssignmentOptions?: boolean
  assignmentOptions?: {
    fornecedores: { id: string; nome: string }[]
    assistentes: { id: string; nome: string }[]
    allowTaxa: boolean
  }
}


export function ClosingFlow(props: ClosingFlowProps) {
  const { appointment, actor, scope, open, onOpenChange, onConfirmed } = props
  const layout = props.layout ?? (actor.role === 'profissional' ? 'sheet' : 'panel')
  const isManager = actor.role === 'gestor'
  const [selectedReturnDate, setSelectedReturnDate] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<ClosingReturnSuggestion | null>(null)
  const [scheduling, setScheduling] = useState(false)
  const isProfessional = actor.role === 'profissional'
  const [loadedProfessionals, setLoadedProfessionals] = useState<{ id: string; nome: string }[] | null>(null)
  const [assignmentError, setAssignmentError] = useState<string | null>(null)
  const loadAssignments = props.loadAssignmentOptions === true && isManager && !props.assignmentOptions
  const assignmentOptions = props.assignmentOptions ?? (loadAssignments && loadedProfessionals ? {
    fornecedores: loadedProfessionals, assistentes: loadedProfessionals, allowTaxa: true,
  } : undefined)
  const [method, setMethod] = useState<Method | null>(null)
  const [removed, setRemoved] = useState<Set<string>>(() => new Set())
  const [extra, setExtra] = useState<ClosingItem[]>([])
  const [addOpen, setAddOpen] = useState(false)
  const [addons, setAddons] = useState<{ id: string; nome: string; preco: number }[]>([])
  const [installments, setInstallments] = useState(false)
  const [charged, setCharged] = useState('')
  const [tipChoice, setTipChoice] = useState<TipChoice>('0')
  const [tip, setTip] = useState('')
  const [note, setNote] = useState('')
  const [rule, setRule] = useState('')
  const [rules, setRules] = useState<ClosingRule[] | null>(isManager ? null : [])
  const [ruleError, setRuleError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [supplierId, setSupplierId] = useState('')
  const [assistantId, setAssistantId] = useState('')
  const [assistantFee, setAssistantFee] = useState('')
  const [adjustmentsOpen, setAdjustmentsOpen] = useState(false)
  const [conflictPending, setConflictPending] = useState(false)
  const [preview, setPreview] = useState<{ key: string; value: ClosingPreview } | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewNonce, setPreviewNonce] = useState(0)

  useEffect(() => {
    if (!open || !isManager) return
    const abort = new AbortController()
    void getClosingRules(appointment.serviceId, abort.signal).then(options => {
      setRuleError(null)
      setRules(options)
      setRule(current => current || options[0]?.nome || '')
    }).catch(error => {
      if (abort.signal.aborted) return
      setRules([])
      setRuleError(error instanceof Error ? error.message : 'Não foi possível carregar as réguas.')
    })
    return () => abort.abort()
  }, [isManager, appointment.serviceId, open])

  const itens = useMemo(() => (appointment.itens ? [...appointment.itens, ...extra] : undefined), [appointment.itens, extra])
  const toggleItem = (id: string) => {
    if (extra.some(item => item.id === id)) {
      setExtra(prev => prev.filter(item => item.id !== id))
      return
    }
    setRemoved(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const tableTotal = itens
    ? itens.filter(item => item.tipo === 'servico' || !removed.has(item.id)).reduce((sum, item) => sum + item.valor, 0)
    : appointment.price
  const changedItems = itens !== undefined && (removed.size > 0 || extra.length > 0)
  const adicionalIds = itens && changedItems
    ? itens.filter(item => item.tipo === 'adicional' && !removed.has(item.id)).map(item => item.id)
    : undefined
  const availableAddons = addons.filter(addon => !itens?.some(item => item.id === addon.id))

  useEffect(() => {
    if (!open || !appointment.itens) return
    const abort = new AbortController()
    void getServiceAddons(appointment.serviceId, abort.signal).then(list => {
      if (!abort.signal.aborted) setAddons(list)
    }).catch(() => {})
    return () => abort.abort()
  }, [open, appointment.itens, appointment.serviceId])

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
      'anotacaoTecnica',
      'adicionalIds',
      'expectedPreviewVersion',
    ],
    send: async (payload, key, signal) => {
      try {
        return await submitClosing(payload as unknown as ClosingInput, key, signal)
      } catch (error) {
        // 409 PREVIEW_SUPERADA: nada foi gravado; busca a prévia nova antes de qualquer nova confirmação.
        if (error instanceof HttpError && error.kind === 'conflict') {
          setConflictPending(true)
          setPreview(null)
          setPreviewNonce(n => n + 1)
        }
        throw error
      }
    },
    onConfirmed: receipt => onConfirmed(receipt),
  })

  const isBusy = command.status === 'sending'
  const isUncertain = command.status === 'uncertain'
  const isPrepared = command.status === 'prepared'
  const needsRecovery = isUncertain || isPrepared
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

  const returnProfessionalId = appointment.professional?.id ?? actor.profissionalId ?? null
  useEffect(() => {
    if (!isConfirmed || !appointment.clienteId || !returnProfessionalId) return
    const abort = new AbortController()
    void getReturnSuggestion(appointment.clienteId, returnProfessionalId, abort.signal).then(value => {
      if (!abort.signal.aborted) setSuggestion(value)
    }).catch(() => {})
    return () => abort.abort()
  }, [isConfirmed, appointment.clienteId, returnProfessionalId])
  const returnKey = useId().replace(/[^A-Za-z0-9]/g, '')
  const closeResult = async () => {
    if (!selectedReturnDate || !suggestion || !appointment.clienteId) {
      onOpenChange(false)
      return
    }
    setScheduling(true)
    try {
      await scheduleReturn(
        { profissionalId: suggestion.profissionalId, servicoId: suggestion.servicoId, clienteId: appointment.clienteId, dataHora: selectedReturnDate },
        `retorno-${appointment.id}-${returnKey}`,
      )
      toast('Retorno agendado')
      onOpenChange(false)
    } catch {
      toast('Não foi possível agendar o retorno. Escolha outro horário ou agende pela agenda.')
    } finally {
      setScheduling(false)
    }
  }

  const locked = isBusy || needsRecovery || isConfirmed
  const pendingInput = command.intent && ['prepared', 'sending', 'uncertain'].includes(command.intent.state)
    ? command.intent.payload as unknown as Partial<ClosingInput>
    : null
  const payment = methodToPayment(method, installments)
  const shownMethod = pendingInput ? paymentToMethod(pendingInput.formaPagamento) : method
  const shownInstallments = pendingInput ? pendingInput.formaPagamento === 'credito_parcelado' : installments
  const shownRule = pendingInput?.reguaNome ?? rule
  const shownCharged = pendingInput ? (pendingInput.valorCobrado === undefined ? '' : String(pendingInput.valorCobrado)) : charged
  const shownTip = pendingInput ? (pendingInput.valorGorjeta === undefined ? '' : String(pendingInput.valorGorjeta)) : tip
  const shownSupplierId = pendingInput?.fornecedorPrincipalId ?? supplierId
  const shownAssistantId = pendingInput?.assistenteId ?? assistantId
  const shownAssistantFee = pendingInput ? (pendingInput.taxaAssistente === undefined ? '' : String(pendingInput.taxaAssistente)) : assistantFee
  const shownNote = pendingInput?.anotacaoTecnica ?? note
  const chargedAmount = useMemo(() => moneyField(charged), [charged])
  const tipAmount = useMemo(() => moneyField(tip), [tip])
  const assistantFeeAmount = useMemo(() => moneyField(assistantFee), [assistantFee])
  const optionalAssignmentsAllowed = Boolean(assignmentOptions && (assignmentOptions.fornecedores.length || assignmentOptions.assistentes.length || assignmentOptions.allowTaxa))
  const amountsInvalid = Number.isNaN(chargedAmount) || Number.isNaN(tipAmount) ||
    Boolean(assignmentOptions?.allowTaxa && assistantFee.trim() && Number.isNaN(assistantFeeAmount))

  // Mesmo corpo do comando, sem anotação: a prévia não depende do texto livre.
  const buildBase = (formaPagamento: string): ClosingPreviewInput | null => {
    if (amountsInvalid) return null
    const input: ClosingPreviewInput = { agendamentoId: appointment.id, formaPagamento }
    if (isManager && rule) input.reguaNome = rule
    if (adicionalIds) input.adicionalIds = adicionalIds
    if (chargedAmount !== undefined) input.valorCobrado = chargedAmount
    if (tipAmount !== undefined) input.valorGorjeta = tipAmount
    if (optionalAssignmentsAllowed && supplierId) input.fornecedorPrincipalId = supplierId
    if (optionalAssignmentsAllowed && assistantId) input.assistenteId = assistantId
    if (assignmentOptions?.allowTaxa && assistantFee.trim() && assistantFeeAmount !== undefined) {
      input.taxaAssistente = assistantFeeAmount
    }
    return input
  }

  // Antes de escolher a forma, a prévia usa Pix só para mostrar valores; trocar a forma busca outra.
  const previewInput = buildBase(payment ?? 'pix')
  const previewKey = previewInput ? JSON.stringify(previewInput) : null
  const previewReady = open && Boolean(scope) && command.hydrated && !locked && previewKey !== null &&
    rules !== null && !assignmentsUnavailable
  const freshPreview = preview && preview.key === previewKey ? preview.value : null

  useEffect(() => {
    if (!previewReady || !previewKey) return
    const abort = new AbortController()
    const timer = window.setTimeout(() => {
      setPreviewLoading(true)
      setPreviewError(null)
      void getClosingPreview(JSON.parse(previewKey) as ClosingPreviewInput, abort.signal).then(value => {
        if (!abort.signal.aborted) {
          setConflictPending(false)
          setPreview({ key: previewKey, value })
        }
      }).catch(error => {
        if (abort.signal.aborted) return
        setPreview(null)
        setPreviewError(error instanceof Error && error.message ? error.message : 'Não foi possível calcular a prévia no servidor.')
      }).finally(() => {
        if (!abort.signal.aborted) setPreviewLoading(false)
      })
    }, PREVIEW_DELAY_MS)
    return () => {
      window.clearTimeout(timer)
      abort.abort()
    }
  }, [previewReady, previewKey, previewNonce])

  const execute = () => {
    setFieldError(null)
    if (assignmentsUnavailable) return
    if (!scope) {
      setFieldError('Carregue sua sessão para fechar este atendimento.')
      return
    }
    if (!payment) {
      setFieldError('Escolha a forma de pagamento.')
      return
    }
    if (assignmentOptions?.allowTaxa && assistantFee.trim() && Number.isNaN(assistantFeeAmount)) {
      setAdjustmentsOpen(true)
      setFieldError('Informe uma taxa de assistência válida.')
      return
    }
    const input: ClosingInput | null = buildBase(payment)
    if (!input) {
      setAdjustmentsOpen(true)
      setFieldError('Informe um valor monetário válido.')
      return
    }
    if (isProfessional && note.trim()) input.anotacaoTecnica = note.trim()
    if (freshPreview && previewKey === JSON.stringify(buildBase(payment))) {
      input.expectedPreviewVersion = freshPreview.previewVersion
    }
    void command.execute(input as unknown as CommandPayload)
  }

  const conflict = command.error instanceof HttpError && command.error.kind === 'conflict' && !needsRecovery
  const failed = !conflict && !needsRecovery && command.status !== 'confirmed' && command.error !== null
  const professionalNames = new Map<string, string>()
  for (const p of [...(assignmentOptions?.fornecedores ?? []), ...(assignmentOptions?.assistentes ?? [])]) professionalNames.set(p.id, p.nome)
  if (appointment.professional) professionalNames.set(appointment.professional.id, appointment.professional.nome)
  const meId = isProfessional ? actor.profissionalId ?? null : appointment.professional?.id ?? null

  const confirmLabel = isBusy
    ? 'Fechando…'
    : failed
      ? 'Tentar de novo'
      : freshPreview ? `Confirmar ${formatBRL(freshPreview.valorTotal)}` : 'Confirmar fechamento'

  const formFooter = isConfirmed || isUncertain ? null : (
    <div className="flex items-center gap-3">
      <div className="shrink-0">
        <small className="block text-meta text-ink-2">Total</small>
        <Money value={freshPreview?.valorTotal ?? null} className="text-[26px] text-ink" />
      </div>
      <button
        type="button"
        onClick={execute}
        disabled={!command.hydrated || !scope || isBusy || needsRecovery || assignmentsUnavailable || !payment}
        aria-busy={isBusy}
        className={cn(
          'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-action-coral px-5 text-title-sm font-semibold text-white transition-[transform,background-color] duration-200 ease-standard hover:bg-action-coral-h active:scale-[.98] disabled:opacity-45 motion-reduce:transition-none',
          focusRing,
        )}
      >
        {isBusy ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : failed ? <RefreshCwIcon className="size-4" aria-hidden="true" /> : null}
        {confirmLabel}
      </button>
    </div>
  )

  const chosen = selectedReturnDate ? formatReturnOption(selectedReturnDate) : null
  const closeLabel = chosen
    ? `Agendar ${chosen.date} e voltar`
    : layout === 'sheet'
      ? 'Voltar para o Hoje'
      : 'Fechar painel'
  const resultFooter = isUncertain ? (
    <button
      type="button"
      onClick={() => void command.retry()}
      className={cn('inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-title-sm font-semibold text-white', focusRing)}
    >
      <RefreshCwIcon className="size-4" aria-hidden="true" />Verificar agora
    </button>
  ) : isConfirmed ? (
    <button
      type="button"
      onClick={() => void closeResult()}
      disabled={scheduling}
      className={cn(
        'inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 disabled:opacity-60 text-title-sm font-semibold transition-colors',
        selectedReturnDate
          ? 'bg-purple text-white hover:bg-purple-d'
          : 'bg-tile-2 text-ink hover:bg-ink/10',
        focusRing,
      )}
    >
      {closeLabel}
    </button>
  ) : null

  const body = isConfirmed || isUncertain ? (
    <ClosingResult
      appointment={appointment}
      role={actor.role}
      receipt={command.receipt}
      sentPayment={(command.intent?.payload as Partial<ClosingInput> | undefined)?.formaPagamento}
      refreshFailed={command.refreshError !== null}
      suggestion={suggestion}
      selectedReturn={selectedReturnDate}
      onSelectReturn={setSelectedReturnDate}
    />
  ) : (
    <div className="flex flex-col pb-2">
      {layout === 'sheet' && !isConfirmed && !isUncertain ? (
        <div className="flex min-w-0 items-center justify-between gap-2 pb-3 -mt-1">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Voltar"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-tile text-ink shadow-lift ring-1 ring-inset ring-ink/7 transition-transform active:scale-95"
          >
            <ChevronLeftIcon className="size-5" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <b className="block truncate text-title font-bold text-ink">Fechar comanda</b>
            <span className="block truncate text-label text-ink-2">{[appointment.client, appointment.time].filter(Boolean).join(' · ')}</span>
          </div>
          <span className="shrink-0"><Avatar nome={appointment.client} tamanho={40} /></span>
        </div>
      ) : null}
      {conflict ? (
        <Banner tone="warn" title="Os valores mudaram no servidor">
          Os valores ou regras mudaram no servidor. Confira o novo total antes de confirmar o fechamento.
        </Banner>
      ) : null}
      {failed ? (
        <Banner tone="error" title="Não foi gravado">
          Nada foi registrado nem dividido. {command.error?.message ? `${command.error.message} ` : ''}Pode tentar de novo.
        </Banner>
      ) : null}
      {isPrepared ? (
        <Banner tone="warn" title="Há um fechamento preparado">
          Ele ainda não foi enviado. Continue com os dados e a chave salvos, sem iniciar outro.
          <button type="button" onClick={() => void command.retry()} className={cn('mt-2 block min-h-11 rounded-full bg-ink px-4 text-body-sm font-semibold text-white', focusRing)}>Continuar envio</button>
        </Banner>
      ) : null}

      {layout === 'sheet' || (itens && availableAddons.length > 0 && !locked) ? <SectionTitle
        title="Itens"
        action={itens && availableAddons.length > 0 && !locked ? (
          <button
            type="button"
            aria-expanded={addOpen}
            onClick={() => setAddOpen(o => !o)}
            className="text-label font-semibold text-purple-d hover:underline"
          >
            + Adicionar
          </button>
        ) : null}
      /> : null}
      {addOpen && availableAddons.length > 0 ? (
        <ul aria-label="Adicionais disponíveis" className="mb-2 overflow-hidden rounded-tile bg-tile shadow-lift ring-1 ring-inset ring-ink/7">
          {availableAddons.map((addon, index) => (
            <li key={addon.id} className={index ? 'border-t border-hair' : ''}>
              <button
                type="button"
                onClick={() => {
                  setExtra(prev => [...prev, { id: addon.id, nome: addon.nome, tipo: 'adicional', valor: addon.preco }])
                  setAddOpen(false)
                }}
                className={cn('flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-body-lg', focusRing)}
              >
                <span className="font-medium text-ink">{addon.nome}</span>
                <span className="font-semibold tabular-nums text-ink">{formatBRL(addon.preco)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className={cn('overflow-hidden rounded-tile bg-tile shadow-lift ring-1 ring-inset ring-ink/7', layout === 'panel' ? 'mt-1' : '')}>
        {itens ? (
          itens.map((item, index) => {
            const on = item.tipo === 'servico' || !removed.has(item.id)
            return (
              <div key={item.id} className={cn('flex items-center justify-between gap-3 px-4 py-3 text-body-lg', index ? 'border-t border-hair' : '', on ? '' : 'opacity-50')}>
                <div className="flex min-w-0 items-center gap-2.5">
                  {layout === 'sheet' ? (
                    <span className="grid size-8.5 place-items-center rounded-full bg-tile-2 text-ink-2">
                      {item.tipo === 'servico'
                        ? <ScissorsIcon className="size-[17px] shrink-0" aria-hidden="true" />
                        : <SparklesIcon className="size-[17px] shrink-0" aria-hidden="true" />}
                    </span>
                  ) : null}
                  <div className="min-w-0">
                    <b className={cn('block truncate text-ink', layout === 'sheet' ? 'font-bold' : 'font-medium')}>{item.nome}</b>
                    {layout === 'sheet' ? <span className="block text-meta text-ink-2">{item.tipo === 'servico' ? 'Serviço' : 'Adicional'}</span> : null}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="shrink-0 whitespace-nowrap font-bold tabular-nums text-ink">{formatBRL(item.valor)}</span>
                  {item.tipo === 'adicional' ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={item.nome}
                      disabled={locked}
                      onClick={() => toggleItem(item.id)}
                      className={cn(
                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out disabled:opacity-50',
                        on ? 'bg-purple' : 'bg-ink/14',
                        focusRing,
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn('pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-lift ring-0 transition duration-200 ease-in-out', on ? 'translate-x-5' : 'translate-x-0')}
                      />
                    </button>
                  ) : null}
                </div>
              </div>
            )
          })
        ) : (
          <>
            {layout === 'panel' ? (
              <div className="flex items-center justify-between gap-3 px-4 py-3 text-body-lg">
                <span className="font-medium text-ink">{appointment.service}</span>
                <span className="font-semibold tabular-nums text-ink">{formatBRL(appointment.price)}</span>
              </div>
            ) : (
              <ItemRow icon={<ScissorsIcon className="size-[17px]" aria-hidden="true" />} name={appointment.service} kind="Serviço" />
            )}
            {appointment.additions.map(addition => (
              layout === 'panel' ? (
                <div key={addition} className="flex items-center justify-between gap-3 border-t border-hair px-4 py-3 text-body-lg">
                  <span className="font-medium text-ink">{addition}</span>
                </div>
              ) : (
                <ItemRow key={addition} icon={<SparklesIcon className="size-[17px]" aria-hidden="true" />} name={addition} kind="Adicional" />
              )
            ))}
          </>
        )}
        {layout === 'sheet' ? (
          <div className="flex items-center justify-between gap-3 border-t border-hair px-4 py-3 text-body">
            <span className="text-ink-2">Valor de tabela</span>
            <span className="font-semibold tabular-nums text-ink">{formatBRL(tableTotal)}</span>
          </div>
        ) : null}
      </div>

      {isProfessional ? (
        <>
          <SectionTitle
            title="Gorjeta"
            hint={appointment.professional ? `100% para ${firstName(appointment.professional.nome)}` : undefined}
          />
          <Segmented
            label="Gorjeta"
            options={TIP_OPTIONS}
            value={pendingInput ? tipChoiceFor(shownTip) : tipChoice}
            onChange={choice => {
              if (locked) return
              setTipChoice(choice)
              if (choice !== 'outro') setTip(choice === '0' ? '' : choice)
            }}
          />
          {(pendingInput ? tipChoiceFor(shownTip) : tipChoice) === 'outro' ? (
            <MoneyField label="Gorjeta (R$)" value={shownTip} onChange={setTip} disabled={locked} className="mt-3" />
          ) : null}
        </>
      ) : null}

      <SectionTitle title="Pagamento" hint={layout === 'sheet' ? 'uma forma por comanda' : 'uma forma'} />
      <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2.5">
        {METHODS.map(option => {
          const Icon = option.icon
          const selected = shownMethod === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={locked}
              onClick={() => setMethod(option.id)}
              className={cn(
                'relative flex flex-col items-start justify-between gap-2 rounded-[22px] bg-tile text-left shadow-lift ring-1 ring-inset transition-[box-shadow,transform] duration-200 ease-standard active:scale-[.98] disabled:active:scale-100 motion-reduce:transition-none',
                layout === 'panel' ? 'min-h-[72px] p-3' : 'min-h-[86px] p-3.5',
                selected ? 'ring-2 ring-purple' : 'ring-ink/7',
                focusRing,
              )}
            >
              <span className={cn('grid place-items-center rounded-full border border-ink/14 text-ink-2', layout === 'panel' ? 'size-8.5 [&_svg]:size-[16px]' : 'size-10 [&_svg]:size-[18px]')}>
                <Icon aria-hidden="true" />
              </span>
              <span>
                <b className="block text-button font-semibold text-ink">{option.label}</b>
                {layout === 'sheet' ? <span className="block text-meta text-ink-2">{option.hint}</span> : null}
              </span>
              {selected ? (
                <span className="absolute top-3 right-3 grid size-5 place-items-center rounded-full bg-purple text-white">
                  <CheckIcon className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      {shownMethod === 'credito' ? (
        <Segmented
          className="mt-2.5"
          label="Crédito"
          options={[{ id: 'vista', label: 'À vista' }, { id: 'parcelado', label: 'Parcelado' }]}
          value={shownInstallments ? 'parcelado' : 'vista'}
          onChange={value => { if (!locked) setInstallments(value === 'parcelado') }}
        />
      ) : null}

      {isProfessional ? (
        <>
          <SectionTitle title="Para a próxima vez" hint="opcional · só a equipe vê" />
          <label htmlFor={`closing-note-${appointment.id}`} className="sr-only">Para a próxima vez</label>
          <textarea
            id={`closing-note-${appointment.id}`}
            rows={2}
            maxLength={4000}
            value={shownNote}
            disabled={locked}
            onChange={event => setNote(event.target.value)}
            placeholder="Ex.: fórmula 7.1 + 20 vol, 35 min de pausa · franja mais curta"
            className={cn('w-full resize-none rounded-[20px] bg-tile px-4 py-3 text-body-lg text-ink shadow-lift ring-1 ring-inset ring-ink/7 placeholder:text-ink-3', focusRing)}
          />
          <p className="mx-0.5 mt-1.5 text-label text-ink-2">Aparece no cartão da próxima visita de {firstName(appointment.client)}, para quem for atender.</p>
        </>
      ) : null}

      {actor.role !== 'recepcionista' ? (
        <>
          <SectionTitle title={isManager ? 'Divisão' : 'Você recebe'} hint="prévia do servidor" />
          <PreviewView
            role={actor.role}
            preview={freshPreview}
            loading={previewLoading || (previewReady && !freshPreview && !previewError)}
            error={previewError}
            invalid={amountsInvalid}
            onRetry={() => setPreviewNonce(n => n + 1)}
            names={professionalNames}
            meId={meId}
          />
        </>
      ) : previewError ? (
        <p role="status" className="mt-3 text-label text-ink-2">Não foi possível calcular o total no servidor. O fechamento usa o valor da comanda.</p>
      ) : null}

      {!isProfessional ? (
        <details
          open={adjustmentsOpen || Boolean(pendingInput && (pendingInput.valorCobrado !== undefined || pendingInput.valorGorjeta !== undefined || pendingInput.assistenteId || pendingInput.fornecedorPrincipalId))}
          onToggle={event => setAdjustmentsOpen((event.currentTarget as HTMLDetailsElement).open)}
          className="mt-3 rounded-tile bg-tile-2 px-4 py-1"
        >
          <summary className={cn('flex min-h-11 cursor-pointer items-center text-body font-semibold text-ink', focusRing)}>
            {isManager ? 'Gorjeta, desconto e divisão' : 'Gorjeta'}
          </summary>
          <div className="flex flex-col gap-3 pb-3">
            <MoneyField label="Gorjeta (R$)" value={shownTip} onChange={setTip} disabled={locked} />
            {isManager ? (
              <>
                <MoneyField label="Valor cobrado (R$)" value={shownCharged} onChange={setCharged} disabled={locked} hint="Em branco cobra o valor de tabela." />
                {rules && rules.length > 0 ? (
                  <SelectField label="Régua de comissão" value={shownRule} options={rules.map(r => ({ id: r.nome, nome: r.nome }))} onChange={setRule} disabled={locked} placeholder={false} />
                ) : null}
                {optionalAssignmentsAllowed ? (
                  <>
                    {assignmentOptions!.fornecedores.length > 0 ? <SelectField label="Fornecedor principal" value={shownSupplierId} options={assignmentOptions!.fornecedores} onChange={setSupplierId} disabled={locked} /> : null}
                    {assignmentOptions!.assistentes.length > 0 ? <SelectField label="Assistente" value={shownAssistantId} options={assignmentOptions!.assistentes} onChange={setAssistantId} disabled={locked} /> : null}
                    {assignmentOptions!.allowTaxa ? <MoneyField label="Taxa de assistência (R$)" value={shownAssistantFee} onChange={setAssistantFee} disabled={locked} /> : null}
                  </>
                ) : null}
              </>
            ) : null}
          </div>
        </details>
      ) : null}
      {ruleError ? <p role="status" className="mt-2 text-label text-amber">{ruleError}</p> : null}
      {assignmentsUnavailable ? (assignmentError ? (
        <div role="alert" className="mt-3 text-body-sm text-red">
          <p>{assignmentError}</p>
          <button type="button" onClick={() => setAssignmentError(null)} className={cn('mt-2 min-h-11 rounded-full bg-tile-2 px-4 font-semibold text-ink', focusRing)}>Recarregar profissionais</button>
        </div>
      ) : <p role="status" className="mt-3 text-body-sm text-ink-2">Carregando fornecedor e assistente…</p>) : null}

      {fieldError ? <p role="alert" className="mt-3 text-body-sm text-red">{fieldError}</p> : null}
    </div>
  )

  const title = isConfirmed ? 'Comanda fechada' : isUncertain ? 'Não sabemos se gravou' : 'Fechar comanda'
  const description = isProfessional && layout === 'sheet'
    ? [appointment.client, appointment.time].filter(Boolean).join(' · ')
    : `${appointment.client} · ${appointment.professional && layout === 'panel' ? appointment.professional.nome : appointment.service}`

  if (layout === 'sheet') {
    return (
      <Sheet3
        open={open}
        onOpenChange={onOpenChange}
        title={title}
        hideTitle={isConfirmed || isUncertain || (layout === 'sheet' && !isManager)}
        description={isConfirmed || isUncertain || (layout === 'sheet' && !isManager) ? undefined : description}
        footer={formFooter ?? resultFooter}
        dismissible={!isBusy}
        className="top-2"
      >
        {body}
      </Sheet3>
    )
  }
  return (
    <SidePanel
      open={open}
      onOpenChange={next => { if (!isBusy) onOpenChange(next) }}
      title={title}
      description={description}
      footer={formFooter ?? resultFooter}
    >
      {body}
    </SidePanel>
  )
}
