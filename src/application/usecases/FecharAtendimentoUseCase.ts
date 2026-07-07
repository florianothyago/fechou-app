// ============================================
// Use Case: Fechar Atendimento
// Orquestra Domain + Ports. Não depende de Prisma.
// ============================================

import { fecharAtendimento as calcularComissoes } from '@/domain/comissao/ComissionEngine';
import type { ItemComanda, RegraComissao, ServicoPrincipal, Adicional } from '@/domain/comissao/types';
import type {
  FecharAtendimentoInput,
  AgendamentoRepository,
  ReguaRepository,
  ComissaoWriter,
  PagamentoWriter,
  SaldoProfissionalUpdater,
} from '../ports';

export class FecharAtendimentoUseCase {
  constructor(
    private agendamentoRepo: AgendamentoRepository,
    private reguaRepo: ReguaRepository,
    private comissaoWriter: ComissaoWriter,
    private pagamentoWriter: PagamentoWriter,
    private saldoUpdater: SaldoProfissionalUpdater,
  ) {}

  async execute(input: FecharAtendimentoInput): Promise<{
    sucesso: boolean;
    mensagem: string;
    faturamento: number;
    lucroSalao: number;
    profissionaisCredito: Record<string, number>;
  }> {
    // 1. Buscar agendamento
    const agendamento = await this.agendamentoRepo.buscarPorId(input.agendamentoId);
    if (!agendamento) {
      return { sucesso: false, mensagem: 'Agendamento não encontrado.', faturamento: 0, lucroSalao: 0, profissionaisCredito: {} };
    }

    // 2. Validar status — só pode fechar AGENDADO
    if (agendamento.status !== 'agendado') {
      return { sucesso: false, mensagem: `Agendamento já está ${agendamento.status}.`, faturamento: 0, lucroSalao: 0, profissionaisCredito: {} };
    }

    // 3. Buscar régua aplicada (se não informada, usa a primeira disponível)
    const reguas = await this.reguaRepo.buscarPorServicoId(agendamento.servicoId);
    let regua = reguas.find(r => r.id === input.reguaId);
    if (!regua && reguas.length > 0) {
      regua = reguas[0]; // MVP: primeira régua (Preço Cheio)
    }
    if (!regua) {
      return { sucesso: false, mensagem: 'Régua de comissão não encontrada para este serviço.', faturamento: 0, lucroSalao: 0, profissionaisCredito: {} };
    }

    // 4. Buscar adicionais vinculados
    const adicionaisVinculo = await this.agendamentoRepo.buscarAdicionais(input.agendamentoId);

    // 5. Montar itens da comanda para o motor
    const isSublocada = agendamento.profissionalTipoVinculo === 'sublocada';
    const reguaDomain: RegraComissao = {
      id: regua.id,
      nome: regua.nome,
      percentualA: regua.percentualA,
      percentualB: regua.percentualB,
      percentualC: regua.percentualC,
    };

    const servicoDomain: ServicoPrincipal = {
      id: agendamento.servicoId,
      nome: agendamento.servicoNome,
      precoBase: agendamento.precoBase,
      duracaoMinutos: 0,
      reguas: reguas.map(r => ({ id: r.id, nome: r.nome, percentualA: r.percentualA, percentualB: r.percentualB, percentualC: r.percentualC })),
    };

    const itemPrincipal: ItemComanda = {
      tipo: 'principal',
      servico: servicoDomain,
      reguaAplicada: reguaDomain,
      executanteId: agendamento.profissionalId,
      fornecedorId: null, // MVP: salão fornece. V2+ pode vir do cadastro
      valorFinal: input.valorTotal, // pode ter desconto
      sublocada: isSublocada,
    };

    const items: ItemComanda[] = [itemPrincipal];

    // 6. Montar adicionais
    for (const vinculo of adicionaisVinculo) {
      const reguasAdicional = await this.reguaRepo.buscarPorAdicionalId(vinculo.adicionalId);
      const reguaAdicionalDomain = reguasAdicional.length > 0 ? {
        id: reguasAdicional[0].id,
        nome: reguasAdicional[0].nome,
        percentualA: reguasAdicional[0].percentualA,
        percentualB: reguasAdicional[0].percentualB,
        percentualC: reguasAdicional[0].percentualC,
      } : null;

      const adicionalDomain: Adicional = {
        id: vinculo.adicionalId,
        nome: vinculo.adicionalNome,
        preco: vinculo.adicionalPreco,
        duracaoMinutos: vinculo.adicionalDuracao,
        modoComissao: vinculo.adicionalModoComissao as Adicional['modoComissao'],
        valorFixo: vinculo.adicionalValorFixo,
        reguas: reguasAdicional.map(r => ({ id: r.id, nome: r.nome, percentualA: r.percentualA, percentualB: r.percentualB, percentualC: r.percentualC })),
      };

      items.push({
        tipo: 'adicional',
        adicional: adicionalDomain,
        reguaPrincipal: reguaDomain, // se herda
        reguaPropria: vinculo.adicionalModoComissao === 'proprio' ? reguaAdicionalDomain : null,
        executanteId: vinculo.profissionalId,
        fornecedorId: vinculo.fornecedorId,
        sublocada: isSublocada,
      });
    }

    // 7. Calcular comissões (Domain puro)
    const resultado = calcularComissoes(items);

    // 8. Se não gera financeiro (sublocada), pula comissões mas registra pagamento
    if (isSublocada) {
      // Atualiza status
      await this.agendamentoRepo.atualizarStatus(input.agendamentoId, 'finalizado');
      return {
        sucesso: true,
        mensagem: 'Atendimento finalizado. Profissional sublocada — sem comissão gerada.',
        faturamento: 0,
        lucroSalao: 0,
        profissionaisCredito: {},
      };
    }

    // 9. Persistir comissões (Infrastructure)
    await this.comissaoWriter.salvar(resultado, input.agendamentoId, agendamento.salonId);

    // 10. Persistir pagamento (Infrastructure)
    const valorServicos = resultado.totalFaturamento;
    await this.pagamentoWriter.salvar({
      agendamentoId: input.agendamentoId,
      formaPagamento: input.formaPagamento,
      valorTotal: input.valorTotal,
      valorServicos,
      valorGorjeta: input.valorGorjeta,
    });

    // 11. Atualizar saldo dos profissionais (Infrastructure)
    for (const [profId, valor] of Object.entries(resultado.totalProfissionais)) {
      if (valor > 0) {
        await this.saldoUpdater.creditar(profId, valor);
      }
    }

    // 12. Atualizar status do agendamento
    await this.agendamentoRepo.atualizarStatus(input.agendamentoId, 'finalizado');

    return {
      sucesso: true,
      mensagem: 'Atendimento fechado. Comissões calculadas.',
      faturamento: resultado.totalFaturamento,
      lucroSalao: resultado.totalSalao,
      profissionaisCredito: resultado.totalProfissionais,
    };
  }
}