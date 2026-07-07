import { describe, it, expect } from 'vitest';
import { calcularItemComissao, fecharAtendimento } from '../ComissionEngine';
import type {
  ItemComanda,
  RegraComissao,
  ServicoPrincipal,
  Adicional,
} from '../types';

// --- Helpers ---

function makeRegra(overrides: Partial<RegraComissao> = {}): RegraComissao {
  return {
    id: 'regra-1',
    nome: 'Preço Cheio',
    percentualA: 20,
    percentualB: 20,
    percentualC: 60,
    ...overrides,
  };
}

function makeServico(overrides: Partial<ServicoPrincipal> = {}): ServicoPrincipal {
  return {
    id: 'servico-1',
    nome: 'Unha em Gel',
    precoBase: 100,
    duracaoMinutos: 60,
    reguas: [makeRegra()],
    ...overrides,
  };
}

function makeAdicional(overrides: Partial<Adicional> = {}): Adicional {
  return {
    id: 'adicional-1',
    nome: 'Encapsulada',
    preco: 30,
    duracaoMinutos: 15,
    modoComissao: 'herda',
    valorFixo: 0,
    reguas: [],
    ...overrides,
  };
}

// ============================================
// TESTES DO MOTOR DE COMISSÃO
// ============================================

describe('Motor de Comissão — calcularItemComissao', () => {

  // --- CASO 1: Salão fornece o produto → Fatia B = 0 ---
  it('salão fornece o produto → fatia B = 0, A absorve', () => {
    const item: ItemComanda = {
      tipo: 'principal',
      servico: makeServico(),
      reguaAplicada: makeRegra({ percentualA: 20, percentualB: 20, percentualC: 60 }),
      executanteId: 'maria',
      fornecedorId: null, // salão fornece
      valorFinal: 100,
    };

    const resultado = calcularItemComissao(item);

    expect(resultado.reguaNome).toBe('Preço Cheio');
    expect(resultado.valorItem).toBe(100);

    const salao = resultado.beneficiarios.find(b => b.tipo === 'salao')!;
    const produto = resultado.beneficiarios.find(b => b.tipo === 'produto');
    const execucao = resultado.beneficiarios.find(b => b.tipo === 'execucao')!;

    expect(salao.valor).toBe(40); // 20 + 20 absorvido
    expect(produto).toBeUndefined(); // não existe — salão forneceu
    expect(execucao.valor).toBe(60);
    expect(profissionalIdNull(salao)).toBe(true);
  });

  // --- CASO 2: Profissional fornece o produto ---
  it('profissional fornece o produto → fatia B vai pra ela', () => {
    const item: ItemComanda = {
      tipo: 'principal',
      servico: makeServico(),
      reguaAplicada: makeRegra({ percentualA: 20, percentualB: 20, percentualC: 60 }),
      executanteId: 'maria',
      fornecedorId: 'ana', // outra profissional forneceu
      valorFinal: 100,
    };

    const resultado = calcularItemComissao(item);

    const produto = resultado.beneficiarios.find(b => b.tipo === 'produto')!;
    expect(produto.valor).toBe(20);
    expect(produto.profissionalId).toBe('ana');

    const execucao = resultado.beneficiarios.find(b => b.tipo === 'execucao')!;
    expect(execucao.valor).toBe(60);
    expect(execucao.profissionalId).toBe('maria');
  });

  // --- CASO 3: Executante = Fornecedora → B+C somam pra ela ---
  it('executante é a mesma fornecedora → B+C creditados juntos pra ela', () => {
    const item: ItemComanda = {
      tipo: 'principal',
      servico: makeServico(),
      reguaAplicada: makeRegra({ percentualA: 20, percentualB: 20, percentualC: 60 }),
      executanteId: 'maria',
      fornecedorId: 'maria', // mesma pessoa!
      valorFinal: 100,
    };

    const resultado = calcularItemComissao(item);

    const salao = resultado.beneficiarios.find(b => b.tipo === 'salao')!;
    expect(salao.valor).toBe(20); // só a fatia A

    // maria recebe B+C = 20+60 = 80
    // Como são beneficiários separados, somamos
    const totalMaria = resultado.beneficiarios
      .filter(b => b.profissionalId === 'maria')
      .reduce((sum, b) => sum + b.valor, 0);
    expect(totalMaria).toBe(80);
  });

  // --- CASO 4: Sublocada → gera_financeiro = FALSE → tudo zero ---
  it('profissional sublocada → não gera comissão financeira', () => {
    const item: ItemComanda = {
      tipo: 'principal',
      servico: makeServico(),
      reguaAplicada: makeRegra(),
      executanteId: 'joana-sublocada',
      fornecedorId: null,
      valorFinal: 100,
      sublocada: true, // flag especial
    };

    const resultado = calcularItemComissao(item);

    resultado.beneficiarios.forEach(b => {
      expect(b.valor).toBe(0);
    });
  });

  // --- CASO 5: Desconto com régua diferente ---
  it('desconto aplica régua de promoção com percentuais próprios', () => {
    const reguaPromo = makeRegra({
      id: 'regra-promo',
      nome: 'Promoção',
      percentualA: 15,
      percentualB: 15,
      percentualC: 70,
    });

    const item: ItemComanda = {
      tipo: 'principal',
      servico: makeServico({ reguas: [makeRegra(), reguaPromo] }),
      reguaAplicada: reguaPromo,
      executanteId: 'maria',
      fornecedorId: null,
      valorFinal: 80, // pagou 80, não 100
    };

    const resultado = calcularItemComissao(item);

    expect(resultado.valorItem).toBe(80);
    const salao = resultado.beneficiarios.find(b => b.tipo === 'salao')!;
    const execucao = resultado.beneficiarios.find(b => b.tipo === 'execucao')!;
    expect(salao.valor).toBe(24); // (15+15)% de 80
    expect(execucao.valor).toBe(56); // 70% de 80
  });

  // --- CASO 6: Adicional herda percentual do principal ---
  it('adicional com modo "herda" usa percentuais do serviço principal', () => {
    const reguaPrincipal = makeRegra({ percentualA: 20, percentualB: 20, percentualC: 60 });

    const item: ItemComanda = {
      tipo: 'adicional',
      adicional: makeAdicional({ modoComissao: 'herda', preco: 30 }),
      reguaPrincipal: reguaPrincipal,
      reguaPropria: null,
      executanteId: 'maria',
      fornecedorId: null,
    };

    const resultado = calcularItemComissao(item);

    expect(resultado.valorItem).toBe(30);
    const salao = resultado.beneficiarios.find(b => b.tipo === 'salao')!;
    const execucao = resultado.beneficiarios.find(b => b.tipo === 'execucao')!;
    expect(salao.valor).toBe(12); // (20+20)% de 30
    expect(execucao.valor).toBe(18); // 60% de 30
  });

  // --- CASO 7: Adicional com valor fixo em R$ ---
  it('adicional com modo "fixo" → valor fixo pro profissional, resto pro salão', () => {
    const item: ItemComanda = {
      tipo: 'adicional',
      adicional: makeAdicional({ modoComissao: 'fixo', preco: 30, valorFixo: 10 }),
      reguaPrincipal: makeRegra(),
      reguaPropria: null,
      executanteId: 'maria',
      fornecedorId: null,
    };

    const resultado = calcularItemComissao(item);

    expect(resultado.valorItem).toBe(30);
    const salao = resultado.beneficiarios.find(b => b.tipo === 'salao')!;
    const execucao = resultado.beneficiarios.find(b => b.tipo === 'execucao')!;
    expect(execucao.valor).toBe(10); // valor fixo
    expect(salao.valor).toBe(20); // resto vai 100% pro salão
  });

  // --- CASO 8: Armadilha semântica — desconto NÃO atinge adicional ---
  it('desconto no principal não afeta o valor do adicional', () => {
    const item: ItemComanda = {
      tipo: 'adicional',
      adicional: makeAdicional({ modoComissao: 'herda', preco: 30 }),
      reguaPrincipal: makeRegra(),
      reguaPropria: null,
      executanteId: 'maria',
      fornecedorId: null,
      // valorFinal do adicional é sempre o preco do adicional
      // desconto só afeta o principal
    };

    const resultado = calcularItemComissao(item);
    expect(resultado.valorItem).toBe(30); // preço cheio do adicional
  });
});

