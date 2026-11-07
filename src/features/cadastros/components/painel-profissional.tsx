'use client'

import { useRef, useState } from 'react'
import { CopyIcon, LinkIcon, UserIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'

import { SidePanel } from '@/components/v3'
import { formatBRL } from '@/components/v3/money'
import { focusRing } from '@/components/v3/focus'
import { qk } from '@/features/shared/query'
import { useShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import {
  atualizarProfissional,
  convidarProfissional,
  criarProfissional,
  definirHabilitacoes,
  inativarProfissional,
  mensagemDeErro,
  reativarProfissional,
  salvarRegraRepasse,
  type DadosRegraRepasse,
  type Profissional,
  type Servico,
} from '../clients/cadastros-client'
import { DIAS_SEMANA_LONGOS, apelidoValido, lerPreco, normalizarApelido, soDigitos, telefoneEmTexto, whatsappValido } from '../model'
import { RedefinirSenha } from '@/features/shared/equipe/redefinir-senha'
import { useComandoCadastro } from '../use-cadastros'
import { Botao, CampoRotulado, ErroDeEscrita, Opcao, Rotulo } from './pecas'

const CAMPOS = ['id', 'nome', 'whatsapp', 'especialidade', 'chavePix', 'apelido', 'tipoVinculo', 'aluguelMensal', 'aluguelVencimentoDia', 'servicoIds', 'regra'] as const

type Vinculo = 'comissionada' | 'sublocada'
type Frequencia = DadosRegraRepasse['frequencia']

const VINCULOS: ReadonlyArray<readonly [Vinculo, string, string]> = [
  ['comissionada', 'Comissionada', 'Recebe a parte C (e B, se fornecer o produto) de cada atendimento'],
  ['sublocada', 'Sublocada', 'Recebe direto da cliente e paga aluguel ao salão'],
]

const FREQUENCIAS: ReadonlyArray<readonly [Frequencia, string]> = [
  ['diaria', 'Diário'],
  ['semanal', 'Semanal'],
  ['quinzenal', 'Quinzenal'],
  ['mensal', 'Mensal'],
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function urlCompleta(caminho: string): string {
  return `${typeof window === 'undefined' ? '' : window.location.origin}${caminho}`
}

/** `/studio-exemplo/bruna` ou `/studio-exemplo/agendar?profissional=…` → `studio-exemplo`. */
function slugDoLink(caminho: string | undefined): string | null {
  return caminho?.split(/[/?]/)[1] || null
}

async function copiar(texto: string, aviso: string) {
  try {
    await navigator.clipboard.writeText(texto)
    toast(aviso)
  } catch {
    toast('Não foi possível copiar. Selecione o link e copie.')
  }
}

/** Mesma regra do servidor? Só manda o `PUT` da regra quando algo mudou. */
function regraMudou(antes: Profissional['regraRepasse'], depois: DadosRegraRepasse): boolean {
  if (!antes) return true
  return antes.frequencia !== depois.frequencia || (antes.diaSemana ?? undefined) !== depois.diaSemana || (antes.hora ?? '18:00') !== depois.hora
}

/** Acesso ao app: convite de 48 h por e-mail (o login ainda é e-mail, D-03) e link pessoal de agendamento. */
function Acesso({ profissional }: { profissional: Profissional }) {
  const status = profissional.acesso?.status ?? 'sem_acesso'
  const [email, setEmail] = useState('')
  const [link, setLink] = useState<string | null>(null)
  const convite = useComandoCadastro<{ conviteUrl: string }>({
    faixa: `convite:${profissional.id}`,
    campos: ['email'],
    enviar: (p, _chave, signal) => convidarProfissional(profissional.id, String(p.email), signal),
    aoConfirmar: (recibo) => {
      setLink(urlCompleta(recibo.conviteUrl))
      toast('Convite criado · vale por 48 horas. Envie o link pelo WhatsApp dela.')
    },
  })
  const emailOk = EMAIL.test(email.trim())

  return (
    <>
      <Rotulo>Acesso ao app</Rotulo>
      <div className="overflow-hidden rounded-[18px] bg-white shadow-soft ring-1 ring-inset ring-ink/7">
        <div className="border-b border-hair px-3.5 py-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 flex-none place-items-center rounded-full bg-tile-2 text-ink-2">
              <UserIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[14px] font-semibold text-ink">
                {status === 'usa_app' ? 'Usa o app' : status === 'convite_enviado' || link ? 'Convite enviado · vale 48 horas' : 'Ainda sem acesso'}
              </b>
              <span className="block text-[12px] text-ink-3">
                {status === 'usa_app'
                  ? 'vê a agenda dela, fecha as comandas dela e vê só a parte dela'
                  : status === 'convite_enviado' || link
                    ? 'ela cria a própria senha pelo link'
                    : 'o convite gera um link para ela criar a senha'}
              </span>
            </div>
          </div>
          {status === 'usa_app' ? (
            <div className="mt-2.5">
              <RedefinirSenha alvo={{ profissionalId: profissional.id }} nome={profissional.nome} />
            </div>
          ) : null}
          {status !== 'usa_app' ? (
            <div className="mt-2.5">
              <ErroDeEscrita erro={convite.erro} incerto={convite.incerto} onTentar={convite.tentarDeNovo} />
              {link ? (
                <div className="flex items-center gap-2 rounded-[12px] bg-green-50 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink" title={link}>
                    {link}
                  </span>
                  <Botao tamanho="sm" variante="suave" onClick={() => void copiar(link, 'Link do convite copiado')}>
                    <CopyIcon className="size-3.5" aria-hidden="true" />
                    Copiar
                  </Botao>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <CampoRotulado
                    rotulo="E-mail para entrar"
                    type="email"
                    autoComplete="off"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nome@email.com"
                    className="flex-1"
                  />
                  <Botao
                    tamanho="sm"
                    variante={status === 'convite_enviado' ? 'suave' : 'roxo'}
                    className="mb-1"
                    disabled={!emailOk}
                    carregando={convite.ocupado}
                    onClick={() => convite.executar({ email: email.trim() })}
                  >
                    {status === 'convite_enviado' ? 'Gerar de novo' : 'Convidar'}
                  </Botao>
                </div>
              )}
            </div>
          ) : null}
        </div>
        {profissional.linkPessoal ? (
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className="grid size-9 flex-none place-items-center rounded-full bg-tile-2 text-ink-2">
              <LinkIcon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[14px] font-semibold text-ink">Link pessoal de agendamento</b>
              <span className="block truncate text-[12px] text-ink-3">{urlCompleta(profissional.linkPessoal).replace(/^https?:\/\//, '')}</span>
            </div>
            <Botao tamanho="sm" variante="suave" onClick={() => void copiar(urlCompleta(profissional.linkPessoal!), 'Link pessoal copiado')}>
              Copiar
            </Botao>
          </div>
        ) : null}
      </div>
    </>
  )
}

/** Profissional (lab `desk-38`): contato, vínculo, repasse ou aluguel, serviços que faz e acesso ao app. */
export function PainelProfissional({
  profissional,
  servicos,
  onFechar,
}: {
  profissional: Profissional | null
  servicos: readonly Servico[]
  onFechar: () => void
}) {
  const p = profissional
  const { data: me } = useShellMe()
  const queryClient = useQueryClient()
  const [nome, setNome] = useState(p?.nome ?? '')
  const [whatsapp, setWhatsapp] = useState(telefoneEmTexto(p?.whatsapp))
  const [especialidade, setEspecialidade] = useState(p?.especialidade ?? '')
  const [chavePix, setChavePix] = useState(p?.chavePix ?? '')
  const [apelido, setApelido] = useState(p?.apelido ?? '')
  const [vinculo, setVinculo] = useState<Vinculo>(p?.tipoVinculo === 'sublocada' ? 'sublocada' : 'comissionada')
  const [aluguel, setAluguel] = useState(p && p.aluguelMensal > 0 ? formatBRL(p.aluguelMensal) : '')
  const [vencimentoDia, setVencimentoDia] = useState(String(p?.aluguelVencimentoDia ?? 5))
  const [frequencia, setFrequencia] = useState<Frequencia>((p?.regraRepasse?.frequencia as Frequencia | undefined) ?? 'semanal')
  const [diaSemana, setDiaSemana] = useState(p?.regraRepasse?.diaSemana ?? 5)
  const [hora, setHora] = useState(p?.regraRepasse?.hora ?? '18:00')
  const [servicoIds, setServicoIds] = useState<string[]>(p?.servicoIds ?? [])
  const [tentou, setTentou] = useState(false)
  const [confirmarInativar, setConfirmarInativar] = useState(false)
  const criados = useRef(new Map<string, string>())

  const aluguelMensal = vinculo === 'sublocada' ? lerPreco(aluguel) : 0
  const erros = {
    nome: nome.trim() ? null : 'Informe o nome',
    whatsapp: whatsappValido(whatsapp) ? null : 'WhatsApp com DDD, ex.: (47) 99999-0000',
    aluguel: vinculo === 'sublocada' && aluguelMensal === null ? 'Informe o aluguel mensal' : null,
    vencimento: vinculo === 'sublocada' && !(Number.isInteger(Number(vencimentoDia)) && Number(vencimentoDia) >= 1 && Number(vencimentoDia) <= 31) ? 'Dia de 1 a 31' : null,
    apelido: apelidoValido(apelido) ? null : 'De 2 a 30 letras, números ou hífen',
  }
  const slug = slugDoLink(p?.linkPessoal)

  const salvar = useComandoCadastro({
    faixa: `profissional:${p?.id ?? 'nova'}`,
    campos: CAMPOS,
    enviar: async (c, chave, signal) => {
      const dados = {
        nome: String(c.nome),
        whatsapp: typeof c.whatsapp === 'string' && c.whatsapp ? c.whatsapp : null,
        especialidade: typeof c.especialidade === 'string' && c.especialidade ? c.especialidade : null,
        chavePix: typeof c.chavePix === 'string' && c.chavePix.trim() ? c.chavePix.trim() : null,
        apelido: typeof c.apelido === 'string' && c.apelido ? c.apelido : null,
        tipoVinculo: c.tipoVinculo === 'sublocada' ? ('sublocada' as const) : ('comissionada' as const),
        aluguelMensal: Number(c.aluguelMensal) || 0,
        ...(c.tipoVinculo === 'sublocada' && Number(c.aluguelVencimentoDia) ? { aluguelVencimentoDia: Number(c.aluguelVencimentoDia) } : {}),
      }
      let id = typeof c.id === 'string' ? c.id : criados.current.get(chave) ?? null
      if (id) await atualizarProfissional(id, dados, signal)
      else {
        id = await criarProfissional(dados, signal)
        criados.current.set(chave, id)
      }
      const ids = Array.isArray(c.servicoIds) ? c.servicoIds.map(String) : []
      const antes = p?.servicoIds ?? []
      if (ids.length !== antes.length || ids.some((x) => !antes.includes(x))) await definirHabilitacoes(id, ids, signal)
      if (c.regra && typeof c.regra === 'object' && !Array.isArray(c.regra)) {
        const regra = c.regra as unknown as DadosRegraRepasse
        if (regraMudou(p?.regraRepasse ?? null, regra)) await salvarRegraRepasse(id, regra, signal)
      }
      return id
    },
    aoConfirmar: () => {
      toast(`${nome.trim()} salva`)
      onFechar()
    },
  })

  const inativar = useComandoCadastro({
    faixa: `profissional-inativar:${p?.id ?? 'nova'}`,
    campos: ['id'],
    enviar: (c, _chave, signal) => inativarProfissional(String(c.id), signal),
    aoConfirmar: () => {
      const id = p?.id
      toast(`${p?.nome ?? 'Profissional'} inativada · some da agenda e do agendamento; histórico e saldo continuam`, {
        action: id
          ? {
              label: 'Desfazer',
              onClick: () => {
                reativarProfissional(id)
                  .then(() => queryClient.invalidateQueries({ queryKey: qk.cadastros.todas(me?.salonId ?? '') }))
                  .catch((e) => toast(mensagemDeErro(e, 'Não foi possível desfazer.')))
              },
            }
          : undefined,
      })
      onFechar()
    },
  })

  const reativar = useComandoCadastro({
    faixa: `profissional-reativar:${p?.id ?? 'nova'}`,
    campos: ['id'],
    enviar: (c, _chave, signal) => reativarProfissional(String(c.id), signal),
    aoConfirmar: () => {
      toast(`${p?.nome ?? 'Profissional'} reativada · volta para a agenda e o agendamento`)
      onFechar()
    },
  })

  const regraAtual = (): DadosRegraRepasse => {
    const regra: DadosRegraRepasse = { frequencia, hora }
    if (frequencia === 'semanal') regra.diaSemana = diaSemana
    // Mesma frequência: preserva os dias do mês já configurados (Configurações › Dinheiro).
    if (p?.regraRepasse?.frequencia === frequencia && p.regraRepasse.diasMes?.length) regra.diasMes = p.regraRepasse.diasMes
    return regra
  }

  const ativos = servicos.filter((s) => s.ativo !== false)
  const inativa = p?.ativo === false

  return (
    <SidePanel
      open
      onOpenChange={(aberto) => (aberto ? undefined : onFechar())}
      title={p ? p.nome : 'Nova profissional'}
      description={p ? p.especialidade || 'Profissional' : 'nome, WhatsApp e vínculo'}
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          {p && inativa ? (
            <Botao variante="suave" carregando={reativar.ocupado} disabled={salvar.ocupado} onClick={() => reativar.executar({ id: p.id })}>
              Reativar
            </Botao>
          ) : p ? (
            <Botao
              variante="suave"
              carregando={inativar.ocupado}
              disabled={salvar.ocupado}
              onClick={() => (confirmarInativar ? inativar.executar({ id: p.id }) : setConfirmarInativar(true))}
            >
              {confirmarInativar ? 'Confirmar inativação' : 'Inativar'}
            </Botao>
          ) : (
            <Botao variante="suave" onClick={onFechar} disabled={salvar.ocupado}>
              Cancelar
            </Botao>
          )}
          <Botao
            carregando={salvar.ocupado}
            disabled={inativar.ocupado}
            onClick={() => {
              setTentou(true)
              if (erros.nome || erros.whatsapp || erros.aluguel || erros.vencimento || erros.apelido) return
              salvar.executar({
                id: p?.id ?? null,
                nome: nome.trim(),
                whatsapp: soDigitos(whatsapp),
                especialidade: especialidade.trim(),
                chavePix: chavePix.trim(),
                apelido,
                tipoVinculo: vinculo,
                aluguelMensal: aluguelMensal ?? 0,
                aluguelVencimentoDia: vinculo === 'sublocada' ? Number(vencimentoDia) : null,
                servicoIds,
                regra: vinculo === 'comissionada' ? { ...regraAtual() } : null,
              })
            }}
          >
            Salvar
          </Botao>
        </div>
      }
    >
      <ErroDeEscrita erro={salvar.erro} incerto={salvar.incerto} onTentar={salvar.tentarDeNovo} />
      <ErroDeEscrita erro={inativar.erro} incerto={inativar.incerto} onTentar={inativar.tentarDeNovo} />
      <ErroDeEscrita erro={reativar.erro} incerto={reativar.incerto} onTentar={reativar.tentarDeNovo} />
      {confirmarInativar && !inativar.erro ? (
        <p role="status" className="mb-3 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[13px] text-ink-2">
          Inativar {p?.nome}: some da agenda e do agendamento; histórico e saldo continuam. Com horário marcado, não dá para inativar.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        <CampoRotulado rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome" maxLength={60} erro={tentou ? erros.nome : null} />
        <CampoRotulado
          rotulo="WhatsApp"
          inputMode="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          onBlur={() => setWhatsapp((t) => telefoneEmTexto(soDigitos(t)) || t)}
          placeholder="(47) 90000-0000"
          erro={tentou ? erros.whatsapp : null}
        />
        <CampoRotulado
          rotulo="Especialidade"
          value={especialidade}
          onChange={(e) => setEspecialidade(e.target.value)}
          placeholder="Cabelo"
          maxLength={40}
          className="col-span-2"
        />
        <CampoRotulado
          rotulo="Chave Pix"
          value={chavePix}
          onChange={(e) => setChavePix(e.target.value)}
          placeholder="CPF, e-mail, telefone ou chave aleatória"
          apoio="Usada para pagar o repasse em Financeiro › Repasses."
          maxLength={80}
          className="col-span-2"
        />
        <CampoRotulado
          rotulo="Apelido do link pessoal"
          value={apelido}
          onChange={(e) => setApelido(normalizarApelido(e.target.value))}
          placeholder={normalizarApelido(nome.trim().split(/\s+/)[0] ?? '') || 'bruna'}
          maxLength={30}
          autoComplete="off"
          spellCheck={false}
          apoio={slug ? `${slug}/${apelido || 'apelido'} · vazio usa o link longo` : 'Letras minúsculas, números e hífen · vazio usa o link longo'}
          erro={tentou ? erros.apelido : null}
          className="col-span-2"
        />
      </div>

      <Rotulo id="vinculo">Vínculo com o salão</Rotulo>
      <div role="radiogroup" aria-labelledby="vinculo" className="overflow-hidden rounded-[18px] bg-white shadow-soft ring-1 ring-inset ring-ink/7">
        {VINCULOS.map(([v, rotulo, apoio]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={vinculo === v}
            onClick={() => setVinculo(v)}
            className={cn('flex w-full items-start gap-3 border-b border-hair px-3.5 py-3 text-left last:border-b-0', focusRing)}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 grid size-5 flex-none place-items-center rounded-full ring-2 ring-inset',
                vinculo === v ? 'ring-purple' : 'ring-ink/20',
              )}
            >
              {vinculo === v ? <i className="block size-2.5 rounded-full bg-purple" /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <b className={cn('block text-[14px] font-semibold', vinculo === v ? 'text-purple-d' : 'text-ink')}>{rotulo}</b>
              <span className="block text-[12.5px] text-ink-3">{apoio}</span>
            </span>
          </button>
        ))}
      </div>

      {vinculo === 'sublocada' ? (
        <>
        <CampoRotulado
          rotulo="Aluguel mensal"
          inputMode="decimal"
          value={aluguel}
          onChange={(e) => setAluguel(e.target.value)}
          onBlur={() => aluguelMensal && setAluguel(formatBRL(aluguelMensal))}
          placeholder="R$ 0,00"
          apoio="Aparece em Financeiro › Repasses."
          erro={tentou ? erros.aluguel : null}
          className="mt-3"
        />
        <CampoRotulado
          rotulo="Vence todo dia"
          inputMode="numeric"
          value={vencimentoDia}
          onChange={(e) => setVencimentoDia(e.target.value.replace(/\D/g, '').slice(0, 2))}
          placeholder="5"
          apoio={`Vence todo dia ${vencimentoDia || '…'} · aparece em Financeiro › Repasses.`}
          erro={tentou ? erros.vencimento : null}
          className="mt-3"
        />
        </>
      ) : (
        <>
          <Rotulo id="regra-repasse">Regra de repasse</Rotulo>
          <div role="radiogroup" aria-labelledby="regra-repasse" className="flex flex-wrap gap-1.5">
            {FREQUENCIAS.map(([f, rotulo]) => (
              <Opcao key={f} role="radio" aria-pressed={undefined} aria-checked={frequencia === f} ativo={frequencia === f} onClick={() => setFrequencia(f)}>
                {rotulo}
              </Opcao>
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap items-end gap-3">
            {frequencia === 'semanal' ? (
              <label className="flex flex-col gap-1.5">
                <span className="mx-0.5 text-[13px] font-medium text-ink-2">Dia</span>
                <select
                  value={diaSemana}
                  onChange={(e) => setDiaSemana(Number(e.target.value))}
                  className={cn('h-12 rounded-[14px] bg-white px-3 text-[15px] text-ink shadow-soft ring-1 ring-inset ring-ink/7', focusRing)}
                >
                  {DIAS_SEMANA_LONGOS.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <CampoRotulado rotulo="Hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="w-[130px]" />
          </div>
          <p className="mt-1.5 text-[12px] text-ink-3">
            Quando o salão paga o saldo dela. O repasse é registrado por você, por PIX
            {frequencia === 'quinzenal' || frequencia === 'mensal' ? '; os dias do mês ficam em Configurações › Dinheiro' : ''}.
          </p>
        </>
      )}

      <Rotulo id="servicos-que-faz">Serviços que faz</Rotulo>
      {ativos.length ? (
        <div role="group" aria-labelledby="servicos-que-faz" className="flex flex-wrap gap-1.5">
          {ativos.map((s) => (
            <Opcao
              key={s.id}
              ativo={servicoIds.includes(s.id)}
              className="min-h-10 rounded-full px-3 text-[13px]"
              onClick={() => setServicoIds((l) => (l.includes(s.id) ? l.filter((x) => x !== s.id) : [...l, s.id]))}
            >
              {s.nome}
            </Opcao>
          ))}
        </div>
      ) : (
        <p className="text-[12.5px] text-ink-3">Cadastre os serviços na aba Serviços.</p>
      )}

      {p ? <Acesso profissional={p} /> : null}
    </SidePanel>
  )
}
