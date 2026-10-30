import { maisDias } from './balcao'
export async function montarSugestaoRetorno(input:{ultima:string;hoje:string;cicloDias:number;janelaDias:number},load:(data:string)=>Promise<{horarios?:{inicio:string;profissionalId:string}[]}>) {
 const preferida=maisDias(input.ultima,input.cicloDias),inicio=preferida>input.hoje?preferida:input.hoje,fim=maisDias(input.hoje,input.janelaDias)
 const horarios:string[]=[]
 for(let dia=inicio;dia<=fim&&horarios.length<3;dia=maisDias(dia,1)) {
  const horario=(await load(dia)).horarios?.[0]
  if(horario)horarios.push(horario.inicio)
 }
 return {cicloDias:input.cicloDias,ritmoSemanas:Math.max(1,Math.round(input.cicloDias/7)),horarios}
}
