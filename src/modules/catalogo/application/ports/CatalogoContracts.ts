export interface ProfissionalInput {chavePix?:string|null;ativo?:boolean;aluguelVencimentoDia?:number;apelido?:string|null; whatsapp?:string|null; especialidade?:string|null; id?: string; nome?: string; tipoVinculo?: string; aluguelMensal?: number }
export interface ServicoInput {ativo?:boolean;categoria?:string|null;descricaoVitrine?:string|null; id?: string; nome?: string; precoBase?: number; duracaoMinutos?: number }
export interface AdicionalInput { id?: string; nome?: string; preco?: number; duracaoMinutos?: number; modoComissao?: string; valorFixo?: number }
export interface ReguaInput {servicoIds?:string[]; id?: string; tipo?: string; tipoId?: string; nome?: string; percentualA?: number; percentualB?: number; percentualC?: number }
export interface UpsellInput extends AdicionalInput { servicoId?: string; adicionalId?: string }
export interface ReguaDTO {servicos?:{id:string;nome:string}[]; id: string; nome: string; percentualA: number; percentualB: number; percentualC: number; tipo?: string; tipoId?: string; tipoNome?: string }
export interface ProfissionalDTO {chavePix?:string|null;apelido?:string|null;linkPessoal?:string;whatsapp?:string|null;especialidade?:string|null;servicoIds?:string[];regraRepasse?:{frequencia:string;diaSemana:number|null;hora:string|null}|null;acesso?:{status:string;conviteExpiraEm:string|null}; id: string; nome: string; tipoVinculo: string; geraFinanceiro: boolean; aluguelMensal: number }
export interface AdicionalDTO { id: string; nome: string; preco: number; duracaoMinutos: number; modoComissao: string; valorFixo: number; reguas?: ReguaDTO[] }
export interface ServicoDTO {categoria?:string|null;descricaoVitrine?:string|null;fotos?:{id:string;url:string|null;ordem:number}[];profissionais?:{id:string;nome:string}[]; id: string; nome: string; precoBase: number; duracaoMinutos: number; upsells?: AdicionalDTO[]; reguas?: ReguaDTO[] }
export interface ReguasDTO { servicos: ReguaDTO[]; adicionais: ReguaDTO[] }
export interface ServicosProfissionalDTO { servicos: (ServicoDTO & { totalExecucoes: number })[]; totalServicosSalao: number }
export interface CatalogoId { id: string }
export interface RemoverReguaInput extends CatalogoId { tipo: string }
export interface DesvincularUpsellInput { servicoId: string; adicionalId: string }
export interface CatalogoSuccess { ok: boolean }
export interface CatalogProfessionalRow extends ProfissionalDTO { salonId: string; ativo: boolean }
export interface CatalogServiceRow extends ServicoDTO { salonId: string; ativo: boolean }
export interface CatalogExtraRow extends AdicionalDTO { salonId: string; ativo: boolean }
export interface ProfessionalWrite {chavePix?:string|null;ativo?:boolean;aluguelVencimentoDia?:number;apelido?:string|null;whatsapp?:string|null;especialidade?:string|null; nome: string; tipoVinculo: 'comissionada' | 'sublocada'; geraFinanceiro: boolean; aluguelMensal: number }
export interface ServiceWrite {ativo?:boolean;categoria?:string|null;descricaoVitrine?:string|null; nome: string; precoBase: number; duracaoMinutos: number }
export interface ExtraWrite { nome: string; preco: number; duracaoMinutos: number; modoComissao: 'herda' | 'proprio' | 'fixo'; valorFixo: number }
export interface RuleWrite { nome: string; percentualA: number; percentualB: number; percentualC: number }
export type RuleTarget = { tipo: 'servico'; id: string } | { tipo: 'adicional'; id: string }
export interface CatalogoTx {
 setRuleServices?(id:string,servicoIds:string[]):Promise<void>

 professional(id: string): Promise<CatalogProfessionalRow | null>
 service(id: string): Promise<CatalogServiceRow | null>
 extra(id: string): Promise<CatalogExtraRow | null>
 rule(target: RuleTarget, id: string): Promise<ReguaDTO | null>
 pendingByProfessional(id: string): Promise<number>
 pendingByService(id: string): Promise<number>
 insertProfessional(value: ProfessionalWrite): Promise<ProfissionalDTO>
 updateProfessional(id: string, value: Partial<ProfessionalWrite>): Promise<ProfissionalDTO>
 deactivateProfessional(id: string): Promise<void>
 insertService(value: ServiceWrite): Promise<ServicoDTO>
 updateService(id: string, value: Partial<ServiceWrite>): Promise<ServicoDTO>
 deactivateService(id: string): Promise<void>
 insertExtra(value: ExtraWrite): Promise<AdicionalDTO>
 updateExtra(id: string, value: Partial<ExtraWrite>): Promise<AdicionalDTO>
 deactivateExtra(id: string): Promise<void>
 insertRule(target: RuleTarget, value: RuleWrite): Promise<ReguaDTO>
 updateRule(target: RuleTarget, id: string, value: Partial<RuleWrite>): Promise<ReguaDTO>
 deleteRule(target: RuleTarget, id: string): Promise<void>
 hasUpsell(servicoId: string, adicionalId: string): Promise<boolean>
 linkUpsell(servicoId: string, adicionalId: string): Promise<void>
 unlinkUpsell(servicoId: string, adicionalId: string): Promise<void>
}
