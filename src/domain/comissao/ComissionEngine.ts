// ============================================
// Motor de Comissão — Domínio Puro
// Zero dependência externa. Testável sem banco.
// ============================================

import type {
  ItemComanda,
  RegraComissao,
  ResultadoComissaoItem,
  ResultadoFecharAtendimento,
  FatiaBeneficiario,
} from './types';

/**
 * Calcula a comissão de um único item (serviço ou adicional).
 *
 * Lógica central:
 * - Se sublocada: tudo zero (não gera financeiro)
 * - Se salão fornece (fornecedorId = null): Fatia B = 0, A absorve
 * - Se profissional fornece: Fatia B vai pra ela
 * - Se executante = fornecedora: B+C creditados pra mesma pessoa
 * - Adicional fixo: valor fixo pra profissional, resto 100% pro salão
 */
export function calcularItemComissao(item: ItemComanda): ResultadoComissaoItem {
  const sublocada = 'sublocada' in item && item.sublocada;

  if (sublocada) {
    return {
      itemTipo: item.tipo,
      itemId: item.tipo === 'principal' ? item.servico.id : item.adicional.id,
      reguaNome: item.tipo === 'principal' ? item.reguaAplicada.nome : '',
      valorItem: item.tipo === 'principal' ? item.valorFinal : item.adicional.preco,
      beneficiarios: [
        { tipo: 'salao', profissionalId: null, valor: 0 },
        { tipo: 'produto', profissionalId: null, valor: 0 },
        { tipo: 'execucao', profissionalId: null, valor: 0 },
      ],
    };
  }

  if (item.tipo === 'principal') {
    return calcularPrincipal(item);
  }

  return calcularAdicional(item);
}

function calcularPrincipal(
  item: ItemComanda & { tipo: 'principal' }
): ResultadoComissaoItem {
  const { reguaAplicada, valorFinal, executanteId, fornecedorId } = item;

  const baseCalculo = valorFinal;
  let valorA = round2(baseCalculo * (reguaAplicada.percentualA / 100));
  let valorB = round2(baseCalculo * (reguaAplicada.percentualB / 100));
  const valorC = round2(baseCalculo * (reguaAplicada.percentualC / 100));

  const beneficiarios: FatiaBeneficiario[] = [];

  if (fornecedorId === null) {
    // Salão fornece → B = 0, A absorve
    valorA = valorA + valorB;
    valorB = 0;
    beneficiarios.push({ tipo: 'salao', profissionalId: null, valor: valorA });
    beneficiarios.push({ tipo: 'execucao', profissionalId: executanteId, valor: valorC });
  } else if (fornecedorId === executanteId) {
    // Executante = Fornecedora → B+C pra ela, A pro salão
    beneficiarios.push({ tipo: 'salao', profissionalId: null, valor: valorA });
    beneficiarios.push({ tipo: 'execucao', profissionalId: executanteId, valor: valorB + valorC });
  } else {
    // Profissional diferente fornece → B pra fornecedora, C pra executante, A pro salão
    beneficiarios.push({ tipo: 'salao', profissionalId: null, valor: valorA });
    beneficiarios.push({ tipo: 'produto', profissionalId: fornecedorId, valor: valorB });
    beneficiarios.push({ tipo: 'execucao', profissionalId: executanteId, valor: valorC });
  }

  return {
    itemTipo: 'principal',
    itemId: item.servico.id,
    reguaNome: reguaAplicada.nome,
    valorItem: baseCalculo,
    beneficiarios,
  };
}

function calcularAdicional(
  item: ItemComanda & { tipo: 'adicional' }
): ResultadoComissaoItem {
  const { adicional, reguaPrincipal, reguaPropria, executanteId, fornecedorId } = item;

  const valorItem = adicional.preco;
  const beneficiarios: FatiaBeneficiario[] = [];

  if (adicional.modoComissao === 'fixo') {
    // Valor fixo em R$ pra profissional, resto 100% pro salão
    const valorFixo = adicional.valorFixo;
    const resto = round2(valorItem - valorFixo);

    beneficiarios.push({ tipo: 'salao', profissionalId: null, valor: resto });
    beneficiarios.push({ tipo: 'execucao', profissionalId: executanteId, valor: valorFixo });
  } else {
    // Herda ou próprio
    const regua = adicional.modoComissao === 'herda' ? reguaPrincipal : reguaPropria!;

    let valorA = round2(valorItem * (regua.percentualA / 100));
    let valorB = round2(valorItem * (regua.percentualB / 100));
    const valorC = round2(valorItem * (regua.percentualC / 100));

    if (fornecedorId === null) {
      valorA = valorA + valorB;
      valorB = 0;
      beneficiarios.push({ tipo: 'salao', profissionalId: null, valor: valorA });
      beneficiarios.push({ tipo: 'execucao', profissionalId: executanteId, valor: valorC });
    } else if (fornecedorId === executanteId) {
      beneficiarios.push({ tipo: 'salao', profissionalId: null, valor: valorA });
      beneficiarios.push({ tipo: 'execucao', profissionalId: executanteId, valor: valorB + valorC });
    } else {
      beneficiarios.push({ tipo: 'salao', profissionalId: null, valor: valorA });
      beneficiarios.push({ tipo: 'produto', profissionalId: fornecedorId, valor: valorB });
      beneficiarios.push({ tipo: 'execucao', profissionalId: executanteId, valor: valorC });
    }
  }

  return {
    itemTipo: 'adicional',
    itemId: adicional.id,
    reguaNome: beneficiarios.length > 0
      ? (adicional.modoComissao === 'fixo' ? 'Valor Fixo' : (adicional.modoComissao === 'proprio' ? reguaPropria!.nome : reguaPrincipal.nome))
      : '',
    valorItem,
    beneficiarios,
  };
}

/**
 * Orquestra o fechamento completo de um atendimento.
 * Recebe os itens da comanda e retorna todas as comissões calculadas.
 */
export function fecharAtendimento(
  items: ItemComanda[]
): ResultadoFecharAtendimento {
  const comissoes = items.map(item => calcularItemComissao(item));

  const totalFaturamento = comissoes.reduce((sum, c) => sum + c.valorItem, 0);

  const totalSalao = comissoes.reduce((sum, c) => {
    return sum + c.beneficiarios
      .filter(b => b.tipo === 'salao')
      .reduce((s, b) => s + b.valor, 0);
  }, 0);

  // Agrupa crédito por profissional
  const totalProfissionais: Record<string, number> = {};
  comissoes.forEach(c => {
    c.beneficiarios.forEach(b => {
      if (b.profissionalId && b.valor > 0) {
        totalProfissionais[b.profissionalId] = (totalProfissionais[b.profissionalId] || 0) + b.valor;
      }
    });
  });

  // Gera ledger
  const ledger: ResultadoFecharAtendimento['ledger'] = [];

  // Entrada de receita
  ledger.push({
    tipo: 'receita',
    profissionalId: null,
    valor: totalFaturamento,
    descricao: 'Receita de atendimento',
  });

  // Saídas de comissão por profissional
  Object.entries(totalProfissionais).forEach(([profId, valor]) => {
    if (valor > 0) {
      ledger.push({
        tipo: 'comissao_profissional',
        profissionalId: profId,
        valor,
        descricao: `Comissão a creditar`,
      });
    }
  });

  return {
    comissoes,
    totalFaturamento: round2(totalFaturamento),
    totalSalao: round2(totalSalao),
    totalProfissionais: Object.fromEntries(
      Object.entries(totalProfissionais).map(([k, v]) => [k, round2(v)])
    ),
    ledger,
  };
}

// --- Utilitário ---

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
