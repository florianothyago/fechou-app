'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import {
  BellIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ClipboardListIcon,
  LinkIcon,
  LoaderCircleIcon,
  MessageCircleIcon,
  ReceiptTextIcon,
  UsersIcon,
  WalletIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import {
  aceitarConvite,
  carregarAgendaProfissionalHoje,
  carregarLinkPessoal,
  lerConvite,
  type LeituraConvite,
  type PreviaConvite,
} from '../api/onboarding-client'
import { linkWhatsApp, regrasDaSenha, telefoneEmTexto } from '../model/model'

const botaoCoral = cn(
  'inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-action-coral px-5 text-[16px] font-semibold text-white shadow-[0_14px_28px_-12px_rgba(242,132,130,.9)] disabled:opacity-50',
  focusRing,
)
const botaoPequeno = cn('inline-flex h-9 flex-none items-center rounded-full px-4 text-body-sm font-semibold', focusRing)

/** Moldura de celular do lab (`.phone` + `.foot3`): conteúdo rolável e botão principal fixo embaixo. */
function Tela({ children, rodape }: { children: React.ReactNode; rodape?: React.ReactNode }) {
  return (
    <div data-slot="convite" className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background">
      <div className="flex-1 px-[18px] pt-6 pb-6">{children}</div>
      {rodape ? <div className="sticky bottom-0 px-2.5 pt-2 pb-[max(14px,env(safe-area-inset-bottom))]">{rodape}</div> : null}
    </div>
  )
}

function Marca({ cor, children }: { cor: 'verde' | 'ambar'; children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'mx-auto grid size-[76px] place-items-center rounded-full text-white',
        cor === 'verde'
          ? 'bg-linear-to-br from-[#5CC28A] to-green shadow-[0_18px_40px_-10px_rgba(46,155,98,.6)]'
          : 'bg-[#C47D14] shadow-[0_12px_28px_-8px_rgba(196,125,20,.45)]',
      )}
    >
      {children}
    </div>
  )
}

function Item({ icone, titulo, apoio }: { icone: React.ReactNode; titulo: string; apoio: string }) {
  return (
    <li className="flex items-start gap-3 border-b border-hair py-3 last:border-b-0">
      <span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-full bg-purple-50 text-purple-ink">
        {icone}
      </span>
      <span className="min-w-0">
        <b className="block text-body-lg font-semibold text-ink">{titulo}</b>
        <span className="block text-label text-ink-3">{apoio}</span>
      </span>
    </li>
  )
}

type ItemDaLista = readonly [React.ReactNode, string, string]

const ITENS_PROFISSIONAL: readonly ItemDaLista[] = [
  [<CalendarIcon key="i" className="size-[17px]" />, 'Sua agenda do dia', 'quem vem, a que horas e o que vai fazer'],
  [<ReceiptTextIcon key="i" className="size-[17px]" />, 'Fechar suas comandas', 'sem depender da gestora'],
  [<WalletIcon key="i" className="size-[17px]" />, 'Ver quanto você recebe', 'só a sua parte, com recibo de cada atendimento'],
  [<LinkIcon key="i" className="size-[17px]" />, 'Seu link pessoal', 'para suas clientes marcarem direto com você'],
]

const ITENS_RECEPCAO: readonly ItemDaLista[] = [
  [<CalendarIcon key="i" className="size-[17px]" />, 'A agenda do salão', 'quem vem, com quem e a que horas'],
  [<ClipboardListIcon key="i" className="size-[17px]" />, 'Receber no balcão', 'chegada, espera e encaixe'],
  [<UsersIcon key="i" className="size-[17px]" />, 'Clientes e mensagens', 'confirmar, remarcar e avisar'],
]

function BoasVindas({ convite, comecar }: { convite: PreviaConvite; comecar: () => void }) {
  const itens = convite.papel === 'recepcionista' ? ITENS_RECEPCAO : ITENS_PROFISSIONAL
  const convidante = convite.convidadoPor
    ? convite.convidadoPor.toLowerCase().startsWith('a ')
      ? convite.convidadoPor
      : `A ${convite.convidadoPor}`
    : 'A gestora'
  const seedNome = convite.convidadoPor ? convite.convidadoPor.replace(/^A\s+/i, '') : 'Gestora'
  return (
    <Tela
      rodape={
        <button type="button" className={botaoCoral} onClick={comecar}>
          Começar
        </button>
      }
    >
      <div className="pt-[30px] text-center">
        <div className="mx-auto size-[72px] overflow-hidden rounded-full border border-black/5 bg-[#f3ead8] shadow-sm">
          <img
            src={`https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(seedNome)}&backgroundColor=f3ead8`}
            alt={convidante}
            width={72}
            height={72}
            className="size-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLElement).style.display = 'none'
            }}
          />
        </div>
        <h1 className="mt-3.5 text-[26px] font-semibold tracking-[-0.02em] text-ink">{convidante} te convidou</h1>
        <p className="mt-1 text-body-lg text-ink-2">para usar o Fechou no {convite.salao}</p>
      </div>
      <ul className="mt-5 rounded-tile bg-white/90 px-3.5 shadow-soft ring-1 ring-inset ring-ink/6">
        {itens.map(([icone, titulo, apoio]) => (
          <Item key={titulo} icone={icone} titulo={titulo} apoio={apoio} />
        ))}
      </ul>
    </Tela>
  )
}

