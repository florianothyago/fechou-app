'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { SidePanel } from '@/components/v3'
import { formatBRL } from '@/components/v3/money'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import { salvarRegua, type Regua } from '../api/cadastros-client'
import { plural } from '../model/model'
import { useComandoCadastro } from '../hooks/use-cadastros'
import { BarraABC, Botao, CampoRotulado, ErroDeEscrita, Rotulo } from '../components/pecas'

const CAMPOS = ['id', 'nome', 'percentualA', 'percentualB', 'percentualC'] as const

const PARTES = [
  ['a', 'A · Salão', 'fica com o salão'],
  ['b', 'B · Produto', 'de quem fornece o produto'],
  ['c', 'C · Execução', 'de quem faz o serviço'],
] as const

function numero(texto: string): number {
  const v = Number(texto)
  return Number.isFinite(v) ? v : 0
}

/**
 * Régua de comissão (lab `desk-36`). A soma tem que dar 100% para salvar (o servidor confere de novo).
 * O exemplo "Num serviço de R$ 200" é ilustração dos percentuais digitados, não valor de atendimento.
 */
export function PainelRegua({ regua, onFechar }: { regua: Regua | null; onFechar: () => void }) {
  const [nome, setNome] = useState(regua?.nome ?? 'Nova régua')
  const [valores, setValores] = useState({
    a: String(regua?.percentualA ?? 30),
    b: String(regua?.percentualB ?? 20),
    c: String(regua?.percentualC ?? 50),
  })
  const [a, b, c] = [numero(valores.a), numero(valores.b), numero(valores.c)]
  const soma = a + b + c
  const fora = [a, b, c].some((v) => v < 0 || v > 100)
  const valida = soma === 100 && !fora && nome.trim() !== ''

  const comando = useComandoCadastro({
    faixa: `regua:${regua?.id ?? 'nova'}`,
    campos: CAMPOS,
    enviar: (p, _chave, signal) =>
      salvarRegua(
        {
          id: typeof p.id === 'string' ? p.id : null,
          nome: String(p.nome),
          percentualA: Number(p.percentualA),
          percentualB: Number(p.percentualB),
          percentualC: Number(p.percentualC),
        },
        signal,
      ),
    aoConfirmar: () => {
      toast(`Régua “${nome.trim()}” salva · fechamentos anteriores não mudam`)
      onFechar()
    },
  })

  return (
    <SidePanel
      open
      onOpenChange={(aberto) => (aberto ? undefined : onFechar())}
      title={regua ? 'Régua de comissão' : 'Nova régua'}
      description="como cada atendimento é dividido"
      footer={
        <Botao
          className="w-full"
          disabled={!valida}
          carregando={comando.ocupado}
          onClick={() => comando.executar({ id: regua?.id ?? null, nome: nome.trim(), percentualA: a, percentualB: b, percentualC: c })}
        >
          Salvar régua
        </Botao>
      }
    >
      <ErroDeEscrita erro={comando.erro} incerto={comando.incerto} onTentar={comando.tentarDeNovo} />
      <CampoRotulado rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} />

      <div className="mt-3 flex flex-col gap-2">
        {PARTES.map(([k, rotulo, apoio]) => (
          <label key={k} className="flex items-center gap-3 rounded-[14px] bg-tile-2 px-3 py-2.5">
            <span className="min-w-0 flex-1">
              <b className="block text-body-lg font-semibold text-ink">{rotulo}</b>
              <small className="block text-meta text-ink-3">{apoio}</small>
            </span>
            <span className="flex items-center gap-1.5 text-body-lg font-semibold text-ink">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={valores[k]}
                onChange={(e) => setValores((v) => ({ ...v, [k]: e.target.value }))}
                aria-label={`${rotulo} em %`}
                className={cn('h-10 w-[62px] rounded-[10px] bg-white text-center text-[16px] font-semibold text-ink shadow-soft', focusRing)}
              />
              %
            </span>
          </label>
        ))}
      </div>

      <BarraABC a={a} b={b} c={c} grande className="mt-3" />
      <p role="status" className={cn('mt-2 text-body-sm font-semibold', soma === 100 && !fora ? 'text-green-ink' : 'text-red-ink')}>
        {soma === 100 && !fora ? 'Soma 100% ✓' : `Soma ${soma}% · precisa dar 100%`}
      </p>

      <div className="mt-3 rounded-card bg-white px-3.5 py-3 shadow-soft ring-1 ring-inset ring-ink/7">
        <p className="text-label text-ink-3">
          Num serviço de R$ 200: salão <b className="text-ink-2">{formatBRL(2 * a)}</b> · produto{' '}
          <b className="text-ink-2">{formatBRL(2 * b)}</b> · quem executa <b className="text-ink-2">{formatBRL(2 * c)}</b>
        </p>
        <ul className="mt-2 list-disc pl-5 text-body-sm text-ink-2">
          <li>Sem fornecedora, a parte B fica com o salão.</li>
          <li>Se quem executa também fornece o produto, recebe B + C.</li>
          <li>Gorjeta não entra na régua: é 100% de quem atendeu.</li>
        </ul>
      </div>

      <Rotulo>Usada em {plural(regua?.servicos.length ?? 0, 'serviço', 'serviços')}</Rotulo>
      <div className="flex flex-wrap gap-1.5">
        {regua?.servicos.length ? (
          regua.servicos.map((s) => (
            <span key={s.id} className="rounded-full bg-tile-2 px-3 py-1.5 text-body-sm text-ink">
              {s.nome}
            </span>
          ))
        ) : (
          <span className="text-label text-ink-3">nenhum ainda · escolha a régua no serviço</span>
        )}
      </div>
    </SidePanel>
  )
}
