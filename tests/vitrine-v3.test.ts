import { describe, expect, it } from 'vitest'
import { calcularDiaDisponivel } from '@/modules/agenda/application/queries/disponibilidade-v3'

const base = {
 data:'2026-10-29', hoje:'2026-10-29', agora:'2026-10-29T08:00', janelaDias:60, antecedenciaMin:120,
 funcionamento:{abreMin:480,fechaMin:720}, feriado:null, duracaoMin:60,
 profissionais:[{id:'p',escala:[] as {diaSemana:number;abreMin:number|null;fechaMin:number|null}[]}], agendamentos:[],
}
describe('disponibilidade v3', () => {
 it('respeita antecedência, duração e determina o nível pelos horários livres', () => {
  const result=calcularDiaDisponivel(base)
  expect(result.horarios.map(x=>x.inicio)).toEqual(['2026-10-29T10:00','2026-10-29T10:30','2026-10-29T11:00'])
  expect(result.nivel).toBe('pouco')
  expect(calcularDiaDisponivel({...base,agora:'2026-10-29T06:00'}).nivel).toBe('livre')
 })
 it('respeita folga, feriados e janela sem oferecer horários', () => {
  const folga={...base,profissionais:[{id:'p',escala:[{diaSemana:4,abreMin:null,fechaMin:null}]}]}
  expect(calcularDiaDisponivel(folga).horarios).toEqual([])
  expect(calcularDiaDisponivel({...base,feriado:{fechado:true,abreMin:null,fechaMin:null}}).nivel).toBe('fechado')
  expect(calcularDiaDisponivel({...base,data:'2027-02-01'}).horarios).toEqual([])
 })
 it('exclui conflitos com a profissional e limita fim ao expediente', () => {
  const result=calcularDiaDisponivel({...base,agendamentos:[{profissionalId:'p',inicioMin:600,duracaoMin:60}]})
  expect(result.horarios.map(x=>x.inicio)).toEqual(['2026-10-29T11:00'])
 })
})
it('aplica antecedência em instantes reais quando o fuso atravessa horário de verão', () => {
 const result=calcularDiaDisponivel({...base,data:'2018-11-04',hoje:'2018-11-03',agora:'2018-11-03T23:30',timeZone:'America/Sao_Paulo',agoraInstant:new Date('2018-11-04T02:30:00Z'),antecedenciaMin:120,funcionamento:{abreMin:60,fechaMin:300},duracaoMin:30})
 expect(result.horarios[0]?.inicio).toBe('2018-11-04T02:30')
})
it('valida escala sem misturar folga parcial, horários inválidos ou dias duplicados', async () => {
 const { validarEscala } = await import('@/modules/identidade/application/escala')
 expect(validarEscala({dias:[]})).toEqual([])
 expect(validarEscala({dias:[{diaSemana:1,abreMin:null,fechaMin:null}]})).toHaveLength(1)
 for(const dias of [[{diaSemana:1,abreMin:600,fechaMin:null}],[{diaSemana:7,abreMin:0,fechaMin:60}],[{diaSemana:1,abreMin:100,fechaMin:99}],[{diaSemana:1,abreMin:null,fechaMin:null},{diaSemana:1,abreMin:null,fechaMin:null}]]) expect(()=>validarEscala({dias})).toThrow()
})
it('armazenamento em memória mantém imagens separadas por caminho e as remove', async () => {
 const { ArmazenamentoFotosMemoria } = await import('@/modules/catalogo/infrastructure/ArmazenamentoFotosMemoria')
 const storage=new ArmazenamentoFotosMemoria()
 await storage.gravar('salons/s/servicos/a/1.webp',Buffer.from('imagem'))
 expect(await storage.url('salons/s/servicos/a/1.webp')).toBe('data:image/webp;base64,aW1hZ2Vt')
 expect(await storage.url('salons/outro/servicos/a/1.webp')).toBeNull()
 await storage.remover('salons/s/servicos/a/1.webp')
 expect(await storage.url('salons/s/servicos/a/1.webp')).toBeNull()
})
it('escolhe posição disponível e rejeita quarta foto ou reordenação incompleta', async () => {
 const { proximaOrdem, validarOrdemFotos } = await import('@/modules/catalogo/application/fotos')
 expect(proximaOrdem([1,3])).toBe(2)
 expect(()=>proximaOrdem([1,2,3])).toThrow()
 expect(validarOrdemFotos(['b','a'],['a','b'])).toEqual(['b','a'])
 expect(()=>validarOrdemFotos(['a','a'],['a','b'])).toThrow()
 expect(()=>validarOrdemFotos(['a'],['a','b'])).toThrow()
})
it('conta um horário compartilhado por duas profissionais uma vez no nível mensal', () => {
 const result=calcularDiaDisponivel({...base,agora:'2026-10-29T08:30',profissionais:[{id:'p',escala:[]},{id:'q',escala:[]}]})
 expect(result.horarios).toHaveLength(4)
 expect(result.nivel).toBe('pouco')
})
it('exige declaração de autorização e arquivo não vazio', async () => {
 const { validarEnvioFoto } = await import('@/modules/catalogo/application/fotos')
 expect(()=>validarEnvioFoto('true',new Uint8Array([1]))).not.toThrow()
 expect(()=>validarEnvioFoto('false',new Uint8Array([1]))).toThrow()
 expect(()=>validarEnvioFoto('true',new Uint8Array())).toThrow()
})
it('rejeita lista de habilitações inválida ou com duplicatas', async () => {
 const { validarHabilitacoes } = await import('@/modules/catalogo/application/fotos')
 expect(validarHabilitacoes({servicoIds:['a','b']})).toEqual(['a','b'])
 expect(()=>validarHabilitacoes({servicoIds:['a','a']})).toThrow()
 expect(()=>validarHabilitacoes({servicoIds:[3]})).toThrow()
})
it('vitrine inclui serviços sem foto e usa os dados públicos do salão', async () => {
 const { montarVitrine } = await import('@/modules/catalogo/application/vitrine')
 const result=await montarVitrine({salao:{nome:'Salão',slug:'s',endereco:'Rua A',comoChegar:null,comodidades:['Wi-Fi'],timeZone:'America/Sao_Paulo',abertoHoje:null},servicos:[{id:'1',nome:'Corte',categoria:null,preco:25,duracaoMin:30,descricao:null,fotos:['foto'],adicionais:[],profissionais:[],totalPedidos:1},{id:'2',nome:'Sem foto',categoria:'unhas',preco:10,duracaoMin:30,descricao:null,fotos:[],adicionais:[],profissionais:[],totalPedidos:0}]},async()=>null)
 expect(result.salao.endereco).toBe('Rua A')
 expect(result.servicos.map(s=>s.id)).toEqual(['1','2'])
 expect(result.servicos[1]).toMatchObject({fotos:[],proximoHorario:null})
 expect(result.servicos[0]).toMatchObject({categoria:'outro',fotos:['foto']})
})
it('recusa quarta foto e acesso a serviço de outro salão dentro da transação', async () => {
 const { vi }=await import('vitest')
 const sharp=(await import('sharp')).default
 const bytes=await sharp({create:{width:20,height:25,channels:3,background:'red'}}).png().toBuffer()
 let permitido=true
 const tx={usuario:{findUnique:async()=>({papel:'gestor',profissionalId:null})},servico:{findFirst:async()=>permitido?{id:'s'}:null},servicoFoto:{findMany:async()=>[{ordem:1},{ordem:2},{ordem:3}],create:vi.fn()}}
 vi.doMock('@/lib/db',()=>({db:{}}))
 vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async (_:unknown,fn:(arg:typeof tx)=>unknown)=>fn(tx)}))
 const {adicionarFoto}=await import('@/modules/catalogo/infrastructure/PrismaFotosV3')
 const ctx={salonId:'salao',userId:'u',role:'gestor' as const,profissionalId:null}
 await expect(adicionarFoto(ctx,'s','true',bytes)).rejects.toMatchObject({code:'LIMITE_FOTOS',statusCode:409})
 permitido=false
 await expect(adicionarFoto(ctx,'de-outro-salao','true',bytes)).rejects.toMatchObject({statusCode:404})
 expect(tx.servicoFoto.create).not.toHaveBeenCalled()
 vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx')
})
it('rotina de hoje considera folga na escala da profissional', async () => {
 const {montarHoje}=await import('@/modules/agenda/application/queries/balcao')
 const data={salon:{id:'s',timeZone:'America/Sao_Paulo',horaAbertura:480,horaFechamento:720},profissionais:[{id:'p',nome:'Ana'}],escalas:{p:[{diaSemana:4,abreMin:null,fechaMin:null}]},horarios:[],feriados:[],agendamentos:[],faltas:{}}
 const result=montarHoje(data,'2026-10-29',new Date('2026-10-29T12:00:00Z'))
 expect(result.equipe[0].status).toBe('folga')
 expect(result.lacunas).toEqual([])
 expect(result.ocupacaoPct).toBe(0)
})
it('disponibilidade consulta serviço e profissional por salão, inclui adicional e escala', async () => {
 const {vi}=await import('vitest')
 const professional=vi.fn(async(_query:{where:unknown})=>[{id:'p',escalas:[{diaSemana:4,abreMin:600,fechaMin:720}]}])
 const service=vi.fn(async(_query:{where:unknown})=>({id:'serv',duracaoMinutos:30,upsells:[{adicional:{id:'ad',duracaoMinutos:30}}]}))
 const db={salon:{findUnique:async()=>({id:'s',timeZone:'America/Sao_Paulo',janelaReservaDias:60,antecedenciaReservaMin:120,listaEsperaAtiva:true,horaAbertura:480,horaFechamento:720})},servico:{findFirst:service},reguaComissao:{findFirst:async()=>({id:'r1'})},profissional:{findMany:professional},horarioFuncionamento:{findMany:async()=>[]},feriado:{findMany:async()=>[]},listaEspera:{findMany:async()=>[]},agendamento:{findMany:async()=>[]}}
 vi.doMock('@/lib/db',()=>({db}))
 const {disponibilidadeV3}=await import('@/modules/agenda/infrastructure/PrismaDisponibilidadeV3')
 const result=await disponibilidadeV3({slug:'salon',servicoId:'serv',adicionais:['ad'],profissionalId:'p',data:'2026-10-29'},new Date('2026-10-29T11:00:00Z'))
 expect(result).toMatchObject({data:'2026-10-29',horarios:[{inicio:'2026-10-29T10:00',profissionalId:'p'},{inicio:'2026-10-29T10:30',profissionalId:'p'},{inicio:'2026-10-29T11:00',profissionalId:'p'}]})
 expect(service.mock.calls[0][0].where).toMatchObject({salonId:'s',id:'serv',ativo:true})
 expect(professional.mock.calls[0][0].where).toMatchObject({salonId:'s',id:'p',servicosHabilitados:{some:{salonId:'s',servicoId:'serv'}}})
 vi.doUnmock('@/lib/db')
})
it('recusa com 403 a exclusão de foto pertencente a outro salão', async () => {
 const {vi}=await import('vitest')
 const tx={usuario:{findUnique:async()=>({papel:'gestor',profissionalId:null})},servico:{findFirst:async()=>({id:'s'})},servicoFoto:{findUnique:async()=>({id:'foto',salonId:'outro',servicoId:'outro-servico',removidaEm:null}),update:vi.fn()}}
 vi.resetModules(); vi.doMock('@/lib/db',()=>({db:{}})); vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async (_:unknown,fn:(arg:typeof tx)=>unknown)=>fn(tx)}))
 const {removerFoto}=await import('@/modules/catalogo/infrastructure/PrismaFotosV3')
 await expect(removerFoto({salonId:'salao',userId:'u',role:'gestor',profissionalId:null},'s','foto')).rejects.toMatchObject({statusCode:403})
 expect(tx.servicoFoto.update).not.toHaveBeenCalled()
 vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx')
})
it('escala verifica identidade e vínculo com o salão antes de gravar', async () => {
 const {vi}=await import('vitest')
 let gestor=false
 const remover=vi.fn(), registrar=vi.fn()
 const tx={usuario:{findUnique:async()=>gestor?{papel:'gestor',profissionalId:null}:null},profissional:{findFirst:async()=>null},escalaProfissional:{deleteMany:remover},configuracaoHistorico:{create:registrar}}
 vi.resetModules();vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async (_:unknown,fn:(arg:typeof tx)=>unknown)=>fn(tx)}))
 const {salvarEscala}=await import('@/modules/identidade/infrastructure/PrismaEscalaRepository')
 const ctx={salonId:'salao',userId:'u',role:'gestor' as const,profissionalId:null}
 await expect(salvarEscala(ctx,'p',[])).rejects.toMatchObject({statusCode:403})
 gestor=true
 await expect(salvarEscala(ctx,'de-outro-salao',[])).rejects.toMatchObject({statusCode:404})
 expect(remover).not.toHaveBeenCalled();expect(registrar).not.toHaveBeenCalled()
 vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx')
})
it('foto processada é WebP em proporção 4:5 antes da persistência', async () => {
 const {vi}=await import('vitest');const sharp=(await import('sharp')).default
 const bytes=await sharp({create:{width:200,height:100,channels:3,background:'red'}}).png().toBuffer()
 const tx={usuario:{findUnique:async()=>({papel:'gestor',profissionalId:null})},servico:{findFirst:async()=>({id:'s'})},servicoFoto:{findMany:async()=>[],create:async({data}:{data:{ordem:number}})=>({id:'foto',ordem:data.ordem})}}
 vi.resetModules();vi.doMock('@/lib/db',()=>({db:{}}));vi.doMock('@/shared/serializable-retry/with-serializable-tx',()=>({withSerializableTx:async (_:unknown,fn:(arg:typeof tx)=>unknown)=>fn(tx)}))
 const {adicionarFoto}=await import('@/modules/catalogo/infrastructure/PrismaFotosV3')
 const result=await adicionarFoto({salonId:'salao',userId:'u',role:'gestor',profissionalId:null},'s','true',bytes)
 expect(result.url).toMatch(/^data:image\/webp;base64,/)
 const image=Buffer.from(result.url!.split(',')[1],'base64'), metadata=await sharp(image).metadata()
 expect(metadata.format).toBe('webp');expect(metadata.width! / metadata.height!).toBeCloseTo(4/5,1)
 vi.doUnmock('@/lib/db');vi.doUnmock('@/shared/serializable-retry/with-serializable-tx')
})
it('vitrine emite cookie individual sem compartilhá-lo no cache', async () => {
 const {vi}=await import('vitest')
 vi.stubEnv('JWT_SECRET','test-secret-with-at-least-32-characters')
 vi.doMock('next/cache',()=>({unstable_cache:(fn:unknown)=>fn}))
 vi.doMock('@/modules/catalogo',()=>({vitrinePublica:async()=>({servicos:[]})}))
 const {GET}=await import('@/app/api/vitrine/[slug]/route')
 const response=await GET(new Request('http://localhost/api/vitrine/s'),{params:Promise.resolve({slug:'s'})})
 expect(response.headers.get('Cache-Control')).toBe('private, no-store')
 expect(response.headers.get('Set-Cookie')).toContain('fechou-public-actor=')
 vi.doUnmock('@/modules/catalogo')
 vi.doUnmock('next/cache')
 vi.unstubAllEnvs()
})

