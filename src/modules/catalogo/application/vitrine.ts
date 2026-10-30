type Ref = {id:string;nome:string}
type Servico = {id:string;nome:string;categoria:string|null;preco:number;duracaoMin:number;descricao:string|null;fotos:string[];adicionais:{id:string;nome:string;preco:number;duracaoMin:number}[];profissionais:Ref[];totalPedidos:number}
type Salao = {nome:string;slug:string;endereco:string|null;comoChegar:string|null;comodidades:string[];timeZone:string|null;abertoHoje:{abre:string;fecha:string}|null}
export async function montarVitrine(dados:{salao:Salao;servicos:Servico[]}, proximo:(id:string)=>Promise<string|null>, hojeAindaTem:string[] = []) {
 const visiveis=dados.servicos.filter(s=>s.fotos.length>0)
 const max=Math.max(0,...visiveis.map(s=>s.totalPedidos))
 const servicos=await Promise.all(visiveis.map(async ({totalPedidos,...s})=>({...s,categoria:s.categoria??'outro',maisPedido:max>0 && totalPedidos===max,proximoHorario:await proximo(s.id)})))
 return {salao:dados.salao,hojeAindaTem:[...new Set(hojeAindaTem)].sort().slice(0,4),categorias:[{id:'unhas',nome:'Unhas'},{id:'cabelo',nome:'Cabelo'},{id:'cilios',nome:'Cílios'},{id:'sobrancelha',nome:'Sobrancelha'},{id:'outro',nome:'Outro'}],servicos}
}
