import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { Prisma } from '@prisma/client'
import { expect, it } from 'vitest'

it('permite reutilizar a posição removida e rejeita duas fotos ativas na mesma posição', () => {
 const sql = readFileSync('prisma/migrations/20261029001000_m3_foto_ordem_ativa/migration.sql','utf8')
 expect(sql).toMatch(/WHERE\s+"removida_em"\s+IS\s+NULL/i)
 expect(Prisma.dmmf.datamodel.models.find(m => m.name === 'ServicoFoto')!.uniqueFields).not.toContainEqual(['servicoId','ordem'])
 const script = `import sqlite3, sys\nc=sqlite3.connect(':memory:')\nc.executescript('CREATE TABLE servico_fotos (servico_id TEXT, ordem INTEGER, removida_em TEXT); CREATE UNIQUE INDEX servico_fotos_servico_id_ordem_key ON servico_fotos(servico_id, ordem);')\nc.executescript(sys.stdin.read())\nc.execute("INSERT INTO servico_fotos VALUES ('s',1,NULL)")\nc.execute("UPDATE servico_fotos SET removida_em='2026-10-29' WHERE servico_id='s' AND ordem=1")\nc.execute("INSERT INTO servico_fotos VALUES ('s',1,NULL)")\ntry:\n c.execute("INSERT INTO servico_fotos VALUES ('s',1,NULL)")\nexcept sqlite3.IntegrityError:\n pass\nelse:\n raise AssertionError('duplicata ativa aceita')\nassert c.execute("SELECT count(*) FROM servico_fotos").fetchone()[0] == 2\n`
 execFileSync('python3',['-c',script],{input:sql})
})
