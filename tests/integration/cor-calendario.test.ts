import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { GET as vitrine } from '@/app/api/vitrine/[slug]/route'
import { fotosMemoria } from '@/modules/catalogo/infrastructure/ArmazenamentoFotosMemoria'
import { POST as criar } from '@/app/api/agenda/route'
import { GET as disponibilidadeHttp } from '@/app/api/agenda/disponibilidade/route'
import { GET as publicGet, POST as publicPost } from '@/app/api/agendar/[slug]/route'
import { PUT as publicReschedule } from '@/app/api/agenda/reagendar-publico/route'
import { POST as publicCancel } from '@/app/api/agenda/[id]/cancelar-link/route'
import { civilDateTimeToInstant, toCivilDateTime, toIanaTimeZone } from '@/shared/civil-time'
import { ProcessarVagaListaEsperaUseCase } from '@/modules/agenda/application/use-cases/ListaEsperaUseCases'
import { PrismaListaEspera } from '@/modules/agenda/infrastructure/PrismaListaEspera'
import type { EsperaRepository } from '@/modules/agenda/application/ports/ListaEspera'
import { disponibilidadeV3 } from '@/modules/agenda/infrastructure/PrismaDisponibilidadeV3'
import { cleanupSalon, financialFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() {
  const f = await financialFixture()
  salons.push(f.salon.id)
  return f
}
function request(f: Awaited<ReturnType<typeof fixture>>, dataHora: string, clienteId: string, key = randomUUID(), ofertaToken?: string) {
  return new Request('http://localhost/api/agenda', { method:'POST', headers:{'content-type':'application/json', 'x-salon-id':f.salon.id, 'x-user-id':f.manager.id, 'x-user-role':'gestor', 'idempotency-key':key}, body:JSON.stringify({profissionalId:f.profissional.id,servicoId:f.servico.id,clienteId,dataHora,...(ofertaToken?{ofertaToken}:{})}) })
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('COR-03 PostgreSQL', () => {
  afterEach(() => vi.useRealTimers())
  afterAll(async () => { for (const id of salons) await cleanupSalon(id); await db.$disconnect() })

  it('vitrine reflete alterações e reserva recusa serviço inativo', async () => {
    const f = await fixture()
    await db.profissionalServico.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})
    const params = {params:Promise.resolve({slug:f.salon.slug})}
    const read = async () => (await (await vitrine(new Request('http://localhost/api/vitrine/test'), params)).json()).servicos
    expect((await read()).find((s: {id:string}) => s.id === f.servico.id)).toBeDefined()
    const caminho = `${f.salon.id}/teste.webp`
    await fotosMemoria.gravar(caminho, new Uint8Array([1,2,3]))
    await db.servicoFoto.create({data:{salonId:f.salon.id,servicoId:f.servico.id,caminho,ordem:0,autorizacaoDeclaradaPor:'teste',autorizacaoEm:new Date()}})
    await db.servico.update({where:{id:f.servico.id},data:{nome:'Novo nome',precoBase:123}})
    expect((await read()).find((s: {id:string}) => s.id === f.servico.id)).toMatchObject({nome:'Novo nome',preco:123,fotos:['data:image/webp;base64,AQID']})
    const catalog = await publicGet(new Request(`http://localhost/api/agendar/${f.salon.slug}`),params)
    const cookie = catalog.headers.get('set-cookie')!.split(';')[0]
    await db.servico.update({where:{id:f.servico.id},data:{ativo:false}})
    expect((await read()).find((s: {id:string}) => s.id === f.servico.id)).toBeUndefined()
    const date = new Date(Date.now()+3*86400000).toISOString().slice(0,10)
    const response = await publicPost(new Request(`http://localhost/api/agendar/${f.salon.slug}`,{method:'POST',headers:{'content-type':'application/json',cookie,'idempotency-key':randomUUID()},body:JSON.stringify({profissionalId:f.profissional.id,servicoId:f.servico.id,dataHora:`${date}T10:00`,clienteNome:'Cliente teste',clienteTelefone:'11988887777'})}),params)
    expect(response.status).toBeGreaterThanOrEqual(400)
    expect(await db.agendamento.count({where:{salonId:f.salon.id,cliente:{nome:'Cliente teste'}}})).toBe(0)
    await fotosMemoria.remover(caminho)
  })

  it('TMP-03: serviço e adicional compõem duração nas vagas e na reserva pública', async () => {
    const f = await fixture()
    await db.salon.update({where:{id:f.salon.id},data:{horaAbertura:600,horaFechamento:780}})
    await db.profissionalServico.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})
    const extra = await db.adicional.create({data:{salonId:f.salon.id,nome:'Adicional 30 minutos',preco:20,duracaoMinutos:30}})
    await db.servicoAdicional.create({data:{servicoId:f.servico.id,adicionalId:extra.id}})
    const date = new Date(Date.now()+3*86400000).toISOString().slice(0,10)
    const slots = async (comExtra:boolean) => {
      const query = new URLSearchParams({slug:f.salon.slug,servicoId:f.servico.id,profissionalId:f.profissional.id,data:date,...(comExtra?{adicionais:extra.id}:{})})
      const response = await disponibilidadeHttp(new Request(`http://localhost/api/agenda/disponibilidade?${query}`))
      expect(response.status).toBe(200)
      return ((await response.json()) as {horarios:{inicio:string}[]}).horarios.map(h=>h.inicio)
    }
    expect(await slots(false)).toContain(`${date}T12:00`)
    expect(await slots(true)).not.toContain(`${date}T12:00`)
    expect(await slots(true)).toContain(`${date}T11:30`)
    const params={params:Promise.resolve({slug:f.salon.slug})}
    const catalog=await publicGet(new Request(`http://localhost/api/agendar/${f.salon.slug}`),params)
    expect(catalog.status).toBe(200)
    const cookie=catalog.headers.get('set-cookie')!.split(';')[0]
    const response=await publicPost(new Request(`http://localhost/api/agendar/${f.salon.slug}`,{method:'POST',headers:{'content-type':'application/json',cookie,'idempotency-key':randomUUID()},body:JSON.stringify({profissionalId:f.profissional.id,servicoId:f.servico.id,upsellIds:[extra.id],dataHora:`${date}T10:00`,clienteNome:'Cliente adicional',clienteTelefone:'11988887777'})}),params)
    expect(response.status,JSON.stringify(await response.clone().json())).toBe(201)
    const {id}=await response.json() as {id:string}
    const [stored]=await db.$queryRaw<Array<{data_hora:Date;servico_min:number;adicional_min:number;adicional_id:string;fim:Date}>>`SELECT a.data_hora,s.duracao_minutos AS servico_min,e.duracao_minutos AS adicional_min,aa.adicional_id,a.data_hora + (s.duracao_minutos + e.duracao_minutos) * interval '1 minute' AS fim FROM agendamentos a JOIN servicos s ON s.id=a.servico_id JOIN agendamentos_adicionais aa ON aa.agendamento_id=a.id JOIN adicionais e ON e.id=aa.adicional_id WHERE a.id=${id} AND a.salon_id=${f.salon.id}`
    expect(stored).toEqual({data_hora:new Date(`${date}T10:00:00Z`),servico_min:60,adicional_min:30,adicional_id:extra.id,fim:new Date(`${date}T11:30:00Z`)})
    expect(await slots(false)).not.toContain(`${date}T11:00`)
    expect(await slots(false)).toContain(`${date}T11:30`)
    expect(await slots(true)).toContain(`${date}T11:30`)
    expect(await slots(true)).not.toContain(`${date}T12:00`)
  })

  it.each([
    ['cancelar',-1,200], ['cancelar',0,200], ['cancelar',1,409],
    ['reagendar',-1,200], ['reagendar',0,200], ['reagendar',1,409],
  ] as const)('TMP-04: %s pelo link no prazo %+i ms retorna %i sem efeitos parciais', async (action,offset,status) => {
    const f = await fixture()
    await db.salon.update({where:{id:f.salon.id},data:{timeZone:'America/Sao_Paulo',limiteCancelamentoLinkMin:1440}})
    await db.profissionalServico.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})
    const date = new Date(Date.now()+4*86400000).toISOString().slice(0,10)
    const params={params:Promise.resolve({slug:f.salon.slug})}
    const publicResponse=await publicGet(new Request(`http://localhost/api/agendar/${f.salon.slug}`),params)
    expect(publicResponse.status).toBe(200)
    const cookie=publicResponse.headers.get('set-cookie')!.split(';')[0]
    const createdResponse=await publicPost(new Request(`http://localhost/api/agendar/${f.salon.slug}`,{method:'POST',headers:{'content-type':'application/json',cookie,'idempotency-key':randomUUID()},body:JSON.stringify({profissionalId:f.profissional.id,servicoId:f.servico.id,dataHora:`${date}T14:00`,clienteNome:'Cliente prazo link',clienteTelefone:'11988887777'})}),params)
    expect(createdResponse.status,JSON.stringify(await createdResponse.clone().json())).toBe(201)
    const created=await createdResponse.json() as {id:string;accessToken:string}
    expect(created.accessToken).toBeTruthy()
    const initialOperations=await db.idempotentOperation.count({where:{salonId:f.salon.id}})
    const initialEvents=await db.domainEventOutbox.count({where:{salonId:f.salon.id}})
    const appointmentInstant=civilDateTimeToInstant(toCivilDateTime(`${date}T14:00`),toIanaTimeZone('America/Sao_Paulo'))
    const deadline=new Date(appointmentInstant.getTime()-1440*60000+offset)
    vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(deadline)
    const key=randomUUID()
    const response=action==='cancelar'
      ? await publicCancel(new Request(`http://localhost/api/agenda/${created.id}/cancelar-link`,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${created.accessToken}`,'idempotency-key':key},body:JSON.stringify({motivo:'Teste de prazo'})}),{params:Promise.resolve({id:created.id})})
      : await publicReschedule(new Request('http://localhost/api/agenda/reagendar-publico',{method:'PUT',headers:{'content-type':'application/json','idempotency-key':key},body:JSON.stringify({accessToken:created.accessToken,agendamentoId:created.id,novaData:date,novaHora:'16:00'})}))
    vi.useRealTimers()
    expect(response.status,JSON.stringify(await response.clone().json())).toBe(status)
    if(status===409) expect(await response.json()).toMatchObject({code:'FORA_DO_PRAZO_LINK'})
    const [stored]=await db.$queryRaw<Array<{status:string;data_hora:Date}>>`SELECT status,data_hora FROM agendamentos WHERE id=${created.id} AND salon_id=${f.salon.id}`
    expect(stored).toEqual({status:status===200&&action==='cancelar'?'cancelado':'agendado',data_hora:new Date(`${date}T${status===200&&action==='reagendar'?'16':'14'}:00:00Z`)})
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(initialOperations+(status===200?1:0))
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(initialEvents+(status===200?1:0))
    expect(await db.agendamento.count({where:{salonId:f.salon.id,id:created.id}})).toBe(1)
  })

  it('TMP-08: workers concorrentes leem a mesma pendência e gravam uma única operação e evento', async () => {
    const f = await fixture()
    await db.profissionalServico.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})
    const date = new Date(Date.now()+3*86400000).toISOString().slice(0,10)
    const row = await db.listaEspera.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,servicoId:f.servico.id,profissionalId:f.profissional.id,data:date,periodo:'qualquer',posicao:1,status:'aguardando'}})
    const real = new PrismaListaEspera()
    let reads = 0
    let release!: () => void
    const bothRead = new Promise<void>(resolve => { release = resolve })
    const synchronized: EsperaRepository = {run: fn => real.run(tx => fn({...tx, listarPendentes: async salonId => {
      const rows = await tx.listarPendentes(salonId)
      if (++reads <= 2) { if (reads === 2) release(); await bothRead }
      return rows
    }}))}
    const now = new Date()
    const results = await Promise.all([new ProcessarVagaListaEsperaUseCase(synchronized,()=>now).execute(f.salon.id),new ProcessarVagaListaEsperaUseCase(synchronized,()=>now).execute(f.salon.id)])
    expect(results.sort()).toEqual([0,1])
    expect(reads).toBeGreaterThanOrEqual(2)
    const offer = await db.listaEspera.findUniqueOrThrow({where:{id:row.id}})
    expect(offer).toMatchObject({status:'avisada',avisadaEm:now,expiraEm:new Date(now.getTime()+1800000),reservadoAte:new Date(now.getTime()+1800000)})
    expect(offer.ofertaToken).toBeTruthy()
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id,operationScope:'lista-espera:avisar',operationId:row.id}})).toBe(1)
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id,aggregateId:row.id,eventType:'lista-espera.vaga'}})).toBe(1)
  })

  it('TMP-08: falha após evento reverte lista, operação e evento; retentativa grava uma oferta', async () => {
    const f = await fixture()
    await db.profissionalServico.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})
    const date = new Date(Date.now()+3*86400000).toISOString().slice(0,10)
    const row = await db.listaEspera.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,servicoId:f.servico.id,profissionalId:f.profissional.id,data:date,periodo:'qualquer',posicao:1,status:'aguardando'}})
    const real = new PrismaListaEspera(), now = new Date()
    let reachedAfterEvent = false
    const failing: EsperaRepository = {run: fn => real.run(tx => fn({...tx, avisar: async (...args) => {
      await tx.avisar(...args)
      reachedAfterEvent = true
      throw new Error('falha induzida após evento')
    }}))}
    await expect(new ProcessarVagaListaEsperaUseCase(failing,()=>now).execute(f.salon.id)).rejects.toThrow('falha induzida após evento')
    expect(reachedAfterEvent).toBe(true)
    expect(await db.listaEspera.findUniqueOrThrow({where:{id:row.id}})).toMatchObject({status:'aguardando',avisadaEm:null,expiraEm:null,reservadoAte:null,ofertaToken:null,inicioOferta:null,profissionalOfertaId:null,duracaoOfertaMin:null})
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id,operationScope:'lista-espera:avisar',operationId:row.id}})).toBe(0)
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id,aggregateId:row.id}})).toBe(0)
    expect(await new ProcessarVagaListaEsperaUseCase(real,()=>now).execute(f.salon.id)).toBe(1)
    expect(await db.listaEspera.findUniqueOrThrow({where:{id:row.id}})).toMatchObject({status:'avisada',avisadaEm:now,expiraEm:new Date(now.getTime()+1800000),reservadoAte:new Date(now.getTime()+1800000)})
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id,operationScope:'lista-espera:avisar',operationId:row.id}})).toBe(1)
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id,aggregateId:row.id,eventType:'lista-espera.vaga'}})).toBe(1)
  })

  it('TMP-05: duas criações simultâneas disputam uma vaga, perdedora sem recibo nem evento', async () => {
    const f = await fixture()
    const date = `${new Date(Date.now()+3*86400000).toISOString().slice(0,10)}T14:00`
    const results = await Promise.all([criar(request(f,date,f.cliente.id)),criar(request(f,date,f.cliente.id))])
    expect(results.map(r => r.status).sort()).toEqual([201,409])
    expect(await db.agendamento.count({where:{salonId:f.salon.id,dataHora:new Date(date+':00Z')}})).toBe(1)
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(1)
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(1)
  })

  it('TMP-08 worker: oferta real persiste atomicamente e disputa com terceira cliente respeita dona e expiração', async () => {
    const f = await fixture()
    await db.profissionalServico.create({ data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id} })
    const date = new Date(Date.now()+3*86400000).toISOString().slice(0,10)
    const row = await db.listaEspera.create({ data:{salonId:f.salon.id,clienteId:f.cliente.id,servicoId:f.servico.id,profissionalId:f.profissional.id,data:date,periodo:'qualquer',posicao:1,status:'aguardando'} })
    const third = await db.cliente.create({ data:{salonId:f.salon.id,nome:'Terceira concorrente',telefone:'11900001111'} })
    let now = new Date()
    const worker = new ProcessarVagaListaEsperaUseCase(new PrismaListaEspera(),()=>now)
    expect(await worker.execute(f.salon.id)).toBe(1)
    const offer = await db.listaEspera.findUniqueOrThrow({where:{id:row.id}})
    expect(offer.status).toBe('avisada')
    expect(offer.reservadoAte!.getTime()-offer.avisadaEm!.getTime()).toBe(30*60000)
    const slot = offer.inicioOferta!, token = offer.ofertaToken!
    const attempts = await Promise.all([criar(request(f,slot,f.cliente.id,randomUUID(),token)),criar(request(f,slot,third.id))])
    expect(attempts.map(r=>r.status)).toEqual([201,409])
    const [persisted] = await db.$queryRaw<Array<{cliente_id:string}>>`SELECT cliente_id FROM agendamentos WHERE salon_id=${f.salon.id} AND data_hora=${new Date(slot+'Z')}`
    expect(persisted.cliente_id).toBe(f.cliente.id)
    expect((await db.listaEspera.findUniqueOrThrow({where:{id:row.id}})).status).toBe('garantiu')
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(2)
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(2)

    const nextDate = new Date(new Date(date+'T00:00Z').getTime()+86400000).toISOString().slice(0,10)
    const expired = await db.listaEspera.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,servicoId:f.servico.id,profissionalId:f.profissional.id,data:nextDate,periodo:'qualquer',posicao:1,status:'aguardando'}})
    expect(await worker.execute(f.salon.id)).toBe(1)
    const expiring = await db.listaEspera.findUniqueOrThrow({where:{id:expired.id}})
    now = expiring.expiraEm!
    vi.useFakeTimers({toFake:['Date']}); vi.setSystemTime(now)
    const results = await Promise.all([criar(request(f,expiring.inicioOferta!,f.cliente.id,randomUUID(),expiring.ofertaToken!)),criar(request(f,expiring.inicioOferta!,third.id)),worker.execute(f.salon.id)])
    expect((results[0] as Response).status).toBe(409)
    expect((results[1] as Response).status).toBe(201)
    expect(results[2]).toBe(0)
    expect((await db.listaEspera.findUniqueOrThrow({where:{id:expired.id}})).status).toBe('expirou')
    expect(await db.agendamento.count({where:{salonId:f.salon.id,dataHora:new Date(expiring.inicioOferta!+'Z')}})).toBe(1)
    expect((await db.agendamento.findFirstOrThrow({where:{salonId:f.salon.id,dataHora:new Date(expiring.inicioOferta!+'Z')}})).clienteId).toBe(third.id)
  })

  it('TMP-08: reserva válida bloqueia terceira cliente e expiração exata libera vaga', async () => {
    const f = await fixture()
    await db.profissionalServico.create({data:{salonId:f.salon.id,profissionalId:f.profissional.id,servicoId:f.servico.id}})
    const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0,10)
    const instant = new Date(), expiry = new Date(instant.getTime() + 30 * 60000)
    const token = randomUUID()
    const offer = await db.listaEspera.create({data:{salonId:f.salon.id,clienteId:f.cliente.id,servicoId:f.servico.id,profissionalId:f.profissional.id,data:date,periodo:'qualquer',posicao:1,status:'avisada',avisadaEm:instant,expiraEm:expiry,reservadoAte:expiry,ofertaToken:token,inicioOferta:`${date}T14:00`,profissionalOfertaId:f.profissional.id,duracaoOfertaMin:60}})
    const other = await db.cliente.create({data:{salonId:f.salon.id,nome:'Outra cliente',telefone:'11111111111'}})
    const query = {slug:f.salon.slug,servicoId:f.servico.id,profissionalId:f.profissional.id,adicionais:[],data:date}
    const before = await disponibilidadeV3(query,new Date(expiry.getTime()-1))
    const exact = await disponibilidadeV3(query,expiry)
    expect(before.horarios?.map(h=>h.inicio)).not.toContain(`${date}T14:00`)
    expect(exact.horarios?.map(h=>h.inicio)).toContain(`${date}T14:00`)
    expect((await criar(request(f,`${date}T14:00`,other.id))).status).toBe(409)
    expect(await db.agendamento.count({where:{salonId:f.salon.id,dataHora:new Date(`${date}T14:00:00Z`)}})).toBe(0)
    expect(await db.idempotentOperation.count({where:{salonId:f.salon.id}})).toBe(0)
    expect(await db.domainEventOutbox.count({where:{salonId:f.salon.id}})).toBe(0)
    await db.listaEspera.update({where:{id:offer.id},data:{reservadoAte:new Date(Date.now()-1),expiraEm:new Date(Date.now()-1)}})
    expect((await criar(request(f,`${date}T14:00`,other.id))).status).toBe(201)
    expect(await db.agendamento.count({where:{salonId:f.salon.id,dataHora:new Date(`${date}T14:00:00Z`)}})).toBe(1)
  })
})
