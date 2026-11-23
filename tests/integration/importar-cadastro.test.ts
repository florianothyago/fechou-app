import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PrismaClient } from '@prisma/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { cleanupSalon } from '../helpers/postgres-fixtures'

const planilhas = {
  reguas: [
    'nome;salao_pct;produto_pct;execucao_pct;observacao',
    'Padrão;30;19,75;50,25;',
  ],
  servicos: [
    'nome;categoria;preco;duracao;descricao_vitrine;regua;profissionais;adicionais;fotos;autorizacao_fotos;ativo;observacao',
    'Corte;Cabelo;90,25;45 min;"Lavagem; corte";Padrao;Ana Alves;Hidratação;corte.jpg;sim;sim;',
    'Cor;Cabelo;120;1h30;;Padrão;Bia;;;;sim;',
  ],
  profissionais: [
    'nome;apelido_link;whatsapp;email_acesso;especialidade;vinculo;aluguel_mensal;aluguel_vence_dia;chave_pix;repasse_frequencia;repasse_dia_semana;repasse_dias_mes;repasse_hora;servicos;seg;ter;qua;qui;sex;sab;dom;observacao',
    'Ana Alves;ana;(47) 99999-0001;ana@exemplo.test;Corte;comissionada;;;chave;semanal;sab;;18:00;Corte;folga;09:00-18:00;folga;folga;folga;09:00-14:00;folga;',
    'Bia;bia;(47) 99999-0001;;Cor;sublocada;1200,00;5;;;;;;Cor;folga;folga;folga;folga;folga;09:00-14:00;folga;',
  ],
}

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== '1' ||
  process.env.FECHOU_E2E_GUARD !== 'verified' || process.env.FECHOU_TEST_SLOT !== '6')(
  'importação de cadastro no PostgreSQL descartável do slot 6',
  () => {
    let diretorio: string
    let salonId: string
    let gestoraId: string
    let nomeSalao: string
    const raw = new PrismaClient()

    beforeEach(async () => {
      const url = new URL(process.env.DATABASE_URL!)
      expect(url.host + url.pathname).toBe('127.0.0.1:55446/fechou_e2e')
      diretorio = await mkdtemp(join(tmpdir(), 'fechou-import-'))
      const salon = await db.salon.create({ data: { nome: 'Salão de Conferência', slug: 'conferencia-' + randomUUID() } })
      salonId = salon.id
      nomeSalao = salon.nome
      gestoraId = (await db.usuario.create({
        data: { salonId, nome: 'Gestora', email: randomUUID() + '@exemplo.test', senha: 'fixture', papel: 'gestor' },
      })).id
      await db.horarioFuncionamento.createMany({ data: [
        { salonId, diaSemana: 2, abreMin: 540, fechaMin: 1080 },
        { salonId, diaSemana: 6, abreMin: 540, fechaMin: 840 },
      ] })
      await db.adicional.create({ data: { salonId, nome: 'Hidratação', preco: 40 } })
      await escrever('reguas', planilhas.reguas.join('\n'))
      await escrever('servicos', planilhas.servicos.join('\n'))
      await escrever('profissionais', planilhas.profissionais.join('\n'))
    })

    afterEach(async () => {
      await db.reguaComissao.deleteMany({ where: { salonId } })
      await cleanupSalon(salonId)
      await rm(diretorio, { recursive: true })
      await raw.$disconnect()
    })

    function escrever(tipo: keyof typeof planilhas, conteudo: string) {
      return writeFile(join(diretorio, tipo + '.csv'), conteudo)
    }

    function rodar(flags: string[] = [], input = '') {
      const result = spawnSync('bun', [
        '--no-env-file', 'scripts/importar-cadastro.ts',
        '--salao-id', salonId, '--gestora-id', gestoraId,
        ...Object.keys(planilhas).flatMap(tipo => ['--' + tipo, join(diretorio, tipo + '.csv')]),
        ...flags,
      ], { encoding: 'utf8', input, timeout: 15_000 })
      if (result.error) throw result.error
      return { status: result.status, saida: result.stdout + result.stderr }
    }

    const destino = () => '127.0.0.1:55446/fechou_e2e/public/' + salonId + '\n'
    const aplicar = () => rodar(['--aplicar'], destino())

    async function contagens() {
      return Promise.all([
        db.reguaComissao.count({ where: { salonId } }),
        db.servico.count({ where: { salonId } }),
        db.profissional.count({ where: { salonId } }),
        db.reguaServico.count({ where: { salonId } }),
        db.profissionalServico.count({ where: { salonId } }),
        db.escalaProfissional.count({ where: { salonId } }),
        db.regraRepasse.count({ where: { salonId } }),
        db.usuario.count({ where: { salonId } }),
        db.servicoFoto.count({ where: { salonId } }),
      ])
    }

    it('aponta os erros por linha, lista linhas aceitas e bloqueia o lote inteiro', async () => {
      await escrever('reguas', planilhas.reguas.join('\n') + '\nRuim;30;19;50;')
      await escrever('servicos', [
        planilhas.servicos[0],
        planilhas.servicos[1].replace('Padrao', ''),
        planilhas.servicos[2],
        'CÔR;Cabelo;20;1h;;Padrão;;;;;sim;',
      ].join('\n'))
      await escrever('profissionais', [
        planilhas.profissionais[0],
        planilhas.profissionais[1].replace('09:00-18:00', '08:00-18:00').replace('09:00-14:00;folga;', '09:00-14:00;;'),
        planilhas.profissionais[2].replace('Bia;bia;', 'Bia;ana;').replace(';Cor;folga;', ';;folga;'),
        ['Eva', 'eva', '', '', '', 'comissionada', ...Array(8).fill(''), ...Array(7).fill('folga'), ''].join(';'),
      ].join('\n'))

      const conferido = rodar()
      expect(conferido.status).toBe(1)
      expect(conferido.saida).toContain('Régua · linha 2')
      expect(conferido.saida).toMatch(/Régua · linha 3.*somar 100%/)
      expect(conferido.saida).toMatch(/Serviço · linha 2.*sem régua/)
      expect(conferido.saida).toMatch(/Serviço · linha 4.*nome duplicado/i)
      expect(conferido.saida).toMatch(/Profissional · linha 2.*terça.*fora do horário/)
      expect(conferido.saida).toMatch(/Profissional · linha 2.*domingo.*informe/)
      expect(conferido.saida).toMatch(/Profissional · linha 3.*apelido de link repetido/i)
      expect(conferido.saida).toMatch(/Profissional · linha 4.*sem serviço/)
      expect(aplicar().status).toBe(1)
      expect(await contagens()).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 0])
    }, 45_000)

    it('mostra o destino no dry-run, exige confirmação e reaplica sem novas gravações', async () => {
      const preview = rodar()
      expect(preview.status, preview.saida).toBe(0)
      expect(preview.saida).toContain(nomeSalao)
      expect(preview.saida).toContain('127.0.0.1:55446')
      expect(preview.saida).toContain('fechou_e2e | esquema public')
      expect(preview.saida).toContain('corte.jpg')
      expect(preview.saida).not.toContain('ana@exemplo.test')
      expect(preview.saida).not.toContain('99999-0001')
      const semEsquema = rodar(['--aplicar'], destino().replace('/public/', '/'))
      expect(semEsquema.status).toBe(1)
      expect(semEsquema.saida).toContain(`Para gravar, digite exatamente ${destino().trim()}`)
      expect(semEsquema.saida).toContain('Destino não confirmado')
      expect(await contagens()).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 0])

      const primeiraCarga = aplicar()
      expect(primeiraCarga.status, primeiraCarga.saida).toBe(0)
      const regua = await raw.reguaComissao.findFirstOrThrow({ where: { salonId } })
      expect(regua).toMatchObject({ percentualA: 3000, percentualB: 1975, percentualC: 5025 })
      const servicos = await raw.servico.findMany({ where: { salonId }, orderBy: { nome: 'asc' } })
      expect(servicos).toMatchObject([
        { nome: 'Cor', precoBase: 12000, duracaoMinutos: 90 },
        { nome: 'Corte', precoBase: 9025, duracaoMinutos: 45, descricaoVitrine: 'Lavagem; corte' },
      ])
      const equipe = await raw.profissional.findMany({ where: { salonId }, orderBy: { nome: 'asc' } })
      expect(equipe).toMatchObject([
        { nome: 'Ana Alves', conviteExpiraEm: null, chavePix: 'chave' },
        { nome: 'Bia', conviteExpiraEm: null, aluguelMensal: 120000, geraFinanceiro: false },
      ])
      expect(await db.regraRepasse.findFirst({ where: { salonId } })).toMatchObject({ frequencia: 'semanal', diaSemana: 6 })
      expect(await db.servicoAdicional.count({ where: { servico: { salonId } } })).toBe(1)
      expect(await contagens()).toEqual([1, 2, 2, 2, 2, 14, 1, 1, 0])

      const reaplicado = aplicar()
      expect(reaplicado.status, reaplicado.saida).toBe(0)
      expect(reaplicado.saida).toContain('já cadastrado')
      expect(await contagens()).toEqual([1, 2, 2, 2, 2, 14, 1, 1, 0])
      expect(await raw.profissional.findMany({ where: { salonId }, orderBy: { nome: 'asc' } })).toEqual(equipe)
      expect(await db.configuracaoHistorico.count({ where: { salonId } })).toBe(3)
    }, 45_000)

    it.each([
      { caso: 'legada sem salão', legada: true, motivo: 'régua legada sem salão' },
      { caso: 'exclusiva de outro serviço', legada: false, motivo: 'régua exclusiva de outro serviço' },
    ])('bloqueia uma régua $caso sem gravar vínculos', async ({ legada, motivo }) => {
      const anterior = await db.servico.create({
        data: { salonId, nome: 'Serviço anterior', precoBase: 15, duracaoMinutos: 30 },
      })
      await db.reguaComissao.create({
        data: {
          salonId: legada ? null : salonId, servicoId: anterior.id, nome: 'Padrão',
          percentualA: 30, percentualB: 19.75, percentualC: 50.25,
        },
      })
      const antes = await contagens()
      for (const conteudo of [planilhas.reguas.join('\n'), planilhas.reguas[0]]) {
        await escrever('reguas', conteudo)
        const conferido = rodar()
        expect(conferido.status, conferido.saida).toBe(1)
        expect(conferido.saida).toMatch(new RegExp(`Serviço · linha 2.*${motivo}`, 'i'))
        expect(conferido.saida).toMatch(new RegExp(`Serviço · linha 3.*${motivo}`, 'i'))
        expect(aplicar().status).toBe(1)
        expect(await contagens()).toEqual(antes)
      }
    }, 45_000)

    it('desfaz as gravações anteriores se o PostgreSQL falha ao gravar a escala', async () => {
      // Falha específica do salão de teste, no fim do fluxo. Nenhuma migração do produto.
      const sufixo = randomUUID().replaceAll('-', '')
      const nome = 'falha_import_' + sufixo
      await raw.$executeRawUnsafe(`CREATE UNIQUE INDEX "${nome}" ON "escalas_profissional" ((1)) WHERE salon_id = '${salonId}'`)
      try {
        const result = aplicar()
        expect(result.status, result.saida).toBe(1)
        expect(result.saida).toContain('P2002')
        expect(await contagens()).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 0])
        expect(await db.configuracaoHistorico.count({ where: { salonId } })).toBe(0)
        expect(await db.servicoAdicional.count({ where: { servico: { salonId } } })).toBe(0)
      } finally {
        await raw.$executeRawUnsafe(`DROP INDEX "${nome}"`)
      }
    }, 45_000)
  },
)
