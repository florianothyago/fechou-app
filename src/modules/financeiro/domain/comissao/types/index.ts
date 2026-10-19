// ============================================
// Domain Types — Motor de Comissão
// Zero dependência externa. Puro TypeScript.
// ============================================

export type TipoVinculo = 'comissionada' | 'sublocada' | 'dona_socia';

export type ModoComissaoAdicional = 'herda' | 'proprio' | 'fixo';

export type TipoBeneficiario = 'salao' | 'produto' | 'execucao' | 'auxiliar';

export type StatusAgendamento = 'agendado' | 'finalizado' | 'cancelado' | 'no_show';

export type FormaPagamento =
  | 'dinheiro'
  | 'pix'
  | 'debito'
  | 'credito_vista'
  | 'credito_parcelado';

// --- Réguas ---

export interface RegraComissao {
  id: string;
  nome: string; // "Preço Cheio", "Promoção"
  percentualA: number; // Salão
  percentualB: number; // Produto/Insumo
  percentualC: number; // Execução
}

// --- Serviço e Adicional ---

export interface ServicoPrincipal {
  id: string;
  nome: string;
  precoBase: number;
  duracaoMinutos: number;
  reguas: RegraComissao[];
}

export interface Adicional {
  id: string;
  nome: string;
  preco: number;
  duracaoMinutos: number;
  modoComissao: ModoComissaoAdicional;
  valorFixo: number; // só se modo = 'fixo'
  reguas: RegraComissao[]; // só se modo = 'proprio'
}

// --- Profissional ---

export interface Profissional {
  id: string;
  nome: string;
  tipoVinculo: TipoVinculo;
  geraFinanceiro: boolean;
}

// --- Comanda (input para o motor) ---

export interface ItemComandaPrincipal {
  tipo: 'principal';
  servico: ServicoPrincipal;
  reguaAplicada: RegraComissao;
  executanteId: string;
  fornecedorId: string | null; // null = salão fornece
  valorFinal: number; // pode ser menor que precoBase (desconto)
  sublocada?: boolean; // se true, não gera financeiro
}

export interface ItemComandaAdicional {
  tipo: 'adicional';
  adicional: Adicional;
  reguaPrincipal: RegraComissao; // usada se modo = 'herda'
  reguaPropria: RegraComissao | null; // usada se modo = 'proprio'
  executanteId: string;
  fornecedorId: string | null;
  sublocada?: boolean;
}

export type ItemComanda = ItemComandaPrincipal | ItemComandaAdicional;

// --- Saída do motor ---

export interface FatiaBeneficiario {
  tipo: TipoBeneficiario;
  profissionalId: string | null; // null = salão
  valor: number;
}

export interface ResultadoComissaoItem {
  itemTipo: 'principal' | 'adicional';
  itemId: string;
  reguaNome: string;
  valorItem: number;
  beneficiarios: FatiaBeneficiario[];
}

export interface ResultadoFecharAtendimento {
  comissoes: ResultadoComissaoItem[];
  totalFaturamento: number;
  totalSalao: number;
  totalProfissionais: Record<string, number>; // profissionalId -> valor total a creditar
  ledger: {
    tipo: 'receita' | 'comissao_profissional';
    profissionalId: string | null;
    valor: number;
    descricao: string;
  }[];
}