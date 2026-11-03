'use client'

import * as React from 'react'
import { CheckIcon, DiamondIcon } from 'lucide-react'
import { toast } from 'sonner'

import { ReadStateView, SidePanel, Tile, formatBRL, splitMoney } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { juntarLeituras } from '@/features/configuracoes/components/juntar-leituras'
import { cn } from '@/lib/utils'
import {
  explicarRecusaDoEstorno,
  explicarRecusaDoRepasse,
  rotuloVinculo,
  textoDaRegra,
  tipoDoMovimento,
  quandoCivil,
  valorDoExtrato,
  type Movimento,
  type RegraRepasse,
  type RepasseDaProfissional,
  type Saldos,
} from './repasses-contract'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import {
  useEstornar,
  useExtrato,
  useRegistrarRepasse,
  useRepasses,
  useSaldos,
} from './use-repasses'

interface Linha extends RepasseDaProfissional {
  vinculo: string | null
}

type Painel = { tipo: 'pagar'; linha: Linha } | { tipo: 'extrato'; linha: Linha } | null

const valorDoCampo = (n: number) => (n <= 0 ? '' : n.toFixed(2).replace('.', ','))

const lerValor = (txt: string): number | null => {
  const limpo = txt.replace(/\s+/g, '').replace(/\./g, '').replace(',', '.')
  const n = Number(limpo)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

const diaHoraNoFuso = (iso: string, fuso: string | null): string => {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: fuso ?? 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 16).replace('T', ' ')
  }
}

const botaoRoxo = cn(
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-purple-d px-4 text-[13.5px] font-semibold text-white shadow-lift transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
  focusRing,
)

const botaoSuave = cn('inline-flex min-h-10 items-center justify-center rounded-full bg-tile-2 px-4 text-[13.5px] font-semibold text-ink', focusRing)

const juntar = (repasses: RepasseDaProfissional[], saldos: Saldos): Linha[] =>
  repasses.map((r) => ({ ...r, vinculo: saldos.profissionais.find((s) => s.profissionalId === r.profissional.id)?.tipoVinculo ?? null }))

