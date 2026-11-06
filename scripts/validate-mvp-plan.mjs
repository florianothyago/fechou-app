import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Validate only the current operational queue. Archived plans never dispatch work. */
export function validatePlan(repoRoot) {
  repoRoot = resolve(repoRoot)
  const errors = [], ready = [], tasks = new Map()
  const ensure = (ok, message) => { if (!ok) errors.push(message) }
  const inside = path => path.startsWith(repoRoot + sep)
  const exists = path => inside(path) && existsSync(path)
  let queue
  try { queue = JSON.parse(readFileSync(join(repoRoot, 'docs/execution/WORK-QUEUE.json'), 'utf8')) }
  catch { return { errors: ['Fila vigente ausente ou JSON inválido'], ready, total: 0 } }
  const execution = join(repoRoot, 'docs/execution')
  const allowed = new Set(['README.md', 'STATE.md', 'HANDOFF.md', 'WORK-QUEUE.json'])
  for (const entry of readdirSync(execution)) ensure(allowed.has(entry), `Execução contém histórico/arquivo inesperado: ${entry}`)
  for (const name of allowed) ensure(existsSync(join(execution, name)), `Entrada operacional ausente: ${name}`)
  ensure(queue.formatVersion === 2, 'Formato da fila vigente desconhecido')
  ensure(typeof queue.updated === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(queue.updated), 'Data de atualização ausente/inválida')
  ensure(Array.isArray(queue.tasks) && queue.tasks.length > 0, 'Fila sem tarefas válidas')
  for (const task of Array.isArray(queue.tasks) ? queue.tasks : []) {
    if (!task || typeof task !== 'object') { errors.push('Tarefa inválida'); continue }
    ensure(typeof task.id === 'string' && /^[A-Z][A-Z0-9.-]*$/.test(task.id), 'ID de tarefa inválido')
    ensure(!tasks.has(task.id), `${task.id}: ID duplicado`)
    tasks.set(task.id, task)
    ensure(typeof task.title === 'string' && task.title.length > 0, `${task.id}: título ausente`)
    ensure(['ready', 'blocked', 'needs_definition', 'done'].includes(task.status), `${task.id}: estado inválido`)
    ensure(Array.isArray(task.dependsOn), `${task.id}: dependências inválidas`)
    ensure(Array.isArray(task.acceptance) && task.acceptance.length > 0 && task.acceptance.every(x => typeof x === 'string' && x.trim()), `${task.id}: critérios de aceite ausentes`)
    ensure(Array.isArray(task.evidence), `${task.id}: lista de evidências ausente`)
    if (task.status === 'done') ensure(Array.isArray(task.evidence) && task.evidence.length > 0 && task.evidence.every(x => typeof x === 'string' && x.trim()), `${task.id}: conclusão sem evidência`)
    if (['blocked', 'needs_definition'].includes(task.status)) ensure(typeof task.blocker === 'string' && task.blocker.trim(), `${task.id}: bloqueio sem motivo`)
    if (task.status === 'ready') ensure(!task.blocker, `${task.id}: pronta com bloqueio explícito`)
    const spec = resolve(repoRoot, typeof task.spec === 'string' ? task.spec : '')
    const permitted = spec.startsWith(join(repoRoot, 'docs/specs') + sep)
    ensure(permitted, `${task.id}: spec fora de docs/specs; histórico/archive não despacha tarefas`)
    ensure(exists(spec) && statSync(spec).isFile(), `${task.id}: spec ausente`)
    if (permitted && exists(spec) && statSync(spec).isFile()) {
      const source = readFileSync(spec, 'utf8')
      ensure(/^lifecycle: (active|reference)\s*$/m.test(source), `${task.id}: spec sem ciclo de vida ativo/referência`)
      ensure(!/^lifecycle: historical\s*$/m.test(source), `${task.id}: spec histórica`)
    }
  }
  for (const task of tasks.values()) {
    for (const id of Array.isArray(task.dependsOn) ? task.dependsOn : []) {
      ensure(tasks.has(id), `${task.id}: dependência desconhecida ${id}`)
      if (task.status === 'ready') ensure(tasks.get(id)?.status === 'done', `${task.id}: dependência pendente ${id}`)
    }
    if (task.status === 'ready') ready.push(task.id)
  }
  const visiting = new Set(), visited = new Set()
  function visit(id, trail = []) {
    if (visiting.has(id)) { errors.push(`Ciclo: ${[...trail, id].join(' -> ')}`); return }
    if (visited.has(id) || !tasks.has(id)) return
    visiting.add(id)
    for (const dep of Array.isArray(tasks.get(id).dependsOn) ? tasks.get(id).dependsOn : []) visit(dep, [...trail, id])
    visiting.delete(id); visited.add(id)
  }
  for (const id of tasks.keys()) visit(id)
  function markdownFiles(path) {
    if (!existsSync(path)) return []
    if (statSync(path).isFile()) return path.endsWith('.md') ? [path] : []
    return readdirSync(path, { withFileTypes: true }).flatMap(entry => entry.isDirectory() || entry.isFile() ? markdownFiles(join(path, entry.name)) : [])
  }
  const roots = ['docs/execution', 'docs/specs', 'docs/reference/ui-stack-v3', 'docs/INDEX.md', 'docs/Documentation-Model.md', 'AGENTS.md', 'README.md']
  for (const file of roots.flatMap(p => markdownFiles(join(repoRoot, p)))) {
    const source = readFileSync(file, 'utf8')
    ensure((source.match(/^\s*```/gm) ?? []).length % 2 === 0, `Bloco Markdown aberto: ${relative(repoRoot, file)}`)
    for (const match of source.matchAll(/\[[^\]]*\]\(([^\s)]+)\)/g)) {
      const target = match[1].replace(/^<|>$/g, '').split('#')[0]
      if (!target || /^[a-z][a-z\d+.-]*:/i.test(target)) continue
      let path
      try { path = resolve(dirname(file), decodeURIComponent(target)) } catch { errors.push(`${relative(repoRoot, file)}: URL local inválida`); continue }
      ensure(exists(path), `${relative(repoRoot, file)}: link quebrado: ${target}`)
    }
  }
  return { errors, ready: errors.length ? [] : ready, total: tasks.size }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = validatePlan(fileURLToPath(new URL('../', import.meta.url)))
  if (result.errors.length) { console.error(result.errors.join('\n')); process.exitCode = 1 }
  else {
    console.log(`Fila vigente válida: ${result.total} pendências; pronta(s) para detalhar/executar no escopo autorizado: ${result.ready.join(', ') || 'nenhuma'}.`)
    console.log('Histórico não despacha tarefas. Validação documental não comprova implementação, aceite ou autorização externa.')
  }
}
