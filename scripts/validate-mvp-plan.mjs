import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = fileURLToPath(new URL('../', import.meta.url))
const planRoot = join(repoRoot, 'docs/execution/mvp-finalization')
const queue = JSON.parse(readFileSync(join(planRoot, 'WORK-QUEUE.json'), 'utf8'))
const errors = []
const ensure = (condition, message) => { if (!condition) errors.push(message) }
const completeStates = new Set(['done_local', 'verified_local', 'integrated', 'verified_environment', 'accepted_pilot'])
const states = new Set(['todo', 'claimed', 'implemented', ...completeStates, 'blocked_decision', 'blocked_environment', 'superseded'])
const openStates = new Set(['todo', 'claimed', 'implemented', 'blocked_decision', 'blocked_environment'])
const marcos = new Set(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'PILOTO'])
const executors = new Set(Object.keys(queue.v3Plan?.executors ?? {}))
const tasks = new Map()
const decisions = new Map((queue.decisions ?? []).map(item => [item.id, item]))
ensure(queue.formatVersion === 1, 'Formato da fila desconhecido')
ensure(Number.isInteger(queue.maxParallelImplementers) && queue.maxParallelImplementers > 0 && queue.maxParallelImplementers <= 4, 'Limite de implementadores inválido')
for (const task of queue.tasks ?? []) {
  ensure(typeof task.id === 'string' && /^[A-Z0-9.-]+$/.test(task.id), `ID inválido: ${task.id}`)
  ensure(!tasks.has(task.id), `ID duplicado: ${task.id}`)
  tasks.set(task.id, task)
  const spec = resolve(planRoot, task.spec ?? '')
  ensure(spec.startsWith(planRoot + sep) && existsSync(spec), `${task.id}: spec ausente/fora do plano: ${task.spec}`)
  ensure(states.has(task.status), `${task.id}: estado inválido: ${task.status}`)
  ensure(typeof task.slice === 'string' && task.slice.length > 0, `${task.id}: fatia ausente`)
  ensure(Array.isArray(task.writes) && task.writes.length > 0, `${task.id}: ownership ausente`)
  for (const path of task.writes ?? []) {
    const resolved = resolve(repoRoot, path)
    ensure(typeof path === 'string' && resolved.startsWith(repoRoot) && !path.split('/').includes('..'), `${task.id}: write scope inseguro: ${path}`)
    if (completeStates.has(task.status) && !path.includes('*')) ensure(existsSync(resolved), `${task.id}: arquivo concluído ausente: ${path}`)
  }
  for (const id of task.requiresDecisions ?? []) ensure(decisions.has(id), `${task.id}: decisão desconhecida: ${id}`)
  if (openStates.has(task.status)) {
    ensure(marcos.has(task.marco), `${task.id}: tarefa aberta sem marco válido: ${task.marco}`)
    ensure(executors.has(task.executor), `${task.id}: tarefa aberta sem executor válido: ${task.executor}`)
  }
  if (task.status === 'superseded') ensure(Array.isArray(task.supersededBy) && task.supersededBy.length > 0, `${task.id}: superseded sem supersededBy`)
}
for (const task of tasks.values()) {
  for (const id of task.supersededBy ?? []) ensure(tasks.has(id) && tasks.get(id).status !== 'superseded', `${task.id}: supersededBy inválido: ${id}`)
  if (task.status !== 'superseded') for (const dependency of task.dependsOn ?? []) ensure(tasks.get(dependency)?.status !== 'superseded', `${task.id}: depende de tarefa substituída: ${dependency}`)
}
for (const task of tasks.values()) for (const dependency of task.dependsOn ?? []) ensure(tasks.has(dependency), `${task.id}: dependência desconhecida: ${dependency}`)
const visiting = new Set(), visited = new Set()
function visit(id, trail = []) {
  if (visiting.has(id)) { errors.push(`Ciclo: ${[...trail, id].join(' -> ')}`); return }
  if (visited.has(id) || !tasks.has(id)) return
  visiting.add(id)
  for (const dependency of tasks.get(id).dependsOn ?? []) visit(dependency, [...trail, id])
  visiting.delete(id)
  visited.add(id)
}
for (const id of tasks.keys()) visit(id)
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)])
}
for (const file of files(planRoot).filter(path => path.endsWith('.md'))) {
  const source = readFileSync(file, 'utf8')
  ensure((source.match(/^\s*```/gm) ?? []).length % 2 === 0, `Bloco Markdown aberto: ${relative(planRoot, file)}`)
  for (const match of source.matchAll(/\[[^\]]*\]\(([^\s)]+)\)/g)) {
    const target = match[1].replace(/^<|>$/g, '').split('#')[0]
    if (!target || /^[a-z][a-z\d+.-]*:/i.test(target)) continue
    const path = resolve(dirname(file), decodeURIComponent(target))
    ensure(path.startsWith(repoRoot) && existsSync(path), `${relative(planRoot, file)}: link quebrado: ${target}`)
  }
}
function blockers(task) {
  return [
    ...(task.dependsOn ?? []).filter(id => !completeStates.has(tasks.get(id)?.status)).map(id => `dependência ${id}`),
    ...(task.requiresDecisions ?? []).filter(id => decisions.get(id)?.status !== 'approved').map(id => `decisão ${id}`),
    ...(task.requiresEnvironment && !queue.environmentApproved ? ['ambiente autorizado'] : []),
  ]
}
function overlap(a, b) {
  if (a.ownerGroup === b.ownerGroup) return true
  return a.writes.some(left => b.writes.some(right => {
    const l = left.split('*')[0], r = right.split('*')[0]
    return left === right || (left.includes('*') && r.startsWith(l)) || (right.includes('*') && l.startsWith(r))
  }))
}
const ready = [...tasks.values()].filter(task => task.status === 'todo' && blockers(task).length === 0)
function validateBatch(ids, label) {
  ensure(Array.isArray(ids), `${label}: lote precisa ser array`)
  if (!Array.isArray(ids)) return
  ensure(new Set(ids).size === ids.length, `${label}: tarefa duplicada`)
  const batch = ids.map(id => tasks.get(id))
  for (const task of batch) ensure(task && (ready.includes(task) || completeStates.has(task.status)), `${label}: tarefa não pronta/concluída: ${task?.id ?? 'ID desconhecido'}`)
  ensure(batch.length <= queue.maxParallelImplementers, `${label}: excede limite de implementadores`)
  for (let i = 0; i < batch.length; i++) for (let j = i + 1; j < batch.length; j++) if (batch[i] && batch[j]) ensure(!overlap(batch[i], batch[j]), `${label}: ownership concorrente: ${batch[i].id} / ${batch[j].id}`)
}
validateBatch(queue.initialBatch ?? [], 'Lote inicial')
validateBatch(queue.nextBatch ?? [], 'Próximo lote')
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1 }
else {
  console.log(`Plano válido: ${tasks.size} tarefas/pacotes; ${[...tasks.values()].filter(task => completeStates.has(task.status)).length} concluída(s) localmente.`)
  console.log(`Prontas sem nova decisão/ambiente: ${ready.map(task => task.id).join(', ')}`)
  const open = [...tasks.values()].filter(task => openStates.has(task.status))
  const byMarco = [...marcos].map(m => `${m}:${open.filter(task => task.marco === m).length}`).join(' ')
  console.log(`Abertas por marco: ${byMarco}; substituídas: ${[...tasks.values()].filter(task => task.status === 'superseded').length}`)
  console.log(`Lote inicial (pronto ou concluído) sem conflito: ${(queue.initialBatch ?? []).join(', ')}`)
  console.log(`Próximo lote sem conflito: ${(queue.nextBatch ?? []).join(', ')}`)
  console.log('Validação estrutural: não executa tarefas, não comprova aceites de produto e não autoriza ambiente.')
}
