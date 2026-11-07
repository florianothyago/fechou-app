import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { auditProvenance } from './helpers/audit-provenance'

const repos: string[] = []
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'fechou-qa-provenance-'))
  repos.push(root)
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  git('init', '--quiet')
  const script = join(root, 'audit.ts')
  writeFileSync(script, 'export const expected = 123\n')
  git('add', 'audit.ts')
  const commit = () => git('-c', 'user.name=QA fixture', '-c', 'user.email=qa@example.test', 'commit', '--quiet', '-am', 'fixture')
  commit()
  return { root, script, git, commit }
}
afterEach(() => { for (const root of repos.splice(0)) rmSync(root, { recursive: true, force: true }) })

describe('MET-02: proveniência da auditoria', () => {
  it('registra SHA real, árvore limpa e hash do script sem incluir conteúdo', () => {
    const f = fixture()
    expect(auditProvenance(f.root, f.script)).toEqual({
      sourceCommit: f.git('rev-parse', 'HEAD'),
      workingTreeDirty: false,
      scriptHash: createHash('sha256').update(readFileSync(f.script)).digest('hex'),
    })
  })
  it('detecta edição e arquivo não rastreado, sem publicar seus nomes ou conteúdo', () => {
    const f = fixture(), original = auditProvenance(f.root, f.script)
    writeFileSync(f.script, 'export const expected = 987\n')
    const changed = auditProvenance(f.root, f.script)
    expect(changed.sourceCommit).toBe(original.sourceCommit)
    expect(changed.workingTreeDirty).toBe(true)
    expect(changed.scriptHash).not.toBe(original.scriptHash)
    f.git('checkout', '--', 'audit.ts')
    writeFileSync(join(f.root, 'local-credential.txt'), 'synthetic-secret-not-for-artifact')
    const untracked = auditProvenance(f.root, f.script)
    expect(untracked.workingTreeDirty).toBe(true)
    expect(JSON.stringify(untracked)).not.toContain('synthetic-secret')
    expect(JSON.stringify(untracked)).not.toContain('local-credential')
    expect(Object.keys(untracked).sort()).toEqual(['scriptHash', 'sourceCommit', 'workingTreeDirty'])
  })
  it('acompanha o novo commit em vez de manter a base anterior como SHA atual', () => {
    const f = fixture(), old = auditProvenance(f.root, f.script)
    writeFileSync(f.script, 'export const expected = 456\n')
    f.commit()
    const current = auditProvenance(f.root, f.script)
    expect(current.sourceCommit).toBe(f.git('rev-parse', 'HEAD'))
    expect(current.sourceCommit).not.toBe(old.sourceCommit)
    expect(current.scriptHash).not.toBe(old.scriptHash)
    expect(current.workingTreeDirty).toBe(false)
  })
})
