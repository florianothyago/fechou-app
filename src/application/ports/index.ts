// ============================================
// Ports — Interfaces de contrato (Application Layer)
// Nenhuma dependência de Prisma ou framework.
// Infrastructure implementa estas interfaces.
// ============================================

import type {
  ResultadoComissaoItem,
  ResultadoFecharAtendimento,
} from '@/domain/comissao/types';

// --- Dados de entrada para fechar atendimento ---

export interface FecharAtendimentoInput {
  agendamentoId: string;
  reguaId: string;
  formaPagamento: string;
  valorTotal: number;
  valorGorjeta: number;
}

// --- Dados que o Use Case precisa buscar ---

export interface DadosAgendamento {
  id: string;
  salonId: string;
  status: string;
  servicoId: string;
  servicoNome: string;
  precoBase: number;
  profissionalId: string;
  profissionalNome: string;
  profissionalTipoVinculo: string;
  profissionalGeraFinanceiro: boolean;
  clienteId: string;
  clienteNome: string;
}

export interface DadosAdicional {
  id: string;
  adicionalId: string;
  adicionalNome: string;
  adicionalPreco: number;
  adicionalDuracao: number;
  adicionalModoComissao: string;
  adicionalValorFixo: number;
  profissionalId: string;
  fornecedorId: string | null;
}

export interface DadosRegua {
  id: string;
  nome: string;
  percentualA: number;
  percentualB: number;
  percentualC: number;
}

// --- Contratos de Repository ---

export interface AgendamentoRepository {
  buscarPorId(id: string): Promise<DadosAgendamento | null>;
  buscarAdicionais(agendamentoId: string): Promise<DadosAdicional[]>;
  atualizarStatus(id: string, status: string): Promise<void>;
}

export interface ReguaRepository {
  buscarPorServicoId(servicoId: string): Promise<DadosRegua[]>;
  buscarPorAdicionalId(adicionalId: string): Promise<DadosRegua[]>;
}

export interface ComissaoWriter {
  salvar(resultado: ResultadoFecharAtendimento, agendamentoId: string, salonId: string): Promise<void>;
}

export interface PagamentoWriter {
  salvar(data: {
    agendamentoId: string;
    formaPagamento: string;
    valorTotal: number;
    valorServicos: number;
    valorGorjeta: number;
  }): Promise<void>;
}

export interface SaldoProfissionalUpdater {
  creditar(profissionalId: string, valor: number): Promise<void>;
}