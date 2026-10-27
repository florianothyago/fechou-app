export interface ProfissionalInput { id?: string; nome?: string; tipoVinculo?: string; aluguelMensal?: number }
export interface ServicoInput { id?: string; nome?: string; precoBase?: number; duracaoMinutos?: number }
export interface AdicionalInput { id?: string; nome?: string; preco?: number; duracaoMinutos?: number; modoComissao?: string; valorFixo?: number }
export interface ReguaInput { id?: string; tipo?: string; tipoId?: string; nome?: string; percentualA?: number; percentualB?: number; percentualC?: number }
export interface UpsellInput extends AdicionalInput { servicoId?: string; adicionalId?: string }
export interface ReguaDTO { id: string; nome: string; percentualA: number; percentualB: number; percentualC: number; tipo?: string; tipoId?: string; tipoNome?: string }
export interface ProfissionalDTO { id: string; nome: string; tipoVinculo: string; geraFinanceiro: boolean; aluguelMensal: number }
export interface AdicionalDTO { id: string; nome: string; preco: number; duracaoMinutos: number; modoComissao: string; valorFixo: number; reguas?: ReguaDTO[] }
export interface ServicoDTO { id: string; nome: string; precoBase: number; duracaoMinutos: number; upsells?: AdicionalDTO[]; reguas?: ReguaDTO[] }
export interface ReguasDTO { servicos: ReguaDTO[]; adicionais: ReguaDTO[] }
export interface ServicosProfissionalDTO { servicos: (ServicoDTO & { totalExecucoes: number })[]; totalServicosSalao: number }
export interface CatalogoId { id: string }
export interface RemoverReguaInput extends CatalogoId { tipo: string }
export interface DesvincularUpsellInput { servicoId: string; adicionalId: string }
export interface CatalogoSuccess { ok: boolean }
