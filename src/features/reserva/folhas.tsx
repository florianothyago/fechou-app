'use client'

import * as React from 'react'
import { BellIcon, CheckIcon, ClockIcon, PlusIcon, SparklesIcon } from 'lucide-react'

import { formatBRL, Money, Sheet3 } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import {
  confirmarCodigo,
  ErroDaReserva,
  pedirCodigo,
  salvarPerfil,
  type AdicionalVitrine,
  type Periodo,
  type PerfilPublico,
  type ServicoVitrine,
} from './clients/reserva-client'
import { CUIDADOS, duracao, duracaoTotal, telefoneMascarado, telefoneValido, totalEstimado } from './model'
import { botaoCoral, botaoRoxo, Capa, campo, chip } from './partes'

/** Folha do serviço (lab `SHEETS.ck`): galeria → escolher → "Combina com" (adicionais só depois de escolher). */
export function FolhaServico({
  servico,
  modo,
  rotuloProximo,
  adicionais,
  onFechar,
  onEscolher,
  onAlternar,
}: {
  servico: ServicoVitrine | null
  modo: 'info' | 'adicionais'
  rotuloProximo: string | null
  adicionais: string[]
  onFechar: () => void
  onEscolher: () => void
  onAlternar: (id: string) => void
}) {
  const s = servico
  return (
    <Sheet3 open={!!s} onOpenChange={(v) => !v && onFechar()} title={s?.nome ?? ''} hideTitle>
      {s && modo === 'adicionais' ? (
        <Adicionais servico={s} escolhidos={adicionais} onAlternar={onAlternar} onContinuar={onFechar} />
      ) : s ? (
        <Galeria servico={s} rotuloProximo={rotuloProximo} jaEscolhido={false} onEscolher={onEscolher} />
      ) : null}
    </Sheet3>
  )
}