/** Tabela do lab `desk-27`: a pagar, vínculo, próximo repasse e regra; "Pagar" abre o painel da profissional. */
function TabelaDeRepasses({ linhas, onPagar, onExtrato }: { linhas: Linha[]; onPagar: (l: Linha) => void; onExtrato: (l: Linha) => void }) {
  return (
    <Tile className="p-0 overflow-hidden">
      <table className="w-full text-[13.5px]">
        <caption className="sr-only">Repasses por profissional</caption>
        <thead>
          <tr className="border-b border-ink/8 text-left text-[11px] font-semibold tracking-[.06em] text-ink-3 uppercase">
            <th scope="col" className="px-4 py-3">Profissional</th>
            <th scope="col" className="px-3 py-3">Vínculo</th>
            <th scope="col" className="px-3 py-3 text-right">A pagar</th>
            <th scope="col" className="px-3 py-3">Vem de</th>
            <th scope="col" className="px-3 py-3">Último repasse</th>
            <th scope="col" className="px-3 py-3">Regra</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Ação</span></th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => {
            const primeiroNome = l.profissional.nome.split(' ')[0]
            const sublocada = l.vinculo === 'sublocada'
            const saldoExibido = l.saldoAPagar
            const vemDe = sublocada && l.aluguel ? `aluguel de ${formatBRL(l.aluguel.valor)}/mês ao salão` : l.origemSaldo || '—'
            const ultimoRepasse = l.ultimoRepasse ? `${diaMesCurto(l.ultimoRepasse.em)} · ${formatBRL(l.ultimoRepasse.valor)}` : '—'
            const regra = sublocada ? 'Paga aluguel ao salão' : (l.regra ? textoDaRegra(l.regra) : 'Sem regra · Pix')
            const vinculoTexto = sublocada ? 'Sublocada' : rotuloVinculo(l.vinculo)

            return (
              <tr key={l.profissional.id} className="border-t border-ink/8">
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  <span className="flex items-center gap-2.5">
                    <Avatar nome={l.profissional.nome} tamanho={32} />
                    <b className="font-semibold text-ink">{primeiroNome}</b>
                  </span>
                </th>
                <td className="px-3 py-3 text-ink">{vinculoTexto}</td>
                <td className="px-3 py-3 text-right font-semibold text-ink tabular-nums">
                  {sublocada ? '—' : formatBRL(saldoExibido)}
                </td>
                <td className="px-3 py-3 text-ink text-[13px]">{vemDe}</td>
                <td className="px-3 py-3 text-ink text-[13px]">{ultimoRepasse}</td>
                <td className="px-3 py-3 text-ink text-[13px]">{regra}</td>
                <td className="px-4 py-3 text-right">
                  {sublocada ? (
                    <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-1 text-[11.5px] font-semibold text-green">
                      {l.aluguel ? (l.aluguel.pagoNoMes ? 'Aluguel do mês pago' : 'Aluguel do mês a receber') : 'Sublocação'}
                    </span>
                  ) : saldoExibido > 0 ? (
                    <button
                      type="button"
                      className={botaoRoxo}
                      onClick={() => onPagar(l)}
                      aria-label={`Pagar ${primeiroNome}`}
                    >
                      Pagar
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-[11.5px] font-semibold text-green [&_svg]:size-3">
                        <CheckIcon aria-hidden="true" />
                        Em dia
                      </span>
                      <button type="button" className={cn('text-[12.5px] font-semibold text-purple-d', focusRing)} onClick={() => onExtrato(l)}>
                        extrato
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Tile>
  )
}

/** `2026-10-23T…` → "23/10". */
const diaMesCurto = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Valor grande do lab: "R$ 345" sem centavos zerados, com centavos quando houver. */
function ValorGrande({ valor }: { valor: number }) {
  const { integer, cents, negative } = splitMoney(valor)
  return (
    <b className="text-[30px] leading-none font-normal text-ink tabular-nums">
      {negative ? '−' : ''}R$ {integer}
      {cents !== '00' ? <span className="text-[18px]">,{cents}</span> : null}
    </b>
  )
}

/** Pagar (lab `desk-28`): valor sugerido = saldo; pode pagar parte; o servidor recusa acima do saldo. */
function PainelPagar({
  linha,
  scope,
  onFechar,
  onExtrato,
}: {
  linha: Linha
  scope: CommandScope | null
  onFechar: () => void
  onExtrato: () => void
}) {
  const primeiroNome = linha.profissional.nome.split(' ')[0]
  const [campo, setCampo] = React.useState(() => valorDoCampo(linha.saldoAPagar))
  const comando = useRegistrarRepasse(scope, linha.profissional.id, (r) => {
    toast.success(`Repasse de ${formatBRL(r.valorRepasse)} para ${r.profissional} registrado · Pix`)
    onFechar()
  })
  const valor = lerValor(campo)
  const ocupado = ['prepared', 'sending'].includes(comando.status)
  const incerto = comando.status === 'uncertain'
  const pode = valor !== null && valor > 0 && !ocupado && !incerto
  const vinculoRotulo = rotuloVinculo(linha.vinculo)
  const regraTexto = linha.regra ? textoDaRegra(linha.regra) : 'Sem regra · Pix'
  const subDesc = `${vinculoRotulo} · ${regraTexto}`

  return (
    <SidePanel
      open
      onOpenChange={(aberto) => (aberto ? undefined : onFechar())}
      title={`Pagar ${primeiroNome}`}
      description={subDesc}
      footer={
        <div className="space-y-2">
          {comando.error && !incerto ? (
            <p role="alert" className="text-[13px] text-red">
              {explicarRecusaDoRepasse(comando.error)}
            </p>
          ) : null}
          {incerto ? (
            <div role="alert" className="space-y-2">
              <p className="text-[13px] text-ink-2">A resposta se perdeu. O repasse pode ou não ter sido registrado; repetir não paga duas vezes.</p>
              <button type="button" onClick={() => void comando.retry()} className={cn(botaoSuave, 'min-h-[52px] w-full')}>
                Tentar de novo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-[1fr_1.4fr] gap-2 rounded-full bg-white/70 p-2 shadow-lift">
              <button type="button" onClick={onExtrato} className={cn(botaoSuave, 'min-h-[52px]')}>
                Ver extrato
              </button>
              <button
                type="button"
                disabled={!pode}
                onClick={() => void comando.execute({ profissionalId: linha.profissional.id, valor: valor ?? 0 })}
                className={cn(botaoRoxo, 'min-h-[52px] text-[15px] [&_svg]:size-[17px]')}
              >
                <CheckIcon aria-hidden="true" />
                {ocupado ? 'Registrando…' : 'Registrar repasse'}
              </button>
            </div>
          )}
        </div>
      }
    >
      <div className="space-y-3">
        <Tile className="flex items-center gap-4 py-4">
          <div className="text-center pr-3 border-r border-ink/8">
            <ValorGrande valor={linha.saldoAPagar} />
            <span className="block text-[12.5px] text-ink-3">a pagar</span>
          </div>
          <div className="min-w-0 flex-1 text-[12.5px] text-ink-3 space-y-0.5">
            {linha.origemSaldo ? <div>Vem de {linha.origemSaldo}</div> : null}
            {linha.ultimoRepasse ? <div>Último repasse {diaMesCurto(linha.ultimoRepasse.em)} · {formatBRL(linha.ultimoRepasse.valor)}</div> : null}
            <div>{linha.proximoRepasse ? `Próximo ${quandoCivil(linha.proximoRepasse.quando)}` : 'Repasse a realizar'}</div>
          </div>
        </Tile>

        <div>
          <label htmlFor="repasse-valor" className="mx-1 mb-1.5 block text-[13px] text-ink-2">
            Valor do repasse
          </label>
          <input
            id="repasse-valor"
            inputMode="decimal"
            value={campo}
            aria-describedby="repasse-valor-dica"
            disabled={ocupado || incerto}
            onChange={(e) => setCampo(e.target.value)}
            className={cn('h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink tabular-nums shadow-lift ring-1 ring-inset ring-ink/7', focusRing)}
          />
          <small id="repasse-valor-dica" className="mx-1 mt-1.5 block text-[12px] text-ink-3">
            Pode pagar parte. O saldo nunca fica negativo.
          </small>
        </div>

        <Tile className="p-3.5 flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-fill text-ink-2">
            <DiamondIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-[14px] font-semibold text-ink leading-tight">Pix</b>
            <span className="text-[12.5px] text-ink-3">{linha.chavePix ? `chave ${linha.chavePix}` : 'Transferência via Pix · chave não cadastrada'}</span>
          </div>
          {linha.chavePix ? (
            <button
              type="button"
              className={cn(botaoSuave, 'min-h-9')}
              onClick={() => {
                void navigator.clipboard?.writeText(linha.chavePix ?? '').then(
                  () => toast.success('Chave Pix copiada'),
                  () => toast.error('Não foi possível copiar a chave'),
                )
              }}
            >
              Copiar chave
            </button>
          ) : null}
        </Tile>

        <p className="mx-0.5 text-[12.5px] text-ink-3">O Fechou registra o repasse; o Pix você faz no app do banco.</p>
      </div>
    </SidePanel>
  )
}

/** Uma linha do extrato; comissão ainda não estornada mostra "estornar", que pede confirmação antes de enviar. */
function LinhaDoExtrato({ m, todos, timeZone, scope }: { m: Movimento; todos: readonly Movimento[]; timeZone: string | null; scope: CommandScope | null }) {
  const valor = valorDoExtrato(m, todos)
  const [confirmando, setConfirmando] = React.useState(false)
  const comando = useEstornar(scope, m.id, () => {
    setConfirmando(false)
    toast.success('Estorno lançado como nova linha. A original continua no extrato.')
  })
  const ocupado = ['prepared', 'sending'].includes(comando.status)
  return (
    <li className={cn('py-2.5', m.reversed && 'opacity-55')}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <b className="block text-[14px] font-medium text-ink">{m.description}</b>
          <span className="text-[12px] text-ink-3">
            {diaHoraNoFuso(m.occurredAt, timeZone)} · {tipoDoMovimento(m)}
            {m.reversed ? ' · estornada' : ''}
          </span>
        </div>
        <span className={cn('text-[14px] font-semibold tabular-nums', m.kind === 'estorno' ? 'text-red' : valor < 0 ? 'text-ink-2' : 'text-ink')}>
          {valor < 0 ? '− ' : '+ '}{formatBRL(Math.abs(valor))}
        </span>
        {m.canReverse && !confirmando ? (
          <button type="button" className={cn('text-[13px] font-semibold text-purple-d', focusRing)} onClick={() => setConfirmando(true)}>
            estornar
          </button>
        ) : null}
      </div>
      {confirmando ? (
        <div role="group" aria-label="Confirmar estorno" className="mt-2 rounded-2xl bg-tile-2 p-3">
          <p className="text-[12.5px] text-ink-2">
            Estornar {formatBRL(Math.abs(m.amount))}? Uma linha nova compensa esta; nada é apagado.
          </p>
          {comando.error ? (
            <p role="alert" className="mt-1 text-[12.5px] text-red">
              {explicarRecusaDoEstorno(comando.error)}
            </p>
          ) : null}
          <div className="mt-2 flex gap-2">
            <button type="button" className={botaoSuave} onClick={() => setConfirmando(false)} disabled={ocupado}>
              Cancelar
            </button>
            <button type="button" className={botaoRoxo} disabled={ocupado} onClick={() => void comando.execute({ id: m.id })}>
              {ocupado ? 'Estornando…' : 'Confirmar estorno'}
            </button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

/** Extrato (lab `desk-29`): cada linha é um registro; estornar cria linha nova. */
function PainelExtrato({
  linha,
  salaoId,
  timeZone,
  scope,
  onFechar,
}: {
  linha: Linha
  salaoId: string
  timeZone: string | null
  scope: CommandScope | null
  onFechar: () => void
}) {
  const primeiroNome = linha.profissional.nome.split(' ')[0]
  const consulta = useExtrato(salaoId, linha.profissional.id)
  const itens = (consulta.data?.pages ?? []).flatMap((p) => p.items)

  return (
    <SidePanel
      open
      onOpenChange={(aberto) => (aberto ? undefined : onFechar())}
      title={`Extrato · ${primeiroNome}`}
      description="cada linha é um registro; nada é apagado"
    >
      {consulta.isPending ? (
        <p className="text-[13px] text-ink-3">Carregando o extrato…</p>
      ) : consulta.isError ? (
        <div role="alert" className="space-y-2">
          <p className="text-[13.5px] font-semibold text-ink">Não foi possível carregar o extrato</p>
          <p className="text-[12.5px] text-ink-3">Nada foi apagado. Tente de novo em instantes.</p>
          <button type="button" className={botaoSuave} onClick={() => void consulta.refetch()}>
            Tentar de novo
          </button>
        </div>
      ) : itens.length > 0 ? (
        <div className="space-y-3">
          <ul className="divide-y divide-ink/8 rounded-tile bg-tile px-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
            {itens.map((m) => (
              <LinhaDoExtrato key={m.id} m={m} todos={itens} timeZone={timeZone} scope={scope} />
            ))}
          </ul>
          {consulta.hasNextPage ? (
            <button type="button" className={botaoSuave} disabled={consulta.isFetchingNextPage} onClick={() => void consulta.fetchNextPage()}>
              {consulta.isFetchingNextPage ? 'Carregando…' : 'Ver mais antigos'}
            </button>
          ) : null}
          <p className="mx-0.5 text-[12.5px] text-ink-3">
            Estornar cria uma linha nova que compensa a original. O histórico continua completo.
          </p>
        </div>
      ) : (
        <p className="py-6 text-center text-[13px] text-ink-3">Nenhum lançamento no extrato.</p>
      )}
    </SidePanel>
  )
}

/** Aba Repasses (lab `desk-27` … `desk-29`). */
export function AbaRepasses({ salaoId, timeZone, scope }: { salaoId: string; timeZone: string | null; scope: CommandScope | null }) {
  const repasses = useRepasses(salaoId)
  const saldos = useSaldos(salaoId)
  const [painel, setPainel] = React.useState<Painel>(null)
  const estado = juntarLeituras(repasses.estado, saldos.estado)
  return (
    <ReadStateView<readonly [RepasseDaProfissional[], Saldos]>
      state={estado}
      rows={4}
      onRetry={() => {
        void repasses.consulta.refetch()
        void saldos.consulta.refetch()
      }}
      errorTitle="Não foi possível carregar os repasses"
      isEmpty={([r]) => r.length === 0}
      empty={{ title: 'Nenhuma profissional ativa', description: 'Cadastre a equipe em Cadastros › Equipe.' }}
    >
      {([r, saldos]) => {
        const linhas = juntar(r, saldos)
        const totalExibido = saldos.totalGeral

        return (
          <div className="space-y-3">
            <div className="px-0.5">
              <h3 className="flex items-center gap-2 text-[16px] font-semibold text-ink">
                A pagar às profissionais
                <em className="rounded-full bg-ink/7 px-2 py-0.5 text-[11.5px] font-semibold not-italic text-ink-2 tabular-nums">
                  {formatBRL(totalExibido)}
                </em>
              </h3>
              <span className="text-[12.5px] text-ink-3">
                Saldo de cada uma vem das comandas fechadas. Você registra o repasse depois de fazer o Pix.
              </span>
            </div>
            <TabelaDeRepasses
              linhas={linhas}
              onPagar={(linha) => setPainel({ tipo: 'pagar', linha })}
              onExtrato={(linha) => setPainel({ tipo: 'extrato', linha })}
            />
            <p className="px-0.5 text-[12.5px] text-ink-3">
              Clique em Pagar para ver o extrato da profissional. Gorjeta é 100% de quem atendeu. Sublocada recebe direto da cliente e paga aluguel ao salão.
            </p>
            {painel?.tipo === 'pagar' ? (
              <PainelPagar
                key={painel.linha.profissional.id}
                linha={painel.linha}
                scope={scope}
                onFechar={() => setPainel(null)}
                onExtrato={() => setPainel({ tipo: 'extrato', linha: painel.linha })}
              />
            ) : painel?.tipo === 'extrato' ? (
              <PainelExtrato linha={painel.linha} salaoId={salaoId} timeZone={timeZone} scope={scope} onFechar={() => setPainel(null)} />
            ) : null}
          </div>
        )
      }}
    </ReadStateView>
  )
}