describe('Motor de Comissão — fecharAtendimento (integração)', () => {

  it('cenario completo: principal + adicional com valor fixo, exec=fornecedora', () => {
    const items: ItemComanda[] = [
      {
        tipo: 'principal',
        servico: makeServico(),
        reguaAplicada: makeRegra({ percentualA: 20, percentualB: 20, percentualC: 60 }),
        executanteId: 'maria',
        fornecedorId: 'maria', // mesma pessoa
        valorFinal: 100,
      },
      {
        tipo: 'adicional',
        adicional: makeAdicional({ modoComissao: 'fixo', preco: 30, valorFixo: 10 }),
        reguaPrincipal: makeRegra(),
        reguaPropria: null,
        executanteId: 'maria',
        fornecedorId: null,
      },
    ];

    const resultado = fecharAtendimento(items);

    // Faturamento = 100 + 30 = 130
    expect(resultado.totalFaturamento).toBe(130);

    // Salão = 20 (principal) + 20 (adicional restante) = 40
    expect(resultado.totalSalao).toBe(40);

    // Maria = 80 (B+C principal) + 10 (adicional fixo) = 90
    expect(resultado.totalProfissionais['maria']).toBe(90);

    // Ledger deve ter entradas
    expect(resultado.ledger.length).toBeGreaterThan(0);
  });
});

// --- Helpers ---

function profissionalIdNull(beneficiario: { profissionalId: string | null }): boolean {
  return beneficiario.profissionalId === null;
}