function Galeria({ servico: s, rotuloProximo, onEscolher }: { servico: ServicoVitrine; rotuloProximo: string | null; jaEscolhido: boolean; onEscolher: () => void }) {
  const trilho = React.useRef<HTMLDivElement>(null)
  const [atual, setAtual] = React.useState(0)
  const fotos = s.fotos.length ? s.fotos : [undefined]
  const irPara = (i: number) => {
    setAtual(i)
    const el = trilho.current
    el?.scrollTo?.({ left: el.clientWidth * i, behavior: 'smooth' })
  }
  return (
    <div data-slot="folha-servico">
      <div className="relative -mx-2">
        <div
          ref={trilho}
          onScroll={(e) => {
            const el = e.currentTarget
            if (el.clientWidth) setAtual(Math.round(el.scrollLeft / el.clientWidth))
          }}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-[24px] [scrollbar-width:none]"
        >
          {fotos.map((f, i) => (
            <Capa key={i} categoria={s.categoria} foto={f} className="aspect-[4/5] w-full flex-[0_0_100%] snap-center" />
          ))}
        </div>
        {fotos.length > 1 ? (
          <div className="absolute inset-x-0 bottom-3 z-[3] flex justify-center gap-1.5">
            {fotos.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Foto ${i + 1} de ${fotos.length}`}
                aria-current={i === atual}
                onClick={() => irPara(i)}
                className={cn('h-[7px] rounded-[4px] transition-[width] motion-reduce:transition-none', i === atual ? 'w-5 bg-white' : 'w-[7px] bg-white/55', focusRing)}
              />
            ))}
          </div>
        ) : null}
        {s.maisPedido ? (
          <span className="absolute top-3 right-3 z-[3] inline-flex items-center gap-1 rounded-full bg-purple/90 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-md">
            <SparklesIcon className="size-3" strokeWidth={2.2} aria-hidden="true" />
            Mais pedido
          </span>
        ) : null}
      </div>
      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">{s.nome}</h3>
          <div className="mt-0.5 text-[12.5px] text-ink-3">
            {duracao(s.duracaoMin)}
            {s.profissionais.length ? ` · ${s.profissionais.map((p) => p.nome).join(' ou ')}` : ''}
          </div>
        </div>
        <Money value={s.preco} className="flex-none text-[24px]" />
      </div>
      {s.descricao ? <p className="mt-2.5 mb-3 text-[14px] leading-normal text-ink-2">{s.descricao}</p> : <div className="h-3" />}
      <div className="mb-3.5 flex items-center gap-3 rounded-[20px] bg-tile/90 p-3 shadow-soft ring-1 ring-inset ring-ink/6">
        <span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-full bg-green/14 text-green">
          <ClockIcon className="size-[17px]" strokeWidth={2} />
        </span>
        <span className="min-w-0">
          <b className="block text-[14px] font-semibold text-ink">{rotuloProximo ? `Próximo horário: ${rotuloProximo}` : 'Sem horário livre nos próximos dias'}</b>
          <span className="block text-[12.5px] text-ink-3">Sem criar conta · confirmação na hora</span>
        </span>
      </div>
      <button type="button" onClick={onEscolher} className={cn(botaoCoral, 'w-full')}>
        Escolher {s.nome.toLowerCase()}
      </button>
    </div>
  )
}

function Adicionais({ servico: s, escolhidos, onAlternar, onContinuar }: { servico: ServicoVitrine; escolhidos: string[]; onAlternar: (id: string) => void; onContinuar: () => void }) {
  const lista: AdicionalVitrine[] = s.adicionais.filter((a) => escolhidos.includes(a.id))
  const escolha = { servico: s, adicionais: lista }
  return (
    <div data-slot="folha-adicionais">
      <div className="flex items-center gap-3.5">
        <Capa categoria={s.categoria} foto={s.fotos[0]} className="size-16 rounded-[16px]" icone={24} />
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[11.5px] font-semibold text-green">
            <CheckIcon className="size-3" strokeWidth={2.4} aria-hidden="true" />
            Escolhido
          </span>
          <b className="mt-1 block text-[17px] font-semibold text-ink">{s.nome}</b>
          <span className="text-[12.5px] text-ink-3">
            {duracao(s.duracaoMin)} · {formatBRL(s.preco)}
          </span>
        </div>
      </div>
      <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.015em] text-ink">Combina com {s.nome.toLowerCase()}</h3>
      <p className="mt-0.5 mb-2.5 text-[12.5px] text-ink-3">Feito pela mesma profissional, no mesmo horário</p>
      <ul className="rounded-tile bg-tile/90 px-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
        {s.adicionais.map((a) => {
          const on = escolhidos.includes(a.id)
          return (
            <li key={a.id} className="border-b border-hair last:border-b-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => onAlternar(a.id)}
                className={cn('flex w-full items-center gap-3 py-3 text-left', focusRing)}
              >
                <Capa categoria={s.categoria} className="size-[52px] rounded-[14px]" icone={20} />
                <span className="min-w-0 flex-1">
                  <b className="block text-[14.5px] font-semibold text-ink">{a.nome}</b>
                  <span className="block text-[12.5px] text-ink-3">
                    {a.preco ? `+ ${formatBRL(a.preco)}` : 'consulte no salão'}
                    {a.duracaoMin ? ` · +${duracao(a.duracaoMin)}` : ''}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-8 flex-none place-items-center rounded-full transition-[background,transform] motion-reduce:transition-none',
                    on ? 'scale-[1.08] bg-purple text-white' : 'bg-ink/6 text-ink-2',
                  )}
                >
                  {on ? <CheckIcon className="size-4" strokeWidth={2.6} /> : <PlusIcon className="size-4" strokeWidth={2.6} />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" onClick={onContinuar} className={cn(botaoCoral, 'mt-4 w-full')}>
        Continuar · {formatBRL(totalEstimado(escolha))}
      </button>
      <p className="mt-2 text-center text-[12.5px] text-ink-3">{duracao(duracaoTotal(escolha))} no total</p>
    </div>
  )
}

const PERIODOS: ReadonlyArray<readonly [Periodo, string]> = [
  ['qualquer', 'Qualquer horário'],
  ['manha', 'Só de manhã'],
  ['tarde', 'Só à tarde'],
]

/** Lista de espera do dia lotado (lab `ck-wait`, `cli-17`). */
export function FolhaEspera({
  dia,
  rotulo,
  nome,
  telefone,
  onFechar,
  onEntrar,
}: {
  dia: string | null
  rotulo: string
  nome: string
  telefone: string
  onFechar: () => void
  onEntrar: (p: { periodo: Periodo; nome: string; telefone: string }) => Promise<string | null>
}) {
  const [enviando, setEnviando] = React.useState(false)
  return (
    <Sheet3
      open={!!dia}
      onOpenChange={(v) => !v && !enviando && onFechar()}
      dismissible={!enviando}
      title="Lista de espera"
      description={`${rotulo} está lotado. Se alguém cancelar, a primeira da lista recebe o aviso no WhatsApp e tem 30 minutos para garantir o horário.`}
    >
      {/* `key`: cada dia lotado abre o formulário do zero. */}
      <FormEspera key={dia ?? ''} nome={nome} telefone={telefone} enviando={enviando} setEnviando={setEnviando} onEntrar={onEntrar} />
    </Sheet3>
  )
}

function FormEspera({
  nome,
  telefone,
  enviando,
  setEnviando,
  onEntrar,
}: {
  nome: string
  telefone: string
  enviando: boolean
  setEnviando: (v: boolean) => void
  onEntrar: (p: { periodo: Periodo; nome: string; telefone: string }) => Promise<string | null>
}) {
  const [periodo, setPeriodo] = React.useState<Periodo>('qualquer')
  const [n, setN] = React.useState(nome)
  const [t, setT] = React.useState(telefone)
  const [erro, setErro] = React.useState<string | null>(null)
  const pedeNome = !nome.trim()
  const pedeTelefone = !telefoneValido(telefone)

  async function entrar() {
    if (!n.trim() || !telefoneValido(t)) {
      setErro('Preencha nome e WhatsApp com DDD')
      return
    }
    setEnviando(true)
    setErro(await onEntrar({ periodo, nome: n, telefone: t }))
    setEnviando(false)
  }

  return (
    <>
      <div className="mx-0.5 mb-2 text-[12.5px] font-medium text-ink-2">Qualquer horário serve?</div>
      <div role="radiogroup" aria-label="Período" className="flex flex-wrap gap-2">
        {PERIODOS.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={periodo === v} onClick={() => setPeriodo(v)} className={chip}>
            {l}
          </button>
        ))}
      </div>
      {pedeNome ? (
        <label className="mt-3 block">
          <span className="mx-1 mb-1.5 block text-[12.5px] font-medium text-ink-2">Nome</span>
          <input className={campo} autoComplete="name" placeholder="Como podemos te chamar" value={n} onChange={(e) => setN(e.target.value)} />
        </label>
      ) : null}
      {pedeTelefone ? (
        <label className="mt-3 block">
          <span className="mx-1 mb-1.5 block text-[12.5px] font-medium text-ink-2">WhatsApp</span>
          <input className={campo} inputMode="tel" autoComplete="tel" placeholder="(47) 90000-0000" value={t} onChange={(e) => setT(e.target.value)} />
        </label>
      ) : null}
      {erro ? (
        <p role="alert" className="mt-3 text-[13px] font-medium text-red">
          {erro}
        </p>
      ) : null}
      <button type="button" onClick={() => void entrar()} disabled={enviando} className={cn(botaoRoxo, 'mt-3.5 w-full')}>
        <BellIcon className="size-[17px]" strokeWidth={2} aria-hidden="true" />
        {enviando ? 'Entrando…' : 'Entrar na lista'}
      </button>
    </>
  )
}

type Etapa = 'perfil' | 'codigo'

export interface PerfilSalvo {
  aniversario: string | null
  email: boolean
  cuidados: number
}

/**
 * "Complete seu perfil" (lab `ck-perfil`, `cli-10`): aniversário sem ano, e-mail e cuidados com aceite LGPD.
 * Salvar exige o grant da própria cliente (`BR-CLI-008`): sem ele, a folha pede o código enviado ao WhatsApp.
 */
export function FolhaPerfil({
  aberta,
  slug,
  telefone,
  grantInicial = null,
  salaoNome,
  onFechar,
  onSalvo,
}: {
  aberta: boolean
  slug: string
  telefone: string
  /** `grantPerfil` da resposta da reserva (cliente nova): salva sem pedir código. */
  grantInicial?: string | null
  salaoNome: string
  onFechar: () => void
  onSalvo: (p: PerfilSalvo) => void
}) {
  const [dia, setDia] = React.useState('')
  const [mes, setMes] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [cuidados, setCuidados] = React.useState<string[]>([])
  const [texto, setTexto] = React.useState('')
  const [aceite, setAceite] = React.useState(false)
  const [etapa, setEtapa] = React.useState<Etapa>('perfil')
  const [codigo, setCodigo] = React.useState('')
  const [grantCodigo, setGrant] = React.useState<string | null>(null)
  const grant = grantCodigo ?? grantInicial
  const [enviando, setEnviando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)

  const saude = cuidados.length > 0 || texto.trim().length > 0
  const d = Number(dia)
  const m = Number(mes)
  const aniversarioOk = (!dia && !mes) || (d >= 1 && d <= 31 && m >= 1 && m <= 12)

  function montar(): PerfilPublico {
    return {
      aniversario: dia && mes ? { dia: d, mes: m } : null,
      email: email.trim() || null,
      cuidados: [
        ...CUIDADOS.filter(([rotulo]) => cuidados.includes(rotulo)).map(([rotulo, tipo]) => ({ tipo, texto: rotulo })),
        ...(texto.trim() ? [{ tipo: 'livre' as const, texto: texto.trim() }] : []),
      ],
    }
  }

  function mensagem(e: unknown): string {
    if (e instanceof ErroDaReserva) {
      if (e.http.kind === 'unauthenticated') return 'Código errado ou vencido. Confira e tente de novo.'
      if (e.http.kind === 'rate-limited') return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
      if (e.http.kind === 'validation') return 'Confira o aniversário e o e-mail.'
      return e.http.message
    }
    return 'Não foi possível salvar agora. Tente de novo.'
  }

  async function gravar(token: string) {
    await salvarPerfil(slug, token, montar())
    onSalvo({ aniversario: dia && mes ? `${d}/${m}` : null, email: !!email.trim(), cuidados: montar().cuidados.length })
  }

  async function salvar() {
    setErro(null)
    setEnviando(true)
    try {
      if (grant) await gravar(grant)
      else {
        await pedirCodigo(slug, telefone)
        setEtapa('codigo')
      }
    } catch (e) {
      setErro(mensagem(e))
    } finally {
      setEnviando(false)
    }
  }

  async function confirmar() {
    setErro(null)
    setEnviando(true)
    try {
      const r = await confirmarCodigo(slug, telefone, codigo)
      setGrant(r.grant)
      await gravar(r.grant)
    } catch (e) {
      setErro(mensagem(e))
    } finally {
      setEnviando(false)
    }
  }

  const travado = saude && !aceite
  return (
    <Sheet3
      open={aberta}
      onOpenChange={(v) => !v && !enviando && onFechar()}
      dismissible={!enviando}
      title={etapa === 'codigo' ? 'Confirme que é você' : 'Complete seu perfil'}
      description={
        etapa === 'codigo'
          ? `Enviamos um código de 6 dígitos para o WhatsApp ${telefoneMascarado(telefone)}. Assim ninguém mexe no seu perfil pelo seu número.`
          : 'Leva 30 segundos. Tudo é opcional.'
      }
    >
      {etapa === 'codigo' ? (
        <>
          <label className="block">
            <span className="mx-1 mb-1.5 block text-[12.5px] font-medium text-ink-2">Código</span>
            <input
              className={cn(campo, 'text-center text-[20px] tracking-[0.4em]')}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          {erro ? (
            <p role="alert" className="mt-3 text-[13px] font-medium text-red">
              {erro}
            </p>
          ) : null}
          <button type="button" onClick={() => void confirmar()} disabled={enviando || codigo.length !== 6} className={cn(botaoRoxo, 'mt-3.5 w-full')}>
            {enviando ? 'Salvando…' : 'Confirmar e salvar'}
          </button>
          <button type="button" onClick={() => setEtapa('perfil')} className={cn('mt-2 min-h-11 w-full text-[13px] font-medium text-purple-d', focusRing)}>
            Voltar ao perfil
          </button>
        </>
      ) : (
        <>
          <fieldset>
            <legend className="mx-1 mb-1.5 text-[12.5px] font-medium text-ink-2">Aniversário</legend>
            <div className="flex gap-2">
              <input aria-label="Dia do aniversário" className={cn(campo, 'w-[90px]')} inputMode="numeric" maxLength={2} placeholder="Dia" value={dia} onChange={(e) => setDia(e.target.value.replace(/\D/g, ''))} aria-invalid={!aniversarioOk} />
              <input aria-label="Mês do aniversário" className={cn(campo, 'w-[90px]')} inputMode="numeric" maxLength={2} placeholder="Mês" value={mes} onChange={(e) => setMes(e.target.value.replace(/\D/g, ''))} aria-invalid={!aniversarioOk} />
            </div>
            <small className="mx-1 mt-1.5 block text-[11.5px] text-ink-3">Para lembrarmos do seu dia. Não pedimos o ano.</small>
          </fieldset>
          <label className="mt-3 block">
            <span className="mx-1 mb-1.5 block text-[12.5px] font-medium text-ink-2">E-mail</span>
            <input className={campo} type="email" autoComplete="email" placeholder="voce@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <small className="mx-1 mt-1.5 block text-[11.5px] text-ink-3">Para receber a confirmação e o recibo também por e-mail.</small>
          </label>
          <fieldset className="mt-3">
            <legend className="mx-1 mb-1.5 text-[12.5px] font-medium text-ink-2">Algum cuidado que devemos saber?</legend>
            <div className="flex flex-wrap gap-2">
              {CUIDADOS.map(([rotulo]) => (
                <button
                  key={rotulo}
                  type="button"
                  aria-pressed={cuidados.includes(rotulo)}
                  onClick={() => setCuidados((a) => (a.includes(rotulo) ? a.filter((x) => x !== rotulo) : [...a, rotulo]))}
                  className={chip}
                >
                  {rotulo}
                </button>
              ))}
            </div>
            <textarea
              aria-label="Outro cuidado ou preferência"
              rows={2}
              placeholder="Outro cuidado ou preferência"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="mt-2 w-full resize-y rounded-[16px] border-0 bg-white/70 px-3.5 py-3 text-[14px] text-ink shadow-[inset_0_0_0_.5px_var(--hair)] outline-none placeholder:text-ink-3 focus:shadow-[inset_0_0_0_2px_var(--purple)]"
            />
          </fieldset>
          {saude ? (
            <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-[16px] bg-purple/8 px-3.5 py-3 text-[12.5px] leading-[1.45] text-ink-2">
              <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-px size-5 flex-none accent-purple" />
              <span>
                Autorizo o {salaoNome} a guardar essas informações de saúde só para cuidar do meu atendimento. Posso pedir para apagar quando quiser.
              </span>
            </label>
          ) : null}
          {erro ? (
            <p role="alert" className="mt-3 text-[13px] font-medium text-red">
              {erro}
            </p>
          ) : null}
          <button type="button" onClick={() => void salvar()} disabled={enviando || travado || !aniversarioOk} className={cn(botaoRoxo, 'mt-3.5 w-full')}>
            {enviando ? 'Salvando…' : travado ? 'Marque a autorização acima' : 'Salvar perfil'}
          </button>
        </>
      )}
    </Sheet3>
  )
}
