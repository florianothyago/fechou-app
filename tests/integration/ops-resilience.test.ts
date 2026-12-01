import { spawnSync } from 'node:child_process'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { expurgarFotosRemovidas } from '@/modules/catalogo/infrastructure/expurgarFotosRemovidas'
import { MensagensV3 } from '@/modules/comunicacao/application/use-cases/MensagensV3'
import { PrismaMensagensV3 } from '@/modules/comunicacao/infrastructure/PrismaMensagensV3'
import { cleanupSalon, financialFixture } from '../helpers/postgres-fixtures'

const salons: string[] = []
async function fixture() {
  const f = await financialFixture()
  salons.push(f.salon.id)
  return f
}

function executar(script: string, args: string[] = [], databaseUrl = process.env.DATABASE_URL) {
  return spawnSync(process.env.BUN_BIN ?? 'bun', ['run', 'scripts/' + script, ...args], {
    encoding: 'utf8', timeout: 10_000,
    env: { ...process.env, DATABASE_URL: databaseUrl, FECHOU_WEBHOOK_DELIVERY_ENABLED: 'false' },
  })
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1')('recuperação de tarefas operacionais', () => {
  afterAll(async () => {
    for (const id of salons) await cleanupSalon(id)
    await db.$disconnect()
  })

  it('processa os demais salões, retorna 1 e reaplica a mesma competência sem duplicar', async () => {
    const bad = await fixture()
    const good = await fixture()
    const base = { ativa: true, descricao: 'Recorrente de teste', valorCentavos: 5000, diaDoMes: 31, origem: 'pix' }
    const falha = await db.despesaRecorrente.create({ data: { ...base, salonId: bad.salon.id, categoria: 'Categoria inválida' } })
    const correta = await db.despesaRecorrente.create({ data: { ...base, salonId: good.salon.id } })

    const parcial = executar('processar-despesas-recorrentes.ts', ['--mes=2024-02'])
    expect(parcial.status).toBe(1)
    expect(JSON.parse(parcial.stdout)).toMatchObject({ falhas: 1, processados: 1 })
    expect(parcial.stdout).not.toContain(bad.salon.id)

    await db.despesaRecorrente.update({ where: { id: falha.id }, data: { categoria: 'Outros' } })
    const recuperada = executar('processar-despesas-recorrentes.ts', ['--mes=2024-02'])
    expect(recuperada.status).toBe(0)
    expect(JSON.parse(recuperada.stdout)).toMatchObject({ falhas: 0, processados: 1 })
    expect(await db.despesa.findMany({ where: { recorrenteId: correta.id }, select: { competencia: true, pagaEm: true } }))
      .toEqual([{ competencia: '2024-02', pagaEm: new Date('2024-02-29T00:00:00Z') }])
  })

  it('filtra aniversários por dia e salão, respeita cooldown e insere sem duplicar', async () => {
    const f = await fixture()
    const { salon } = f
    await db.salon.update({ where: { id: salon.id }, data: { aniversarioAtivo: true, timeZone: 'America/Sao_Paulo', cooldownPromoDias: 15 } })
    const base = { salonId: salon.id, telefone: '11987654321', aniversarioDia: 2, aniversarioMes: 10 }
    const [today, fresh, cooldown] = await Promise.all([
      db.cliente.create({ data: { ...base, nome: 'Aniversário hoje' } }),
      db.cliente.create({ data: { ...base, nome: 'Outro dia', aniversarioDia: 3 } }),
      db.cliente.create({ data: { ...base, nome: 'Cooldown' } }),
    ])
    await db.mensagemDisparo.create({
      data: {
        salonId: salon.id, clienteId: cooldown.id, tipo: 'PROMOCAO', canal: 'WHATSAPP_LINK',
        status: 'ABERTA_WHATSAPP', abertaEm: new Date('2026-10-01T12:00Z'), conteudo: 'Teste',
        waMeUrl: '', telefoneDestino: base.telefone, chaveIdempotencia: 'cooldown-test',
      },
    })
    const app = new MensagensV3(new PrismaMensagensV3(), () => new Date('2026-10-02T12:00Z'))
    expect(await app.aniversarios(salon.id)).toEqual({ enfileiradas: 1 })
    expect(await app.aniversarios(salon.id)).toEqual({ enfileiradas: 0 })
    expect(await db.mensagemDisparo.findMany({
      where: { salonId: salon.id, tipo: 'ANIVERSARIO', clienteId: { in: [today.id, fresh.id, cooldown.id] } },
      select: { clienteId: true, status: true },
    })).toEqual([{ clienteId: today.id, status: 'PENDENTE' }])
  })

  it('retoma o expurgo depois de falha no Storage com marca já visível fora da transação', async () => {
    const f = await fixture()
    const foto = await db.servicoFoto.create({ data: {
      salonId: f.salon.id, servicoId: f.servico.id, caminho: 'fixture/photo.webp',
      ordem: 1, removidaEm: new Date('2026-09-01T00:00Z'),
      autorizacaoDeclaradaPor: f.manager.id, autorizacaoEm: new Date('2026-08-01T00:00Z'),
    } })
    const agora = new Date('2026-10-01T00:00Z')
    const observarMarca = async () => {
      expect(await db.servicoFoto.findUnique({ where: { id: foto.id }, select: { ordem: true } })).toEqual({ ordem: 0 })
    }
    const remover = vi.fn(observarMarca)
    const apagarDaLixeira = vi.fn(observarMarca).mockImplementationOnce(async () => {
      await observarMarca()
      throw new Error('Falha remota de teste')
    })
    const storage = {
      gravar: async () => {}, url: async () => null, moverParaLixeira: async () => {}, restaurarDaLixeira: async () => {},
      remover, apagarDaLixeira,
    }
    expect(await expurgarFotosRemovidas(storage, agora)).toEqual({ apagadas: 0, falhas: 1 })
    await observarMarca()
    expect(await expurgarFotosRemovidas(storage, agora)).toEqual({ apagadas: 1, falhas: 0 })
    expect(await db.servicoFoto.findUnique({ where: { id: foto.id } })).toBeNull()
  })

  it('worker reporta conexão e fila e sai 1 em execução sem as tabelas esperadas', () => {
    const check = executar('communication-worker.ts', ['--check'])
    expect(check.status).toBe(0)
    expect(JSON.parse(check.stdout)).toMatchObject({ database: 'ok', status: 'ok', backlog: { uncertainMessagesCount: 0 } })
    const isolado = new URL(process.env.DATABASE_URL!)
    isolado.searchParams.set('schema', 'ops_resilience_missing')
    const failed = executar('communication-worker.ts', ['--once'], isolado.toString())
    expect(failed.status).toBe(1)
    expect(JSON.parse(failed.stderr)).toMatchObject({ job: 'communication_worker_once', falhas: 1 })
  })
})
