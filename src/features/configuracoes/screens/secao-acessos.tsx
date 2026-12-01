'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckIcon, CopyIcon, MailPlusIcon } from 'lucide-react'
import { toast } from 'sonner'

import { PillTag, ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { RedefinirSenha } from '@/features/shared/equipe/redefinir-senha'
import { qk, toReadState } from '@/features/shared/query'
import { useShellMe } from '@/features/shell'
import { cn } from '@/lib/utils'
import {
  ConfigApiError,
  carregarAcessos,
  convidarProfissional,
  convidarRecepcionista,
  type ConfigAcesso,
  type ConviteCriado,
} from '../api/configuracoes-client'
import { useEquipe } from '../hooks/use-configuracoes'
import { CabecalhoDaSecao, Campo, Cartao } from '../components/pecas'

const CAMPOS = ['email'] as const

function Inicial({ nome }: { nome: string }) {
  return (
    <span aria-hidden="true" className="grid size-[34px] flex-none place-items-center rounded-full bg-purple-100 text-body-sm font-semibold text-purple-ink">
      {nome.trim().charAt(0).toUpperCase()}
    </span>
  )
}

/** Convite por e-mail: o servidor devolve o link; a gestora copia e manda. O segredo do convite nunca é lido nem guardado. */
function FormConvite({
  lane,
  rotulo,
  enviar,
}: {
  lane: string
  rotulo: string
  enviar: (email: string, signal: AbortSignal) => Promise<ConviteCriado>
}) {
  const { data: me } = useShellMe()
  const [email, setEmail] = useState('')
  const comando = useCommandController<ConviteCriado>({
    scope: me ? { salonId: me.salonId, userId: me.id } : null,
    lane,
    allowedFields: CAMPOS,
    send: (payload, _chave, signal) => enviar(String(payload.email), signal),
  })
  const pendente = ['prepared', 'sending', 'uncertain'].includes(comando.status)
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const erro = comando.error
    ? comando.error instanceof ConfigApiError && comando.error.detalhe
      ? comando.error.detalhe
      : comando.error.message
    : null

  if (comando.status === 'confirmed' && comando.receipt) {
    const link = `${typeof window === 'undefined' ? '' : window.location.origin}${comando.receipt.conviteUrl}`
    return (
      <div role="status" className="flex flex-col gap-2 rounded-2xl bg-green-50 px-4 py-3 text-body-sm">
        <b className="flex items-center gap-1.5 font-semibold text-green-ink">
          <CheckIcon className="size-4" aria-hidden="true" />
          Convite criado para {comando.receipt.email}
        </b>
        <span className="text-ink-2">Copie o link e mande para ela. Vale por tempo limitado.</span>
        <div className="flex flex-wrap items-center gap-2">
          <input readOnly aria-label="Link do convite" value={link} onFocus={(e) => e.currentTarget.select()} className="h-10 min-w-0 flex-1 basis-60 rounded-[10px] border border-ink/14 bg-white px-2.5 text-label" />
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(link).then(
                () => toast('Link do convite copiado'),
                () => toast('Não foi possível copiar. Selecione o link e copie à mão.'),
              )
            }}
            className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full bg-action px-4 text-body-sm font-semibold text-white', focusRing)}
          >
            <CopyIcon className="size-3.5" aria-hidden="true" />
            Copiar link
          </button>
          <button type="button" onClick={() => { comando.clear(); setEmail('') }} className={cn('min-h-10 rounded-full px-3 text-body-sm font-semibold text-purple-ink', focusRing)}>
            Novo convite
          </button>
        </div>
      </div>
    )
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (emailOk && !pendente) void comando.execute({ email: email.trim() })
      }}
    >
      <label className="flex flex-col gap-1 text-caption text-ink-3">
        E-mail de {rotulo}
        <Campo type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" className="w-[260px]" />
      </label>
      {comando.status === 'uncertain' ? (
        <button type="button" onClick={() => void comando.retry()} className={cn('inline-flex min-h-10 items-center rounded-full bg-action px-4 text-body-sm font-semibold text-white', focusRing)}>
          Tentar de novo
        </button>
      ) : (
        <button
          type="submit"
          disabled={!emailOk || pendente || !comando.hydrated}
          className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full bg-action px-4 text-body-sm font-semibold text-white disabled:opacity-50', focusRing)}
        >
          <MailPlusIcon className="size-4" aria-hidden="true" />
          {comando.status === 'sending' ? 'Criando…' : 'Criar convite'}
        </button>
      )}
      {comando.status === 'uncertain' ? (
        <p className="basis-full text-label text-ink-2">Não deu para confirmar se o convite foi criado. Tente de novo: é a mesma tentativa.</p>
      ) : null}
      {erro && comando.status !== 'uncertain' ? (
        <p role="alert" className="basis-full text-label font-medium text-red-ink">
          {erro}
        </p>
      ) : null}
    </form>
  )
}

