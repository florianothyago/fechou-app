'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { formatBRL } from '@/components/v3'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandPayload, CommandScope } from '@/features/shared/commands/command-intent'
import { HttpError } from '@/features/shared/http/http-error'
import { getClosingPreview, getClosingProfessionals, getClosingRules, getReturnSuggestion, getServiceAddons, scheduleReturn, submitClosing } from '../api/fechamento-client'
import {
  moneyField,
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
import {
  PREVIEW_DELAY_MS, methodToPayment, paymentToMethod, type Method, type TipChoice,
} from '../model/fechamento-opcoes'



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

/**
 * Estado e comandos do fechamento (UI-FUND-04 D1): saiu de `screens/fluxo-fechamento.tsx` só por movimento.
 * A tela recebe tudo por este retorno; a recuperação do comando (`command-intent`) continua aqui dentro.
 */
export function useFechamento(props: ClosingFlowProps) {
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
  const [addonsError, setAddonsError] = useState(false)
  const [addonsAttempt, setAddonsAttempt] = useState(0)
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
      if (abort.signal.aborted) return
      setAddonsError(false)
      setAddons(list)
    }).catch(() => {
      if (!abort.signal.aborted) setAddonsError(true)
    })
    return () => abort.abort()
  }, [open, appointment.itens, appointment.serviceId, addonsAttempt])
  const retryAddons = () => {
    setAddonsError(false)
    setAddonsAttempt(n => n + 1)
  }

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

  return {
    addOpen, addonsError, adjustmentsOpen, amountsInvalid, assignmentError, assignmentOptions, assignmentsUnavailable, availableAddons, closeResult, command, confirmLabel, conflict, execute, failed, fieldError, freshPreview, isBusy, isConfirmed, isManager, isPrepared, isProfessional, isUncertain, itens, layout, locked, meId, needsRecovery, note, optionalAssignmentsAllowed, payment, pendingInput, preview, previewError, previewLoading, previewReady, professionalNames, removed, retryAddons, ruleError, rules, scheduling, selectedReturnDate, setAddOpen, setAdjustmentsOpen, setAssignmentError, setAssistantFee, setAssistantId, setCharged, setExtra, setInstallments, setMethod, setNote, setPreviewNonce, setRule, setSelectedReturnDate, setSupplierId, setTip, setTipChoice, shownAssistantFee, shownAssistantId, shownCharged, shownInstallments, shownMethod, shownNote, shownRule, shownSupplierId, shownTip, suggestion, tableTotal, tipChoice, toggleItem,
  }
}
