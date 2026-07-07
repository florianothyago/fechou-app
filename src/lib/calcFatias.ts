// ============================================================
// calcFatias.ts — Módulo puro de cálculo de fatias de comissão
// ============================================================
// Comissão 3 vias: Fatia A (Salão) + B (Produto/Insumo) + C (Execução)
// Taxa maquininha absorvida 100% pela Fatia A, imutável
// Sublocadas: faturamento R$ 0,00 — ignoradas no faturamento bruto
// Adicional NUNCA sofre desconto — sempre preço cheio

export interface Fatias {
  fatiaA: number  // Salão
  fatiaB: number  // Produto/Insumo
  fatiaC: number  // Execução (profissional)
}

export interface ResultadoComissao {
  fatias: Fatias
  totalProfissional: number  // B + C
  lucroSalao: number         // A - taxa maquininha
  taxaMaquininha: number
}

// Taxas de maquininha (imutáveis, absorvidas pela Fatia A)
const TAXAS_MAQUININHA: Record<string, number> = {
  debito: 1.99,
  credito_vista: 3.49,
  credito_parcelado: 4.49,
  pix: 0,
  dinheiro: 0,
}

/**
 * Calcula as 3 fatias de comissão para um valor.
 * Arredonda para 2 casas decimais.
 */
export function calcularFatias(valor: number, percentualA: number, percentualB: number, percentualC: number): Fatias {
  const fatiaA = arredondar((valor * percentualA) / 100)
  const fatiaB = arredondar((valor * percentualB) / 100)
  const fatiaC = arredondar((valor * percentualC) / 100)
  return { fatiaA, fatiaB, fatiaC }
}

/**
 * Calcula a taxa da maquininha para uma forma de pagamento.
 */
export function calcularTaxaMaquininha(valor: number, formaPagamento: string): number {
  const taxaPercentual = TAXAS_MAQUININHA[formaPagamento] ?? 0
  return arredondar(valor * (taxaPercentual / 100))
}

/**
 * Calcula o resultado completo da comissão, incluindo taxa maquininha.
 * A taxa é absorvida pela Fatia A (Salão).
 */
export function calcularResultadoComissao(
  valor: number,
  percentualA: number,
  percentualB: number,
  percentualC: number,
  formaPagamento: string,
): ResultadoComissao {
  const fatias = calcularFatias(valor, percentualA, percentualB, percentualC)
  const taxaMaquininha = calcularTaxaMaquininha(valor, formaPagamento)
  const totalProfissional = arredondar(fatias.fatiaB + fatias.fatiaC)
  const lucroSalao = arredondar(fatias.fatiaA - taxaMaquininha)

  return {
    fatias,
    totalProfissional,
    lucroSalao,
    taxaMaquininha,
  }
}

/**
 * Calcula comissão para adicionais.
 * Adicional NUNCA sofre desconto de maquininha — sempre preço cheio.
 * Modos: 'herda' (usa régua do serviço), 'fixo' (valor fixo p/ executante), 'proprio' (régua própria).
 */
export function calcularComissaoAdicional(
  valorAdicional: number,
  modoComissao: string,
  reguaPrincipal?: { percentualA: number; percentualB: number; percentualC: number },
  reguaAdicional?: { percentualA: number; percentualB: number; percentualC: number },
  valorFixo?: number,
): Fatias {
  if (modoComissao === 'fixo') {
    const fixo = valorFixo ?? 0
    return {
      fatiaA: arredondar(valorAdicional - fixo),
      fatiaB: 0,
      fatiaC: arredondar(fixo),
    }
  }

  if (modoComissao === 'herda' && reguaPrincipal) {
    return calcularFatias(valorAdicional, reguaPrincipal.percentualA, reguaPrincipal.percentualB, reguaPrincipal.percentualC)
  }

  // Modo 'proprio' ou fallback
  const regua = reguaAdicional ?? { percentualA: 100, percentualB: 0, percentualC: 0 }
  return calcularFatias(valorAdicional, regua.percentualA, regua.percentualB, regua.percentualC)
}

/**
 * Verifica se um profissional gera financeiro.
 * Sublocadas: faturamento R$ 0,00 — ignoradas no faturamento bruto.
 */
export function calcularFaturamentoBruto(
  itens: Array<{ valor: number; geraFinanceiro: boolean; status: string }>
): number {
  return arredondar(
    itens
      .filter(i => i.geraFinanceiro && i.status === 'finalizado')
      .reduce((sum, i) => sum + i.valor, 0)
  )
}

// Arredonda para 2 casas decimais sem problemas de ponto flutuante
function arredondar(v: number): number {
  return Math.round(v * 100) / 100
}

// Getter para taxas (útil em testes)
export function getTaxaMaquininha(formaPagamento: string): number {
  return TAXAS_MAQUININHA[formaPagamento] ?? 0
}