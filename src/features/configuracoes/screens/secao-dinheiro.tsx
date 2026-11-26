'use client'

import { useState } from 'react'

import { ReadStateView, formatBRL } from '@/components/v3'
import { cn } from '@/lib/utils'
import type { ConfigDinheiro } from '../api/configuracoes-client'
import { centavosParaCampo, reaisParaCentavos } from '../model/format'
import { useSalvarSecao, useSecao } from '../hooks/use-configuracoes'
import { BarraSalvar, CabecalhoDaSecao, Cartao, EmBreve, Linha, campoClasses } from '../components/pecas'

function FormDinheiro({ servidor }: { servidor: ConfigDinheiro }) {
  const [texto, setTexto] = useState<string | null>(null)
  const salvar = useSalvarSecao({
    secao: 'dinheiro',
    faixa: 'dinheiro',
    rotulo: 'Troco inicial',
    aoConfirmar: () => setTexto(null),
  })
  const mostrado = texto ?? centavosParaCampo(servidor.trocoInicialCentavos)
  const centavos = texto === null ? servidor.trocoInicialCentavos : reaisParaCentavos(texto)
  const sujo = texto !== null && centavos !== servidor.trocoInicialCentavos

  return (
    <>
      <CabecalhoDaSecao titulo="Dinheiro" descricao="Caixa e repasses. A meta de faturamento do mês aparece na Visão geral do Financeiro." />
      <Cartao>
        <Linha
          titulo="Troco inicial do caixa"
          apoio={`dinheiro que fica na gaveta · hoje ${formatBRL(servidor.trocoInicialCentavos / 100)}`}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="text-body-sm text-ink-3">R$</span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Troco inicial do caixa em reais"
              value={mostrado}
              onChange={(e) => setTexto(e.target.value)}
              className={cn(campoClasses, 'w-[110px] text-right tabular-nums', texto !== null && centavos === null && 'border-red')}
            />
          </span>
        </Linha>
        <Linha titulo="Regra padrão de repasse" apoio="cada profissional poderá ter a sua em Cadastros › Equipe">
          <EmBreve />
        </Linha>
        {texto !== null && centavos === null ? (
          <p role="alert" className="pt-1 text-label text-red-ink">
            Informe um valor em reais, por exemplo 100,00.
          </p>
        ) : null}
        <BarraSalvar
          sujo={sujo}
          podeSalvar={centavos !== null}
          estado={salvar}
          onDescartar={() => setTexto(null)}
          onSalvar={() => {
            if (centavos === null) return
            salvar.salvar({ trocoInicialCentavos: centavos }, { trocoInicialCentavos: servidor.trocoInicialCentavos })
          }}
        />
      </Cartao>
    </>
  )
}

export function SecaoDinheiro() {
  const { consulta, estado } = useSecao('dinheiro')
  return (
    <ReadStateView state={estado} onRetry={() => void consulta.refetch()} rows={3}>
      {(d) => <FormDinheiro servidor={d} />}
    </ReadStateView>
  )
}
