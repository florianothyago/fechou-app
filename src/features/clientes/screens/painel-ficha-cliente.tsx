import * as React from 'react'
import {
  Phone,
  MessageCircle,
  AlertTriangle,
  Sparkles,
  User,
  Mail,
  Clock,
  Check,
  X,
} from 'lucide-react'
import { SidePanel, PillTag } from '@/components/v3'
import { useFichaCliente, useMutacoesCliente } from '../hooks/use-customers'
import { formatarTelefone, formatarUltimaVisita, formatarReais } from '../model/customers-model'

export interface PainelFichaClienteProps {
  salaoId: string
  clienteId: string
  papel: string
  onFechar: () => void
  onMandarMensagem?: (cliente: { id: string; nome: string; telefone: string }) => void
}

export function PainelFichaCliente({
  salaoId,
  clienteId,
  papel,
  onFechar,
  onMandarMensagem,
}: PainelFichaClienteProps) {
  const { ficha, consulta } = useFichaCliente(salaoId, clienteId)
  const [novoCuidadoTexto, setNovoCuidadoTexto] = React.useState('')
  const [consentimentoAceito, setConsentimentoAceito] = React.useState(false)
  const [mostrarFormCuidado, setMostrarFormCuidado] = React.useState(false)
  const { adicionarCuidado } = useMutacoesCliente(salaoId)

  if (consulta.isLoading) {
    return (
      <SidePanel open onOpenChange={(open) => !open && onFechar()} title="Ficha da cliente">
        <div className="flex h-64 items-center justify-center">
          <p className="text-sm text-ink-3">Carregando dados da cliente...</p>
        </div>
      </SidePanel>
    )
  }

  if (!ficha) {
    return (
      <SidePanel open onOpenChange={(open) => !open && onFechar()} title="Ficha da cliente">
        <div className="p-4 text-center">
          <p className="text-sm text-bad">Não foi possível carregar a ficha da cliente.</p>
        </div>
      </SidePanel>
    )
  }

  const isGestora = papel === 'gestor'
  const inicial = ficha.nome.charAt(0).toUpperCase()
  const stSumida = ficha.ritmo === 'passou'
  const stBreve = ficha.ritmo === 'perto'

  const handleSalvarCuidado = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!novoCuidadoTexto.trim() || !consentimentoAceito) return
    await adicionarCuidado.mutateAsync({
      clienteId: ficha.id,
      input: {
        tipo: 'sensibilidade',
        texto: novoCuidadoTexto.trim(),
        consentimento: { origem: 'balcao' },
      },
    })
    setNovoCuidadoTexto('')
    setConsentimentoAceito(false)
    setMostrarFormCuidado(false)
  }

  return (
    <SidePanel
      open
      onOpenChange={(open) => !open && onFechar()}
      title="Ficha da cliente"
      className="max-w-[480px]"
    >
      <div className="space-y-5 pb-8">
        {/* Cabeçalho de Perfil */}
        <div className="flex items-center gap-3.5">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-purple/10 text-xl font-bold text-purple-dark">
            {inicial}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold text-ink">{ficha.nome}</h2>
            <div className="text-xs text-ink-3">
              {formatarTelefone(ficha.telefone)} · {ficha.visitas} visita{ficha.visitas !== 1 ? 's' : ''}
              {isGestora && ficha.totalGasto !== undefined ? ` · ${formatarReais(ficha.totalGasto)} no total` : ''}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {stSumida && <PillTag tone="warn" icon={<Clock className="size-3" />}>Para chamar</PillTag>}
              {stBreve && <PillTag tone="neutral">Volta em breve</PillTag>}
              {ficha.ritmo === 'em_dia' && <PillTag tone="ok" icon={<Check className="size-3" />}>Em dia</PillTag>}
              {ficha.ritmo === 'novo' && <PillTag tone="info" icon={<Sparkles className="size-3" />}>Nova</PillTag>}
              {ficha.faltasRecentes > 0 && (
                <PillTag tone="warn">{ficha.faltasRecentes} falta{ficha.faltasRecentes > 1 ? 's' : ''}</PillTag>
              )}
              {ficha.optOutComunicacao && (
                <PillTag tone="bad" icon={<X className="size-3" />}>Não quer mensagens</PillTag>
              )}
            </div>
          </div>
        </div>

        {/* Ritmo de Visitas */}
        <div className="rounded-2xl border border-line bg-surface-subtle p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink-2">Ritmo de visitas</span>
            <span className="text-ink-3">média de {ficha.cicloDias} dias</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className={`h-full rounded-full ${stSumida ? 'bg-amber' : 'bg-purple'}`}
              style={{
                width: `${Math.min(100, Math.round((ficha.visitas > 0 ? ficha.cicloDias : 0) / ficha.cicloDias * 100))}%`,
              }}
            />
          </div>
          <div className="mt-2 text-xs text-ink-3">
            Última visita {formatarUltimaVisita(ficha.ultimaVisita)}
            {stSumida ? ' · passou do tempo esperado' : ficha.proximo ? ` · próxima: ${ficha.proximo.data.slice(0, 10)}` : ''}
          </div>
        </div>

        {/* Perfil & Origem */}
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">Perfil</h3>
          <div className="rounded-2xl border border-line bg-surface divide-y divide-line text-xs">
            <div className="flex items-center gap-3 p-3">
              <User className="size-4 text-ink-3" />
              <span className="font-medium text-ink">Aniversário</span>
              <span className="ml-auto text-ink-3">
                {ficha.aniversario ? `${String(ficha.aniversario.dia).padStart(2, '0')}/${String(ficha.aniversario.mes).padStart(2, '0')}` : 'Não informado'}
              </span>
            </div>
            <div className="flex items-center gap-3 p-3">
              <Mail className="size-4 text-ink-3" />
              <span className="font-medium text-ink">E-mail</span>
              <span className="ml-auto text-ink-3">{ficha.email || 'Não informado'}</span>
            </div>
            <div className="flex items-center gap-3 p-3">
              <Sparkles className="size-4 text-ink-3" />
              <span className="font-medium text-ink">Como conheceu</span>
              <span className="ml-auto text-ink-3">{ficha.origem || 'Não informado'}</span>
            </div>
          </div>
        </div>

        {/* Cuidados (Saúde / Alergias) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">
              Cuidados <span className="font-normal lowercase text-ink-4">(dado de saúde)</span>
            </h3>
            {!mostrarFormCuidado && (
              <button
                type="button"
                onClick={() => setMostrarFormCuidado(true)}
                className="text-xs font-medium text-purple-dark hover:underline"
              >
                + Adicionar cuidado
              </button>
            )}
          </div>

          {mostrarFormCuidado && (
            <form onSubmit={handleSalvarCuidado} className="rounded-2xl border border-purple/30 bg-purple/5 p-3.5 space-y-3">
              <div className="text-xs font-semibold text-purple-dark">Registrar cuidado ou alergia</div>
              <input
                type="text"
                placeholder="Ex: Alergia a amônia, couro cabeludo sensível"
                value={novoCuidadoTexto}
                onChange={(e) => setNovoCuidadoTexto(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs outline-none focus:border-purple"
                required
              />
              <label className="flex items-start gap-2 text-micro text-ink-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentimentoAceito}
                  onChange={(e) => setConsentimentoAceito(e.target.checked)}
                  className="mt-0.5 rounded border-line text-purple focus:ring-0"
                  required
                />
                <span>A cliente autorizou o registro deste dado de saúde conforme a política de privacidade (LGPD).</span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMostrarFormCuidado(false)}
                  className="rounded-xl px-2.5 py-1 text-xs text-ink-3 hover:bg-surface"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!novoCuidadoTexto.trim() || !consentimentoAceito || adicionarCuidado.isPending}
                  className="rounded-xl bg-purple px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                >
                  {adicionarCuidado.isPending ? 'Salvando...' : 'Salvar cuidado'}
                </button>
              </div>
            </form>
          )}

          {ficha.cuidados.length > 0 ? (
            <div className="space-y-2">
              {ficha.cuidados.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5 rounded-2xl border border-amber/30 bg-amber/5 p-3 text-xs text-amber-900">
                  <AlertTriangle className="size-4 shrink-0 text-amber mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.texto}</p>
                    <p className="text-micro text-amber-800/80 mt-0.5">
                      Autorizado pela cliente ({c.consentimentoOrigem === 'link' ? 'página de agendamento' : 'balcão'})
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line p-3 text-center text-xs text-ink-3">
              Nenhum cuidado de saúde registrado
            </div>
          )}
        </div>

        {/* Últimas Visitas */}
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-3">Histórico de Atendimentos</h3>
          {ficha.historico.length > 0 ? (
            <div className="rounded-2xl border border-line bg-surface divide-y divide-line text-xs">
              {ficha.historico.slice(0, 5).map((a) => (
                <div key={a.agendamentoId} className="flex items-center justify-between p-3">
                  <div>
                    <p className="font-semibold text-ink">{a.servico.nome}</p>
                    <p className="text-micro text-ink-3">
                      com {a.profissional.nome} · {formatarUltimaVisita(a.data.slice(0, 10))}
                    </p>
                  </div>
                  {isGestora && a.valor !== undefined && (
                    <span className="font-medium text-ink">{formatarReais(a.valor)}</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-surface p-3 text-center text-xs text-ink-3">
              Nenhum atendimento finalizado ainda
            </div>
          )}
        </div>

        {/* Ações de Rodapé */}
        <div className="sticky bottom-0 -mx-6 -mb-8 border-t border-line bg-surface/90 p-4 backdrop-blur-md flex items-center gap-3">
          {onMandarMensagem && (
            <button
              type="button"
              disabled={ficha.optOutComunicacao || !ficha.telefone}
              onClick={() => onMandarMensagem({ id: ficha.id, nome: ficha.nome, telefone: ficha.telefone })}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-purple px-4 py-2.5 text-xs font-medium text-white shadow-sm hover:bg-purple-dark disabled:opacity-50"
            >
              <MessageCircle className="size-4" />
              {ficha.optOutComunicacao ? 'Não quer mensagens' : !ficha.telefone ? 'Sem WhatsApp' : 'Mandar mensagem'}
            </button>
          )}
        </div>
      </div>
    </SidePanel>
  )
}
