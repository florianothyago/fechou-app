'use client'

import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { PencilIcon, PlusIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { formatBRL } from '@/components/v3/money'
import { STALE_TIME_CADASTRO_MS, qk } from '@/features/shared/query'
import { useShellMe } from '@/features/shell'
import { cn } from '@/lib/utils'
import {
  atualizarAdicional,
  carregarAdicionais,
  criarAdicionalNoServico,
  desvincularAdicional,
  salvarReguaDoAdicional,
  vincularAdicional,
  type Adicional,
  type DadosAdicional,
  type Servico,
} from '../api/cadastros-client'
import { duracaoCurta, lerDuracao, lerPreco } from '../model/model'
import { useComandoCadastro } from '../hooks/use-cadastros'
import { Botao, CampoRotulado, ErroDeEscrita, Opcao, Rotulo } from '../components/pecas'

const MODO: Record<string, [string, 'neutral' | 'info']> = {
  herda: ['Herda a régua', 'neutral'],
  proprio: ['Régua própria', 'info'],
  fixo: ['Valor fixo', 'info'],
}

const CAMPOS = ['nome', 'preco', 'duracaoMinutos', 'modoComissao', 'valorFixo', 'percentualA', 'percentualB', 'percentualC'] as const

/** Adicionais do serviço (lab `desk-34`, "Vincular adicional"): escolher um existente, criar novo, editar e tirar. */
export function SecaoAdicionais({ servico }: { servico: Servico | null }) {
  const { data: me } = useShellMe()
  const salaoId = me?.salonId ?? ''
  const queryClient = useQueryClient()
  const [aberto, setAberto] = useState<'fechado' | 'escolher' | 'novo' | string>('fechado')
  const todos = useQuery({
    queryKey: qk.cadastros.adicionais(salaoId),
    queryFn: ({ signal }) => carregarAdicionais(signal),
    enabled: salaoId !== '' && servico !== null,
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  const recarregar = () => queryClient.invalidateQueries({ queryKey: qk.cadastros.todas(salaoId) })

  const vinculo = useComandoCadastro<unknown>({
    faixa: `adicional-vinculo:${servico?.id ?? 'novo'}`,
    campos: ['adicionalId', 'acao'],
    enviar: (p, _chave, signal) =>
      p.acao === 'tirar' ? desvincularAdicional(servico!.id, String(p.adicionalId), signal) : vincularAdicional(servico!.id, String(p.adicionalId), signal),
    aoConfirmar: () => {
      setAberto('fechado')
      void recarregar()
    },
  })

  if (!servico) {
    return (
      <>
        <Rotulo>Adicionais</Rotulo>
        <p className="text-label text-ink-3">Salve o serviço para vincular adicionais.</p>
      </>
    )
  }

  const vinculados = servico.upsells
  const disponiveis = (todos.data ?? []).filter((a) => !vinculados.some((v) => v.id === a.id))
  const emEdicao = vinculados.find((a) => a.id === aberto) ?? null

  return (
    <>
      <Rotulo>Adicionais</Rotulo>
      <div className="overflow-hidden rounded-card bg-white shadow-soft ring-1 ring-inset ring-ink/7">
        {vinculados.length === 0 ? (
          <p className="border-b border-hair px-3.5 py-3 text-label text-ink-3">
            Nenhum adicional. Eles aparecem para a cliente como “Combina com” depois de escolher o serviço.
          </p>
        ) : null}
        {vinculados.map((a) => {
          const [rotulo, tom] = MODO[a.modoComissao] ?? [a.modoComissao, 'neutral']
          return (
            <div key={a.id} className="flex items-center gap-2 border-b border-hair px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <b className="block truncate text-body-lg font-semibold text-ink">{a.nome}</b>
                <span className="block text-meta text-ink-3">
                  + {formatBRL(a.preco)} · + {duracaoCurta(a.duracaoMinutos)}
                </span>
              </div>
              <PillTag tone={tom} title={a.modoComissao === 'fixo' ? `${formatBRL(a.valorFixo)} para quem executa` : undefined}>
                {rotulo}
              </PillTag>
              <button type="button" aria-label={`Editar ${a.nome}`} onClick={() => setAberto(a.id)} className={cn('grid size-11 flex-none place-items-center rounded-full text-ink-3', focusRing)}>
                <PencilIcon className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Tirar ${a.nome} deste serviço`}
                disabled={vinculo.ocupado}
                onClick={() => vinculo.executar({ adicionalId: a.id, acao: 'tirar' })}
                className={cn('grid size-11 flex-none place-items-center rounded-full text-ink-3', focusRing)}
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
        <button
          type="button"
          onClick={() => setAberto(aberto === 'fechado' ? (disponiveis.length ? 'escolher' : 'novo') : 'fechado')}
          className={cn('flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2.5 text-left', focusRing)}
        >
          <span className="grid size-8 place-items-center rounded-full bg-purple-50 text-purple-ink">
            <PlusIcon className="size-4" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <b className="text-body-lg font-semibold text-purple-ink">Vincular adicional</b>
        </button>
      </div>
      <ErroDeEscrita erro={vinculo.erro} incerto={vinculo.incerto} onTentar={vinculo.tentarDeNovo} />

      {aberto === 'escolher' ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {disponiveis.map((a) => (
            <Opcao key={a.id} ativo={false} disabled={vinculo.ocupado} onClick={() => vinculo.executar({ adicionalId: a.id, acao: 'vincular' })}>
              {a.nome} · + {formatBRL(a.preco)}
            </Opcao>
          ))}
          <Opcao ativo={false} onClick={() => setAberto('novo')}>
            Criar novo
          </Opcao>
        </div>
      ) : null}

      {aberto === 'novo' || emEdicao ? (
        <FormAdicional
          key={emEdicao?.id ?? 'novo'}
          servicoId={servico.id}
          adicional={emEdicao}
          reguaId={(todos.data ?? []).find((a) => a.id === emEdicao?.id)?.reguas[0]?.id ?? null}
          regua={(todos.data ?? []).find((a) => a.id === emEdicao?.id)?.reguas[0] ?? null}
          onPronto={() => {
            setAberto('fechado')
            void recarregar()
          }}
          onCancelar={() => setAberto('fechado')}
        />
      ) : null}
    </>
  )
}

function FormAdicional({
  servicoId,
  adicional,
  reguaId,
  regua,
  onPronto,
  onCancelar,
}: {
  servicoId: string
  adicional: Adicional | null
  reguaId: string | null
  regua: { percentualA: number; percentualB: number; percentualC: number } | null
  onPronto: () => void
  onCancelar: () => void
}) {
  const [nome, setNome] = useState(adicional?.nome ?? '')
  const [preco, setPreco] = useState(adicional ? String(adicional.preco).replace('.', ',') : '')
  const [duracao, setDuracao] = useState(adicional ? String(adicional.duracaoMinutos) : '')
  const [modo, setModo] = useState<'herda' | 'proprio' | 'fixo'>((adicional?.modoComissao as 'herda' | 'proprio' | 'fixo') ?? 'herda')
  const [fixo, setFixo] = useState(adicional?.valorFixo ? String(adicional.valorFixo).replace('.', ',') : '')
  const [a, setA] = useState(String(regua?.percentualA ?? ''))
  const [b, setB] = useState(String(regua?.percentualB ?? ''))
  const [c, setC] = useState(String(regua?.percentualC ?? ''))
  const [tentou, setTentou] = useState(false)
  // Repetir a mesma tentativa depois de resposta perdida não cria outro adicional.
  const criados = useRef(new Map<string, string>())

  const precoValor = lerPreco(preco)
  const duracaoValor = duracao.trim() === '' || duracao.trim() === '0' ? 0 : lerDuracao(duracao)
  const fixoValor = lerPreco(fixo)
  const soma = Number(a) + Number(b) + Number(c)
  const erros = {
    nome: nome.trim() ? null : 'Informe o nome',
    preco: precoValor === null ? 'Informe o preço, ex.: 30,00' : null,
    duracao: duracaoValor === null ? 'Informe a duração, ex.: 15 min' : null,
    fixo: modo === 'fixo' && (fixoValor === null || (precoValor !== null && fixoValor > precoValor)) ? 'Informe um valor até o preço do adicional' : null,
    regua: modo === 'proprio' && soma !== 100 ? `As partes somam ${soma}%. Precisam somar 100%.` : null,
  }

  const salvar = useComandoCadastro<unknown>({
    faixa: `adicional:${adicional?.id ?? `novo:${servicoId}`}`,
    campos: CAMPOS,
    enviar: async (p, chave, signal) => {
      const dados: DadosAdicional = {
        nome: String(p.nome),
        preco: Number(p.preco),
        duracaoMinutos: Number(p.duracaoMinutos),
        // Régua própria só entra depois que a régua existe: um adicional "próprio" sem régua não fecharia a comanda.
        modoComissao: p.modoComissao === 'fixo' ? 'fixo' : adicional?.modoComissao === 'proprio' ? 'proprio' : 'herda',
        valorFixo: p.modoComissao === 'fixo' ? Number(p.valorFixo) : 0,
      }
      let id = adicional?.id ?? criados.current.get(chave) ?? null
      if (id) await atualizarAdicional(id, dados, signal)
      else {
        id = await criarAdicionalNoServico(servicoId, dados, signal)
        criados.current.set(chave, id)
      }
      if (p.modoComissao === 'proprio') {
        const percentuais = { percentualA: Number(p.percentualA), percentualB: Number(p.percentualB), percentualC: Number(p.percentualC) }
        await salvarReguaDoAdicional({ id, nome: dados.nome, reguaId }, percentuais, signal)
        await atualizarAdicional(id, { ...dados, modoComissao: 'proprio' }, signal)
      }
      return id
    },
    aoConfirmar: () => {
      toast(adicional ? 'Adicional salvo' : 'Adicional criado e vinculado')
      onPronto()
    },
  })

  const enviar = () => {
    setTentou(true)
    if (Object.values(erros).some(Boolean)) return
    salvar.executar({
      nome: nome.trim(),
      preco: precoValor as number,
      duracaoMinutos: duracaoValor as number,
      modoComissao: modo,
      valorFixo: modo === 'fixo' ? (fixoValor as number) : 0,
      percentualA: Number(a),
      percentualB: Number(b),
      percentualC: Number(c),
    })
  }

  return (
    <div className="mt-2.5 flex flex-col gap-2.5 rounded-card bg-tile p-3.5 ring-1 ring-inset ring-ink/7">
      <CampoRotulado rotulo="Nome do adicional" value={nome} onChange={(e) => setNome(e.target.value)} erro={tentou ? erros.nome : null} />
      <div className="grid grid-cols-2 gap-2.5">
        <CampoRotulado rotulo="Preço do adicional" inputMode="decimal" placeholder="30,00" value={preco} onChange={(e) => setPreco(e.target.value)} erro={tentou ? erros.preco : null} />
        <CampoRotulado rotulo="Tempo a mais" placeholder="15 min" value={duracao} onChange={(e) => setDuracao(e.target.value)} erro={tentou ? erros.duracao : null} />
      </div>
      <div role="radiogroup" aria-label="Como paga a comissão" className="flex flex-wrap gap-2">
        {(['herda', 'proprio', 'fixo'] as const).map((m) => (
          <Opcao key={m} role="radio" aria-pressed={undefined} aria-checked={modo === m} ativo={modo === m} onClick={() => setModo(m)}>
            {MODO[m][0]}
          </Opcao>
        ))}
      </div>
      {modo === 'fixo' ? (
        <CampoRotulado rotulo="Valor para quem executa" inputMode="decimal" placeholder="10,00" value={fixo} onChange={(e) => setFixo(e.target.value)} erro={tentou ? erros.fixo : null} />
      ) : null}
      {modo === 'proprio' ? (
        <div className="grid grid-cols-3 gap-2.5">
          <CampoRotulado rotulo="Salão %" inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} />
          <CampoRotulado rotulo="Produto %" inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} />
          <CampoRotulado rotulo="Execução %" inputMode="numeric" value={c} onChange={(e) => setC(e.target.value)} />
        </div>
      ) : null}
      {tentou && erros.regua ? <p role="alert" className="text-label font-medium text-red-ink">{erros.regua}</p> : null}
      <ErroDeEscrita erro={salvar.erro} incerto={salvar.incerto} onTentar={salvar.tentarDeNovo} />
      <div className="flex gap-2">
        <Botao tamanho="sm" carregando={salvar.ocupado} onClick={enviar}>
          {adicional ? 'Salvar adicional' : 'Criar e vincular'}
        </Botao>
        <Botao tamanho="sm" variante="suave" onClick={onCancelar}>
          Cancelar
        </Botao>
      </div>
    </div>
  )
}
