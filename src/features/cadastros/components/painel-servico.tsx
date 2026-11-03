'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { EyeIcon, ImagePlusIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, SidePanel } from '@/components/v3'
import { formatBRL } from '@/components/v3/money'
import { focusRing } from '@/components/v3/focus'
import { qk } from '@/features/shared/query'
import { useShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import {
  atualizarServico,
  criarServico,
  definirHabilitacoes,
  enviarFoto,
  inativarServico,
  reativarServico,
  mensagemDeErro,
  removerFoto,
  vincularRegua,
  type Profissional,
  type Regua,
  type Servico,
} from '../clients/cadastros-client'
import { duracaoCurta, habilitacoesAoEditarServico, lerDuracao, lerPreco, reguaDoServico, vinculosAoTrocarRegua } from '../model'
import { useComandoCadastro } from '../use-cadastros'
import { Botao, CampoRotulado, ErroDeEscrita, Inicial, Opcao, Rotulo } from './pecas'

const CAMPOS = ['id', 'nome', 'categoria', 'precoBase', 'duracaoMinutos', 'quem', 'reguaId'] as const
const MAX_FOTOS = 3
const MAX_BYTES = 10 * 1024 * 1024

const MODO: Record<string, [string, 'neutral' | 'info']> = {
  herda: ['Herda a régua', 'neutral'],
  proprio: ['Régua própria', 'info'],
  fixo: ['Valor fixo', 'info'],
}

/** Cor da categoria quando não há foto (o que a cliente vê na vitrine). */
function corDaCategoria(categoria: string): string {
  return /unha|manicure|pé/i.test(categoria) ? 'linear-gradient(160deg,#F6C6C3,#E9A3B4)' : 'linear-gradient(160deg,#E8D2B8,#C9A27E)'
}

function precoCurto(valor: number): string {
  return formatBRL(valor).replace(',00', '')
}

/**
 * Serviço (lab `desk-34`): prévia da vitrine, dados, até 3 fotos com autorização, quem faz, régua e adicionais.
 * Todo serviço ativo aparece na vitrine, com ou sem foto (Thyago, 2026-10-30): não há chave "Mostrar na vitrine".
 */
export function PainelServico({
  servico,
  reguas,
  equipe,
  onFechar,
}: {
  servico: Servico | null
  reguas: readonly Regua[]
  equipe: readonly Profissional[]
  onFechar: () => void
}) {
  const { data: me } = useShellMe()
  const queryClient = useQueryClient()
  const [nome, setNome] = useState(servico?.nome ?? '')
  const [categoria, setCategoria] = useState(servico?.categoria ?? '')
  const [preco, setPreco] = useState(servico ? formatBRL(servico.precoBase) : '')
  const [duracao, setDuracao] = useState(servico ? duracaoCurta(servico.duracaoMinutos) : '')
  const [quem, setQuem] = useState<string[]>(() => (servico ? equipe.filter((p) => p.servicoIds.includes(servico.id)).map((p) => p.id) : []))
  const [reguaId, setReguaId] = useState<string | null>(() => (servico ? reguaDoServico(servico, reguas)?.id ?? null : reguas[0]?.id ?? null))
  const [autorizado, setAutorizado] = useState((servico?.fotos.length ?? 0) > 0)
  const [tentou, setTentou] = useState(false)
  const [confirmarInativar, setConfirmarInativar] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)

  // Leituras do momento do envio: as listas completas de habilitações e de vínculos são substituídas no servidor.
  const atuais = useRef({ equipe, reguas })
  useEffect(() => {
    atuais.current = { equipe, reguas }
  }, [equipe, reguas])
  // Serviço novo já criado numa tentativa anterior (mesma chave): repetir não cria outro.
  const criados = useRef(new Map<string, string>())

  const precoBase = lerPreco(preco)
  const duracaoMinutos = lerDuracao(duracao)
  const erros = {
    nome: nome.trim() ? null : 'Informe o nome',
    preco: precoBase === null ? 'Informe o preço, ex.: 80,00' : null,
    duracao: duracaoMinutos === null ? 'Informe a duração, ex.: 45 min ou 1h30' : null,
  }

  const salvar = useComandoCadastro({
    faixa: `servico:${servico?.id ?? 'novo'}`,
    campos: CAMPOS,
    enviar: async (p, chave, signal) => {
      const dados = {
        nome: String(p.nome),
        categoria: typeof p.categoria === 'string' && p.categoria ? p.categoria : null,
        precoBase: Number(p.precoBase),
        duracaoMinutos: Number(p.duracaoMinutos),
      }
      let id = typeof p.id === 'string' ? p.id : criados.current.get(chave) ?? null
      if (id) await atualizarServico(id, dados, signal)
      else {
        id = await criarServico(dados, signal)
        criados.current.set(chave, id)
      }
      const escolhidas = Array.isArray(p.quem) ? p.quem.map(String) : []
      for (const h of habilitacoesAoEditarServico(id, escolhidas, atuais.current.equipe)) {
        await definirHabilitacoes(h.id, h.servicoIds, signal)
      }
      // Entra na régua nova antes de sair da antiga: se cair no meio, o serviço nunca fica sem régua.
      const vinculos = vinculosAoTrocarRegua(id, typeof p.reguaId === 'string' ? p.reguaId : null, atuais.current.reguas)
      vinculos.sort((x, y) => Number(y.id === p.reguaId) - Number(x.id === p.reguaId))
      for (const v of vinculos) await vincularRegua(v.id, v.servicoIds, signal)
      return id
    },
    aoConfirmar: () => {
      toast(`${nome.trim()} salvo · vale para os próximos atendimentos`)
      onFechar()
    },
  })

  const inativar = useComandoCadastro({
    faixa: `servico-inativar:${servico?.id ?? 'novo'}`,
    campos: ['id'],
    enviar: (p, _chave, signal) => inativarServico(String(p.id), signal),
    aoConfirmar: () => {
      const id = servico?.id
      toast(`${servico?.nome ?? 'Serviço'} inativado · some da vitrine e da agenda, o histórico continua`, {
        action: id
          ? {
              label: 'Desfazer',
              onClick: () => {
                reativarServico(id)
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
    faixa: `servico-reativar:${servico?.id ?? 'novo'}`,
    campos: ['id'],
    enviar: (p, _chave, signal) => reativarServico(String(p.id), signal),
    aoConfirmar: () => {
      toast(`${servico?.nome ?? 'Serviço'} reativado · volta para a vitrine e a agenda`)
      onFechar()
    },
  })

  const recarregar = () => queryClient.invalidateQueries({ queryKey: qk.cadastros.servicos(me?.salonId ?? '') })
  const subir = useMutation({
    mutationFn: (f: File) => enviarFoto(servico!.id, f),
    onSuccess: () => {
      toast('Foto adicionada')
      return recarregar()
    },
  })
  const tirar = useMutation({
    mutationFn: (fotoId: string) => removerFoto(servico!.id, fotoId),
    onSuccess: () => {
      toast('Foto removida')
      return recarregar()
    },
  })
  const [erroFoto, setErroFoto] = useState<string | null>(null)
  const erroDaFoto = erroFoto ?? (subir.error ? mensagemDeErro(subir.error) : tirar.error ? mensagemDeErro(tirar.error, 'Não foi possível remover a foto.') : null)

  const escolherArquivo = (f: File | undefined) => {
    setErroFoto(null)
    subir.reset()
    if (!f) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setErroFoto('Use uma imagem JPG, PNG ou WebP.')
    if (f.size > MAX_BYTES) return setErroFoto('A foto passa de 10 MB. Escolha uma menor.')
    subir.mutate(f)
  }

  const fotos = servico?.fotos ?? []
  const capa = fotos[0]?.url ?? null
  const nomePrevia = nome.trim() || 'Novo serviço'
  const ocupado = salvar.ocupado || inativar.ocupado || reativar.ocupado
  const inativo = servico?.ativo === false

  return (
    <SidePanel
      open
      onOpenChange={(aberto) => (aberto ? undefined : onFechar())}
      title={servico ? servico.nome : 'Novo serviço'}
      description={servico ? servico.categoria || 'Sem categoria' : 'nome, categoria, preço, duração, régua e fotos'}
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          {servico && inativo ? (
            <Botao variante="suave" carregando={reativar.ocupado} disabled={salvar.ocupado} onClick={() => reativar.executar({ id: servico.id })}>
              Reativar
            </Botao>
          ) : servico ? (
            <Botao
              variante="suave"
              carregando={inativar.ocupado}
              disabled={salvar.ocupado}
              onClick={() => (confirmarInativar ? inativar.executar({ id: servico.id }) : setConfirmarInativar(true))}
            >
              {confirmarInativar ? 'Confirmar inativação' : 'Inativar'}
            </Botao>
          ) : (
            <Botao variante="suave" onClick={onFechar} disabled={ocupado}>
              Cancelar
            </Botao>
          )}
          <Botao
            carregando={salvar.ocupado}
            disabled={inativar.ocupado}
            onClick={() => {
              setTentou(true)
              if (erros.nome || erros.preco || erros.duracao) return
              salvar.executar({
                id: servico?.id ?? null,
                nome: nome.trim(),
                categoria: categoria.trim(),
                precoBase: precoBase!,
                duracaoMinutos: duracaoMinutos!,
                quem,
                reguaId,
              })
            }}
          >
            Salvar serviço
          </Botao>
        </div>
      }
    >
      <ErroDeEscrita erro={salvar.erro} incerto={salvar.incerto} onTentar={salvar.tentarDeNovo} />
      <ErroDeEscrita erro={inativar.erro} incerto={inativar.incerto} onTentar={inativar.tentarDeNovo} />
      <ErroDeEscrita erro={reativar.erro} incerto={reativar.incerto} onTentar={reativar.tentarDeNovo} />
      {confirmarInativar && !inativar.erro ? (
        <p role="status" className="mb-3 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[13px] text-ink-2">
          Inativar some o serviço da vitrine e da agenda; o histórico continua. Serviço com horário marcado não pode ser inativado.
        </p>
      ) : null}

      <div className="flex gap-4">
        <div
          className="relative aspect-[4/5] w-[132px] flex-none overflow-hidden rounded-[18px] shadow-lift"
          style={capa ? undefined : { background: corDaCategoria(categoria) }}
        >
          {capa ? (
            <img src={capa} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-x-0 top-6 flex flex-col items-center gap-1 text-white/90">
              <EyeIcon className="size-[22px]" aria-hidden="true" />
              <small className="text-[11px] font-semibold">sem foto</small>
            </span>
          )}
          <div className="absolute inset-x-1.5 bottom-1.5 rounded-[12px] bg-ink/45 px-2 py-1.5 text-white backdrop-blur-sm">
            <b className="block truncate text-[12px] font-semibold">{nomePrevia}</b>
            <span className="block text-[10.5px] opacity-85">
              {precoBase !== null ? precoCurto(precoBase) : 'R$ —'} · {duracaoMinutos !== null ? duracaoCurta(duracaoMinutos) : '—'}
            </span>
          </div>
        </div>
        <div className="min-w-0 flex-1 pt-1">
          <div className="text-[12.5px] text-ink-3">Como aparece na vitrine da cliente</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <b className="text-[15px] font-semibold text-ink">Aparece na vitrine</b>
            <PillTag tone="ok" icon={<EyeIcon className="size-3" aria-hidden="true" />}>
              {fotos.length ? `${fotos.length} de ${MAX_FOTOS} fotos` : 'sem foto'}
            </PillTag>
          </div>
          <p className="mt-1 text-[12.5px] text-ink-3">
            {fotos.length ? 'A primeira foto é a capa.' : 'Sem foto, a cliente vê só a cor da categoria. Com foto vende mais.'}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3">
        <CampoRotulado rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} erro={tentou ? erros.nome : null} />
        <CampoRotulado rotulo="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} maxLength={40} placeholder="Cabelo" />
        <CampoRotulado
          rotulo="Preço"
          inputMode="decimal"
          value={preco}
          onChange={(e) => setPreco(e.target.value)}
          onBlur={() => precoBase !== null && setPreco(formatBRL(precoBase))}
          placeholder="R$ 0,00"
          erro={tentou ? erros.preco : null}
        />
        <CampoRotulado
          rotulo="Duração"
          value={duracao}
          onChange={(e) => setDuracao(e.target.value)}
          onBlur={() => duracaoMinutos !== null && setDuracao(duracaoCurta(duracaoMinutos))}
          placeholder="45 min"
          erro={tentou ? erros.duracao : null}
        />
      </div>

      <Rotulo>Fotos da vitrine · até {MAX_FOTOS}</Rotulo>
      {servico ? (
        <>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: MAX_FOTOS }, (_, i) => {
              const f = fotos[i]
              if (f?.url)
                return (
                  <div key={f.id} className="relative aspect-[4/5] overflow-hidden rounded-[14px] bg-tile-2">
                    <img src={f.url} alt={`Foto ${i + 1} de ${servico.nome}`} className="size-full object-cover" />
                    <button
                      type="button"
                      aria-label={`Remover foto ${i + 1}`}
                      disabled={tirar.isPending}
                      onClick={() => {
                        setErroFoto(null)
                        tirar.mutate(f.id)
                      }}
                      className={cn('absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-white/90 text-ink shadow-soft', focusRing)}
                    >
                      <XIcon className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                    </button>
                  </div>
                )
              if (i !== fotos.length) return <div key={`vazio-${i}`} aria-hidden="true" className="aspect-[4/5] rounded-[14px] border border-dashed border-ink/12" />
              return (
                <button
                  key="adicionar"
                  type="button"
                  disabled={!autorizado || subir.isPending}
                  onClick={() => arquivo.current?.click()}
                  className={cn(
                    'flex aspect-[4/5] flex-col items-center justify-center gap-1.5 rounded-[14px] border border-dashed border-purple/50 bg-purple-50/50 text-[12.5px] font-medium text-purple-d disabled:opacity-55',
                    focusRing,
                  )}
                >
                  <ImagePlusIcon className="size-[18px]" aria-hidden="true" />
                  {subir.isPending ? 'Enviando…' : 'Adicionar foto'}
                </button>
              )
            })}
          </div>
          <input
            ref={arquivo}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label="Escolher foto"
            onChange={(e) => {
              escolherArquivo(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {erroDaFoto ? (
            <p role="alert" className="mt-2 text-[12.5px] text-red">
              {erroDaFoto}
            </p>
          ) : null}
          <label className="mt-2.5 flex items-start gap-2.5 rounded-[14px] bg-tile-2 px-3 py-2.5 text-[13px] text-ink-2">
            <input
              type="checkbox"
              checked={autorizado}
              onChange={(e) => setAutorizado(e.target.checked)}
              className="mt-0.5 size-5 flex-none accent-[var(--purple)]"
            />
            <span>Tenho autorização de quem aparece nas fotos para publicar na vitrine.</span>
          </label>
          <p className="mt-1.5 text-[11.5px] text-ink-3">JPG, PNG ou WebP até 10 MB; a vitrine mostra em 4:5.</p>
        </>
      ) : (
        <p className="text-[12.5px] text-ink-3">Salve o serviço para adicionar fotos.</p>
      )}

      <Rotulo id="quem-faz">Quem faz</Rotulo>
      {equipe.length ? (
        <div role="group" aria-labelledby="quem-faz" className="flex flex-wrap gap-2">
          {equipe.map((p) => (
            <Opcao
              key={p.id}
              ativo={quem.includes(p.id)}
              onClick={() => setQuem((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))}
            >
              <Inicial nome={p.nome} />
              {p.nome}
            </Opcao>
          ))}
        </div>
      ) : (
        <p className="text-[12.5px] text-ink-3">Cadastre a equipe na aba Equipe.</p>
      )}

      <Rotulo id="regua-servico">Régua de comissão</Rotulo>
      {reguas.length ? (
        <div role="radiogroup" aria-labelledby="regua-servico" className="flex flex-wrap gap-2">
          {reguas.map((r) => (
            <Opcao key={r.id} role="radio" aria-pressed={undefined} aria-checked={reguaId === r.id} ativo={reguaId === r.id} onClick={() => setReguaId(r.id)}>
              {r.nome} · {r.percentualA}/{r.percentualB}/{r.percentualC}
            </Opcao>
          ))}
        </div>
      ) : (
        <p className="text-[12.5px] text-ink-3">Crie uma régua na aba Réguas.</p>
      )}

      <Rotulo>Adicionais</Rotulo>
      <div className="overflow-hidden rounded-[18px] bg-white shadow-soft ring-1 ring-inset ring-ink/7">
        {servico?.upsells.length ? (
          servico.upsells.map((a) => {
            const [rotulo, tom] = MODO[a.modoComissao] ?? [a.modoComissao, 'neutral']
            return (
              <div key={a.id} className="flex items-center gap-3 border-b border-hair px-3.5 py-2.5 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold text-ink">{a.nome}</b>
                  <span className="block text-[12px] text-ink-3">
                    + {formatBRL(a.preco)} · + {duracaoCurta(a.duracaoMinutos)}
                  </span>
                </div>
                <PillTag tone={tom} title={a.modoComissao === 'fixo' ? `${formatBRL(a.valorFixo)} para quem executa` : undefined}>
                  {rotulo}
                </PillTag>
              </div>
            )
          })
        ) : (
          <p className="px-3.5 py-3 text-[12.5px] text-ink-3">
            Nenhum adicional. Eles aparecem para a cliente como “Combina com” depois de escolher o serviço.
          </p>
        )}
      </div>
      <p className="mt-2.5 text-[12.5px] text-ink-3">
        Mudanças de preço e régua valem para os próximos fechamentos; os já fechados guardam o valor da época.
      </p>
    </SidePanel>
  )
}