it('consulta pública busca todos os serviços ativos do salão sem exigir foto', async () => {
 const {vi}=await import('vitest')
 const findMany=vi.fn(async(_query:unknown)=>[])
 vi.resetModules()
 vi.doMock('@/lib/db',()=>({db:{
  salon:{findUnique:async()=>({id:'s',slug:'s',nome:'Salão',timeZone:null,comodidades:[],horaAbertura:480,horaFechamento:1080,janelaReservaDias:60})},
  servico:{findMany},horarioFuncionamento:{findMany:async()=>[]},feriado:{findFirst:async()=>null},agendamento:{groupBy:async()=>[]},
 }}))
 try {
  const {carregarVitrine}=await import('@/modules/catalogo/infrastructure/PrismaVitrineV3')
  await carregarVitrine('s',new Date('2026-10-30T12:00:00Z'))
  expect(findMany.mock.calls[0]?.[0]).toMatchObject({where:{salonId:'s',ativo:true}})
  expect(findMany.mock.calls[0]?.[0]).toHaveProperty('where',{salonId:'s',ativo:true})
 } finally {vi.doUnmock('@/lib/db');vi.resetModules()}
})

it('vitrine calcula o próximo horário também para serviço sem foto', async () => {
 const {vi}=await import('vitest')
 vi.resetModules()
 vi.doMock('@/modules/catalogo/infrastructure/PrismaVitrineV3',()=>({carregarVitrine:async()=>({
  salao:{nome:'Salão',slug:'s',endereco:null,comoChegar:null,comodidades:[],timeZone:null,abertoHoje:null},hoje:'2026-10-30',janelaDias:1,
  servicos:[{id:'sem-foto',nome:'Corte',categoria:null,preco:25,duracaoMin:30,descricao:null,fotos:[],adicionais:[],profissionais:[],totalPedidos:0}],
 })}))
 vi.doMock('@/modules/agenda',()=>({disponibilidadePublicaV3:async(q:URLSearchParams)=>q.has('mes')?{dias:[{data:'2026-10-30',nivel:'livre'}]}:{horarios:[{inicio:'2026-10-30T14:00',profissionalId:'p'}]}}))
 try {
  const {vitrinePublica}=await import('@/modules/catalogo')
  const result=await vitrinePublica('s')
  expect(result.servicos).toHaveLength(1)
  expect(result.servicos[0]).toMatchObject({id:'sem-foto',fotos:[],proximoHorario:'2026-10-30T14:00'})
  expect(result.hojeAindaTem).toEqual(['2026-10-30T14:00'])
 } finally {vi.doUnmock('@/modules/catalogo/infrastructure/PrismaVitrineV3');vi.doUnmock('@/modules/agenda');vi.resetModules()}
})
it('vitrine informa o próximo horário de cada profissional',async()=>{
 const {vi}=await import('vitest');vi.resetModules()
 vi.doMock('@/modules/catalogo/infrastructure/PrismaVitrineV3',()=>({carregarVitrine:async()=>({salao:{nome:'Salão',slug:'s',endereco:null,comoChegar:null,whatsapp:'11999999999',comodidades:[],timeZone:null,abertoHoje:null},hoje:'2026-10-30',janelaDias:1,servicos:[{id:'c',nome:'Corte',categoria:null,preco:25,duracaoMin:30,descricao:null,fotos:[],adicionais:[],profissionais:[{id:'p1',nome:'Ana',especialidade:'Cabelo'},{id:'p2',nome:'Bia',especialidade:null}],totalPedidos:0}]})}))
 vi.doMock('@/modules/agenda',()=>({disponibilidadePublicaV3:async(q:URLSearchParams)=>q.has('mes')?{dias:[{data:'2026-10-30',nivel:'livre'},{data:'2026-10-31',nivel:'livre'}]}:{horarios:q.get('data')==='2026-10-30'?[{inicio:'2026-10-30T14:00',profissionalId:'p1'}]:[{inicio:'2026-10-31T09:00',profissionalId:'p2'}]}}))
 try{const {vitrinePublica}=await import('@/modules/catalogo');const result=await vitrinePublica('s');expect(result.salao.whatsapp).toBe('11999999999');expect(result.servicos[0].profissionais).toEqual([{id:'p1',nome:'Ana',especialidade:'Cabelo',proximoHorario:'2026-10-30T14:00'},{id:'p2',nome:'Bia',especialidade:null,proximoHorario:'2026-10-31T09:00'}])}finally{vi.doUnmock('@/modules/catalogo/infrastructure/PrismaVitrineV3');vi.doUnmock('@/modules/agenda');vi.resetModules()}
})