function Pessoa({ nome, papel, apoio, acao }: { nome: string; papel: string; apoio?: string; acao?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Inicial nome={nome} />
      <div className="min-w-0 flex-1">
        <b className="flex items-center gap-2 text-body font-semibold text-ink">
          {nome}
          <PillTag tone="info">{papel}</PillTag>
        </b>
        {apoio ? <span className="block text-caption text-ink-3">{apoio}</span> : null}
      </div>
      {acao}
    </div>
  )
}

function LinhaProfissional({ id, nome, acesso }: { id: string; nome: string; acesso?: ConfigAcesso }) {
  const [aberto, setAberto] = useState(false)
  return (
    <div className="border-b border-hair last:border-b-0">
      <Pessoa
        nome={nome}
        papel="Profissional"
        apoio="agenda dela, fechar as comandas dela, só a parte dela"
        acao={
          acesso ? <RedefinirSenha alvo={{ usuarioId: acesso.id }} nome={nome} /> : (
          <button
            type="button"
            aria-expanded={aberto}
            onClick={() => setAberto((v) => !v)}
            className={cn('inline-flex min-h-10 items-center rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink', focusRing)}
          >
            {aberto ? 'Fechar' : `Convidar ${nome.split(' ')[0]}`}
          </button>
          )
        }
      />
      {aberto ? (
        <div className="pb-3 pl-[46px]">
          <FormConvite lane={`convite:profissional:${id}`} rotulo={nome.split(' ')[0]} enviar={(email, signal) => convidarProfissional(id, email, signal)} />
        </div>
      ) : null}
    </div>
  )
}

export function SecaoAcessos() {
  const { data: me } = useShellMe()
  const { consulta, estado } = useEquipe()
  const [recepcao, setRecepcao] = useState(false)
  const acessos = useQuery({
    queryKey: qk.configuracoes.acessos(me?.salonId ?? ''),
    queryFn: ({ signal }) => carregarAcessos(signal),
    enabled: !!me?.salonId,
  })

  return (
    <>
      <CabecalhoDaSecao titulo="Acessos" descricao="Quem entra no Fechou e o que vê. A profissional só vê a parte dela; a recepcionista não vê dinheiro." />
      <Cartao>
        {me ? <Pessoa nome={me.nome} papel="Gestora" apoio="você · acesso completo" /> : null}
        {/* Sem a lista de acessos não dá para saber quem já entra no app: erro visível, nunca "sem acesso". */}
        <ReadStateView state={toReadState(acessos)} onRetry={() => void acessos.refetch()} rows={3} errorTitle="Não foi possível carregar os acessos">
          {(contas) => (
            <>
              <ReadStateView
                state={estado}
                onRetry={() => void consulta.refetch()}
                rows={3}
                errorTitle="Não foi possível carregar a equipe"
                isEmpty={(lista) => lista.length === 0}
                empty={{ title: 'Nenhuma profissional cadastrada', description: 'Cadastre a equipe em Cadastros para convidar para o app.' }}
              >
                {(lista) => (
                  <div>
                    {lista.map((p) => (
                      <LinhaProfissional key={p.id} id={p.id} nome={p.nome} acesso={contas.find((a) => a.profissionalId === p.id)} />
                    ))}
                  </div>
                )}
              </ReadStateView>
              {contas
                .filter((a) => a.papel === 'recepcionista')
                .map((a) => (
                  <div key={a.id} className="border-t border-hair">
                    <Pessoa nome={a.nome} papel="Recepcionista" apoio="agenda e clientes, sem dinheiro" acao={<RedefinirSenha alvo={{ usuarioId: a.id }} nome={a.nome} />} />
                  </div>
                ))}
            </>
          )}
        </ReadStateView>
        <div className="border-t border-hair pt-3">
          <button
            type="button"
            aria-expanded={recepcao}
            onClick={() => setRecepcao((v) => !v)}
            className={cn('min-h-10 rounded-full px-1 text-body-sm font-semibold text-purple-ink', focusRing)}
          >
            {recepcao ? 'Fechar convite' : '+ Convidar recepcionista'}
          </button>
          {recepcao ? (
            <div className="mt-2">
              <p className="mb-2 text-meta text-ink-3">Ela recebe o link para criar a senha. Agenda, clientes e mensagens, sem dinheiro.</p>
              <FormConvite lane="convite:recepcionista" rotulo="recepcionista" enviar={(email, signal) => convidarRecepcionista(email, signal)} />
            </div>
          ) : null}
        </div>
      </Cartao>
    </>
  )
}