function Regra({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-label', ok ? 'font-medium text-green-ink' : 'text-ink-3')}>
      <CheckIcon className="size-3" strokeWidth={2.6} aria-hidden="true" />
      {children}
      <span className="sr-only">{ok ? ' (ok)' : ' (falta)'}</span>
    </span>
  )
}

function CriarSenha({
  convite,
  token,
  voltar,
  pronto,
  expirou,
}: {
  convite: PreviaConvite
  token: string
  voltar: () => void
  pronto: (destino: string, nome: string) => void
  expirou: (leitura: Exclude<LeituraConvite, { estado: 'valido' }>) => void
}) {
  const [senha, setSenha] = React.useState('')
  const [nome, setNome] = React.useState('')
  const [enviando, setEnviando] = React.useState(false)
  const [erro, setErro] = React.useState<string | null>(null)
  const regras = regrasDaSenha(senha)
  const redefinicao = !!convite.redefinicao
  const precisaNome = convite.papel === 'recepcionista' && !redefinicao
  const podeEnviar = regras.tamanho && regras.naoSoNumero && (!precisaNome || nome.trim().length > 0) && !enviando

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!podeEnviar) return
    setEnviando(true)
    setErro(null)
    try {
      const r = await aceitarConvite({ token, senha, ...(precisaNome ? { nome: nome.trim() } : {}) })
      if (r.estado === 'ok') return pronto(r.destino, precisaNome ? nome.trim() : (convite.nome ?? ''))
      if (r.estado === 'expirado') return expirou(r)
      setErro(r.mensagem)
    } catch {
      setErro('Sem conexão ou o servidor não respondeu. Tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={(e) => void enviar(e)}>
      <Tela
        rodape={
          <button type="submit" className={botaoCoral} disabled={!podeEnviar}>
            {enviando ? <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" /> : null}
            {redefinicao ? 'Salvar e entrar' : 'Criar senha e entrar'}
          </button>
        }
      >
        {redefinicao ? null : (
        <div className="flex h-11 items-center">
          <button type="button" onClick={voltar} aria-label="Voltar" className={cn('grid size-11 place-items-center rounded-full bg-white/80 text-ink shadow-soft', focusRing)}>
            <ChevronLeftIcon className="size-5" strokeWidth={2} />
          </button>
        </div>
        )}
        <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.02em] text-ink">{redefinicao ? 'Crie sua nova senha' : 'Crie sua senha'}</h1>
        <p className="mt-1 text-body-lg text-ink-2">{[convite.nome, convite.papel === 'profissional' && convite.whatsapp ? telefoneEmTexto(convite.whatsapp) : convite.email].filter(Boolean).join(' · ')}</p>
        {precisaNome ? (
          <label className="mt-5 flex flex-col gap-1.5">
            <span className="pl-1 text-body-sm font-medium text-ink-2">Seu nome</span>
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="name"
              className={cn('h-12 rounded-[14px] bg-white px-4 text-title-sm text-ink shadow-soft ring-1 ring-inset ring-ink/8', focusRing)}
            />
          </label>
        ) : null}
        <label className="mt-5 flex flex-col gap-1.5">
          <span className="pl-1 text-body-sm font-medium text-ink-2">Senha</span>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="new-password"
            placeholder="Pelo menos 8 caracteres"
            aria-describedby="regras-senha"
            className={cn('h-12 rounded-[14px] bg-white px-4 text-title-sm text-ink shadow-soft ring-1 ring-inset ring-ink/8 placeholder:text-ink-3', focusRing)}
          />
        </label>
        <div id="regras-senha" className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 pl-1">
          <Regra ok={regras.tamanho}>8 caracteres ou mais</Regra>
          <Regra ok={regras.naoSoNumero}>não é só número</Regra>
        </div>
        <p className="mt-3.5 text-label text-ink-3">Só você sabe essa senha. A gestora não vê.</p>
        {erro ? (
          <p role="alert" className="mt-4 rounded-chip bg-red-50 px-3.5 py-2.5 text-body-sm text-red-ink">
            {erro}
          </p>
        ) : null}
      </Tela>
    </form>
  )
}

