import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validatePlan } from '../scripts/validate-mvp-plan.mjs'

type Task = { id: string; title: string; status: string; spec: string; dependsOn: string[]; acceptance: string[]; evidence: string[]; blocker?: string }
const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }) })
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'fechou-doc-plan-')); roots.push(root)
  for (const dir of ['docs/execution', 'docs/specs', 'docs/archive']) mkdirSync(join(root, dir), { recursive: true })
  for (const name of ['README.md', 'STATE.md', 'HANDOFF.md']) writeFileSync(join(root, 'docs/execution', name), '# Ativo\n')
  writeFileSync(join(root, 'docs/specs/audit.md'), '---\nlifecycle: active\n---\n# Auditoria\n')
  writeFileSync(join(root, 'docs/archive/old.md'), '---\nlifecycle: historical\n---\n# Histórico\n')
  const task: Task = { id: 'AUDIT', title: 'Auditoria', status: 'ready', spec: 'docs/specs/audit.md', dependsOn: [], acceptance: ['Relatório com evidências'], evidence: [] }
  const plan = { formatVersion: 2, updated: '2026-11-05', tasks: [task] }
  const save = () => writeFileSync(join(root, 'docs/execution/WORK-QUEUE.json'), JSON.stringify(plan))
  save(); return { root, plan, task, save }
}
describe('fila operacional da documentação', () => {
  it('aceita a fila vigente e identifica a auditoria pronta', () => {
    const f = fixture(); expect(validatePlan(f.root)).toMatchObject({ errors: [], ready: ['AUDIT'] })
  })
  it('rejeita despacho baseado em um documento histórico', () => {
    const f = fixture(); f.task.spec = 'docs/archive/old.md'; f.save()
    expect(validatePlan(f.root).errors.join('\n')).toMatch(/histórico|histórica|archive/)
  })
  it('rejeita tarefa pronta com dependência não concluída', () => {
    const f = fixture(); f.plan.tasks.push({ ...f.task, id: 'WAIT', status: 'blocked', dependsOn: [], blocker: 'Conta pendente' } as typeof f.task)
    f.task.dependsOn = ['WAIT']; f.save()
    expect(validatePlan(f.root).errors.join('\n')).toMatch(/dependência.*WAIT/)
  })
  it('rejeita dependências cíclicas', () => {
    const f = fixture(); f.task.dependsOn = ['AUDIT']; f.save()
    expect(validatePlan(f.root).errors.join('\n')).toMatch(/Ciclo/)
  })
  it('rejeita conclusão sem evidência', () => {
    const f = fixture(); f.task.status = 'done'; f.save()
    expect(validatePlan(f.root).errors.join('\n')).toMatch(/evidência/)
  })
  it('impede que histórico volte a se acumular na pasta de execução', () => {
    const f = fixture(); writeFileSync(join(f.root, 'docs/execution/OLD-PLAN.md'), '# Antigo')
    expect(validatePlan(f.root).errors.join('\n')).toMatch(/inesperado/)
  })
  it('rejeita documento histórico mesmo se estiver dentro de specs', () => {
    const f = fixture(); writeFileSync(join(f.root, 'docs/specs/audit.md'), '---\nlifecycle: historical\n---\n# Antigo')
    expect(validatePlan(f.root).errors.join('\n')).toMatch(/histórica/)
  })
  it('rejeita links locais quebrados na documentação ativa', () => {
    const f = fixture(); writeFileSync(join(f.root, 'docs/execution/README.md'), '[Ausente](missing.md)')
    expect(validatePlan(f.root).errors.join('\n')).toMatch(/link quebrado/)
  })
})
