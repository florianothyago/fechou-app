'use client'

/**
 * Componente puro (sem side effects) para o formulário de serviço.
 * Extraído de cadastros/page.tsx para ser testável.
 */

import { Package } from 'lucide-react'

export interface ServicoFormData {
  id: string
  nome: string
  precoBase: number
  duracaoMinutos: number
  fornecedorId: string
}

export interface ProfissionalOption {
  id: string
  nome: string
}

interface ServicoFormProps {
  form: ServicoFormData
  onChange: (form: ServicoFormData) => void
  profissionais: ProfissionalOption[]
  isDay: boolean
  errors: string[]
}

export function ServicoForm({ form, onChange, profissionais, isDay, errors }: ServicoFormProps) {
  const inputClass = `w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition-colors ${isDay ? 'bg-white border-gray-200 text-gray-900 focus:border-[#907AD6]' : 'bg-white/5 border-white/10 text-white focus:border-[#907AD6]'}`
  const labelClass = `text-sm font-medium ${isDay ? 'text-gray-700' : 'text-gray-300'}`

  const update = (field: keyof ServicoFormData, value: string | number) => {
    onChange({ ...form, [field]: value })
  }

  const fornecedorSelecionado = profissionais.find(p => p.id === form.fornecedorId)

  return (
    <div className="space-y-3">
      {errors.length > 0 && (
        <div className="space-y-1">
          {errors.map((e, i) => (
            <div key={i} className="text-red-500 text-xs">{e}</div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <label className={labelClass}>Nome</label>
        <input
          type="text"
          data-testid="servico-nome"
          placeholder="Ex: Corte Feminino"
          value={form.nome}
          onChange={e => update('nome', e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className={labelClass}>Preco (R$)</label>
          <input
            type="number"
            data-testid="servico-preco"
            step="0.01"
            placeholder="0.00"
            value={form.precoBase || ''}
            onChange={e => update('precoBase', Number(e.target.value) || 0)}
            className={inputClass}
          />
        </div>
        <div className="space-y-1.5">
          <label className={labelClass}>Duracao (min)</label>
          <input
            type="number"
            data-testid="servico-duracao"
            placeholder="60"
            value={form.duracaoMinutos || ''}
            onChange={e => update('duracaoMinutos', Number(e.target.value) || 0)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className={labelClass}>
          <span className="inline-flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5" />
            Fornecedor do Produto
          </span>
        </label>
        <select
          data-testid="servico-fornecedor"
          value={form.fornecedorId}
          onChange={e => update('fornecedorId', e.target.value)}
          className={inputClass}
        >
          <option value="">Salao (Fatia B = 0%)</option>
          {profissionais.map((p) => (
            <option key={p.id} value={p.id} data-testid={`fornecedor-opt-${p.id}`}>
              {p.nome}
            </option>
          ))}
        </select>
        {fornecedorSelecionado && (
          <p className={`text-xs ${isDay ? 'text-gray-400' : 'text-gray-500'}`}>
            {fornecedorSelecionado.nome} recebe a Fatia B (Produto). Se tambem for quem executa, Fatia B+C merge.
          </p>
        )}
      </div>
    </div>
  )
}