function Pronto({ nome, destino }: { nome: string; destino: string }) {
  const router = useRouter()
  const profissional = destino.startsWith('/profissional')
  const link = useQuery({
    queryKey: ['convite', 'link-pessoal'],
    queryFn: ({ signal }) => carregarLinkPessoal(signal),
    enabled: profissional,
    retry: false,
    gcTime: 0,
  })
  const agenda = useQuery({
    queryKey: ['convite', 'profissional-agenda'],
    queryFn: ({ signal }) => carregarAgendaProfissionalHoje(signal),
    enabled: profissional,
    retry: false,
    gcTime: 0,
  })
  const [avisos, setAvisos] = React.useState<'pedir' | 'ativos' | 'negados'>(() =>
    typeof Notification !== 'undefined' && Notification.permission === 'granted' ? 'ativos' : 'pedir',
  )
  const linkCompleto = link.data && typeof window !== 'undefined' ? `${window.location.origin}${link.data}` : null

  let subtitulo = 'Sua senha foi criada e você já está dentro.'
  if (profissional) {
    if (agenda.data) {
      const { total, primeiroHorario } = agenda.data
      if (total > 0 && primeiroHorario) {
        subtitulo = `Hoje você tem ${total} atendimento${total === 1 ? '' : 's'}. O primeiro é às ${primeiroHorario}.`
      } else if (total > 0) {
        subtitulo = `Hoje você tem ${total} atendimento${total === 1 ? '' : 's'}.`
      } else {
        subtitulo = 'Hoje você não tem atendimentos.'
      }
    } else if (agenda.isError) {
      subtitulo = 'Hoje você não tem atendimentos.'
    }
  }

  async function ativarAvisos() {
    if (typeof Notification === 'undefined') {
      toast('Este navegador não mostra avisos. Você verá tudo no sino do app.')
      return
    }
    const r = await Notification.requestPermission()
    setAvisos(r === 'granted' ? 'ativos' : 'negados')
  }

  return (
    <Tela
      rodape={
        <button type="button" className={botaoCoral} onClick={() => router.replace(destino)}>
          {profissional ? 'Ir para o meu dia' : 'Ir para a agenda'}
        </button>
      }
    >
      <div className="pt-[50px] text-center">
        <Marca cor="verde">
          <CheckIcon className="size-11" strokeWidth={2.6} />
        </Marca>
        <h1 className="mt-[18px] text-[24px] font-semibold tracking-[-0.02em] text-ink">Tudo pronto{nome ? `, ${nome.split(' ')[0]}` : ''}!</h1>
        <p className="mt-0.5 text-body-lg text-ink-2">{subtitulo}</p>
      </div>
      <div className="mt-[18px] flex items-center gap-3 rounded-tile bg-white/90 p-4 shadow-soft ring-1 ring-inset ring-ink/6">
        <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full ring-1 ring-inset ring-ink/12 text-ink-2">
          <BellIcon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <b className="block text-body-lg font-semibold text-ink">Ativar avisos</b>
          <span className="block text-label text-ink-3">
            {avisos === 'negados' ? 'Bloqueado no navegador; dá para liberar nas configurações dele' : 'Reserva nova, cancelamento e remarcação'}
          </span>
        </div>
        {avisos === 'ativos' ? (
          <span className="text-body-sm font-semibold text-green-ink">Ativos</span>
        ) : (
          <button type="button" className={cn(botaoPequeno, 'bg-action text-white')} onClick={() => void ativarAvisos()} disabled={avisos === 'negados'}>
            Ativar
          </button>
        )}
      </div>
      {linkCompleto ? (
        <div className="mt-2.5 flex items-center gap-3 rounded-tile bg-white/90 p-4 shadow-soft ring-1 ring-inset ring-ink/6">
          <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full ring-1 ring-inset ring-ink/12 text-ink-2">
            <LinkIcon className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="block text-body-lg font-semibold text-ink">Seu link pessoal</b>
            <span className="block truncate text-label text-ink-3">{linkCompleto.replace(/^https?:\/\//, '')}</span>
          </div>
          <button
            type="button"
            className={cn(botaoPequeno, 'bg-ink/7 text-ink')}
            onClick={() => {
              void navigator.clipboard?.writeText(linkCompleto).then(
                () => toast('Link copiado'),
                () => toast('Não foi possível copiar o link'),
              )
            }}
          >
            Copiar
          </button>
        </div>
      ) : null}
    </Tela>
  )
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21l1.6-4.8A8.5 8.5 0 1 1 8 19.6z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z" />
    </svg>
  )
}

export function ConviteExpirado({ salao }: { salao: { nome: string; whatsapp: string | null; gestoraNome?: string | null } }) {
  const pedido = 'Oi! Meu convite do Fechou expirou. Pode me mandar um novo?'
  const nomeGestora = salao.gestoraNome || 'gestora'
  const prefixo = nomeGestora.toLowerCase().startsWith('a ') ? nomeGestora : `a ${nomeGestora}`
  return (
    <Tela
      rodape={
        salao.whatsapp ? (
          <a className={botaoCoral} href={linkWhatsApp(salao.whatsapp, pedido)} target="_blank" rel="noreferrer">
            <WhatsAppIcon className="size-[18px]" />
            Pedir novo convite
          </a>
        ) : undefined
      }
    >
      <div className="pt-20 text-center">
        <Marca cor="ambar">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--tile)" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 7v6M12 17h.01" />
          </svg>
        </Marca>
        <h1 className="mt-[18px] text-[24px] font-semibold tracking-[-0.02em] text-ink">Este convite expirou</h1>
        <p className="mx-auto mt-1 max-w-[320px] text-body-lg text-ink-2">
          Convites valem 48 horas, por segurança. Peça um novo para {prefixo} e abra o link assim que chegar.
        </p>
        {salao.whatsapp ? null : <p className="mx-auto mt-3 max-w-[320px] text-body-sm text-ink-3">Fale com a gestora do salão para receber outro link.</p>}
      </div>
    </Tela>
  )
}

function ConviteInvalido({ mensagem }: { mensagem: string }) {
  return (
    <Tela>
      <div className="pt-20 text-center">
        <Marca cor="ambar">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 7v6M12 17h.01" />
          </svg>
        </Marca>
        <h1 className="mt-[18px] text-[24px] font-semibold tracking-[-0.02em] text-ink">Este link não funciona</h1>
        <p className="mx-auto mt-1 max-w-[320px] text-body-lg text-ink-2">{/Peça/.test(mensagem) ? mensagem : `${mensagem.trim().replace(/[^.!?]$/, '$&.')} Peça à gestora do salão para enviar o convite de novo.`}</p>
      </div>
    </Tela>
  )
}

type Etapa =
  | { tipo: 'boas-vindas' }
  | { tipo: 'senha' }
  | { tipo: 'pronto'; destino: string; nome: string }
  | { tipo: 'fim'; leitura: Exclude<LeituraConvite, { estado: 'valido' }> }

function Fluxo({ leitura, token }: { leitura: LeituraConvite; token: string }) {
  const [etapa, setEtapa] = React.useState<Etapa>(() => (leitura.estado === 'valido' ? { tipo: leitura.convite.redefinicao ? 'senha' : 'boas-vindas' } : { tipo: 'fim', leitura }))
  React.useEffect(() => {
    window.scrollTo?.(0, 0)
  }, [etapa.tipo])
  if (etapa.tipo === 'fim') {
    return etapa.leitura.estado === 'expirado' ? <ConviteExpirado salao={etapa.leitura.salao} /> : <ConviteInvalido mensagem={etapa.leitura.mensagem} />
  }
  if (etapa.tipo === 'pronto') return <Pronto nome={etapa.nome} destino={etapa.destino} />
  if (leitura.estado !== 'valido') return null
  if (etapa.tipo === 'boas-vindas') return <BoasVindas convite={leitura.convite} comecar={() => setEtapa({ tipo: 'senha' })} />
  return (
    <CriarSenha
      convite={leitura.convite}
      token={token}
      voltar={() => setEtapa({ tipo: 'boas-vindas' })}
      pronto={(destino, nome) => setEtapa({ tipo: 'pronto', destino, nome })}
      expirou={(l) => setEtapa({ tipo: 'fim', leitura: l })}
    />
  )
}

/** `/aceitar-convite?token=`: profissional ou recepcionista entra pelo convite (lab `onb-06` … `onb-08`). */
export function ConviteAceite({ token }: { token: string }) {
  const consulta = useQuery({
    queryKey: ['convite', 'previa', token],
    queryFn: ({ signal }) => lerConvite(token, signal),
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  })
  return (
    <ReadStateView
      state={toReadState(consulta)}
      onRetry={() => void consulta.refetch()}
      errorTitle="Não foi possível abrir o convite"
      rows={3}
      className="mx-auto mt-16 max-w-md px-4"
    >
      {(leitura) => <Fluxo leitura={leitura} token={token} />}
    </ReadStateView>
  )
}
