// Catraca do front-end (UI-FUND-01 / DEC-031). Conta dívidas por regra e por arquivo,
// compara com a linha de base e só deixa o número cair.
// Uso: node scripts/ui-ratchet.mjs [--write] [--allow-increase "<motivo>"]
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const RULES = ['UI-001', 'UI-002', 'UI-003', 'UI-004', 'UI-006', 'UI-008']
export const LIMITE_LINHAS = 400
export const BASELINE_PATH = 'src/__tests__/ui/design-system-baseline.json'

/** Arquivos novos acima de 400 linhas aceitos de propósito: { caminho, motivo, data }. */
export const UI_004_JUSTIFICATIVAS = []
/** Imports internos entre áreas aceitos de propósito: { de, para, motivo, data }. Começa vazia. */
export const UI_006_EXCECOES = []

const LAYERS = ['api', 'model', 'hooks', 'screens', 'components']
const RE_TEXT = /text-\[\d*\.?\d+(?:px|rem|em)\]/g
const RE_ROUNDED = /rounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee))?-\[\d*\.?\d+(?:px|rem)\]/g
const RE_HEX = /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/g
const RE_IGNORE = /ui-ratchet-ignore\s+(UI-\d{3})(?::\s*(\S.*))?/

/** Separa comentários e literais. Devolve o código sem comentários e a lista de literais com a linha. */
export function lexer(source) {
  let code = ''
  const strings = []
  let i = 0
  let line = 1
  while (i < source.length) {
    const c = source[i]
    const n = source[i + 1]
    if (c === '/' && n === '/') {
      while (i < source.length && source[i] !== '\n') { code += ' '; i++ }
      continue
    }
    if (c === '/' && n === '*') {
      code += '  '; i += 2
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') { code += '\n'; line++ } else code += ' '
        i++
      }
      code += '  '; i += 2
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      const start = line
      let text = ''
      code += c; i++
      while (i < source.length && source[i] !== c) {
        if (source[i] === '\\') { text += source[i] + (source[i + 1] ?? ''); code += source[i] + (source[i + 1] ?? ''); i += 2; continue }
        if (source[i] === '\n') { if (c !== '`') break; line++ }
        text += source[i]; code += source[i]; i++
      }
      code += source[i] ?? ''; i++
      strings.push({ text, line: start })
      continue
    }
    if (c === '\n') line++
    code += c; i++
  }
  return { code, strings }
}

/** Área de um caminho do repositório: `inicio`, `shared`, `app`, `v3` ou null. */
export function areaDe(path) {
  const f = path.match(/^src\/features\/([^/]+)\//)
  if (f) return f[1]
  if (path.startsWith('src/app/')) return 'app'
  if (path.startsWith('src/components/v3/')) return 'v3'
  return null
}

function camadaDe(path) {
  const parts = path.replace(/^src\/features\/[^/]+\//, '').split('/')
  return parts.find(p => LAYERS.includes(p)) ?? null
}

/** Resolve o especificador para um caminho do repositório (sem extensão), ou null se for pacote. */
export function resolver(from, spec) {
  if (spec.startsWith('@/')) return posix.normalize('src/' + spec.slice(2))
  if (spec.startsWith('.')) return posix.normalize(posix.join(posix.dirname(from), spec))
  return null
}

/** Imports do arquivo: { spec, alvo, tipo, linha }. */
export function importsDe(path, code) {
  const out = []
  const re = /(?:^|[;\s])(import|export)\s+(type\s+)?(?:[^'"`;]*?\sfrom\s+)?(['"])([^'"]+)\3|import\(\s*(['"])([^'"]+)\5\s*\)/g
  let m
  while ((m = re.exec(code))) {
    const spec = m[4] ?? m[6]
    const linha = code.slice(0, m.index).split('\n').length
    out.push({ spec, alvo: resolver(path, spec), tipo: Boolean(m[2]), linha })
  }
  return out
}

function ignorados(source) {
  const linhas = source.split('\n')
  const map = new Map()
  const semMotivo = []
  linhas.forEach((l, idx) => {
    const m = l.match(RE_IGNORE)
    if (!m) return
    if (!m[2]) semMotivo.push(idx + 1)
    map.set(`${idx + 2}:${m[1]}`, true)
  })
  return { map, semMotivo }
}

/** Analisa um arquivo. Devolve contagens por regra, imports e problemas de exceção. */
export function analisar(path, source) {
  const { code, strings } = lexer(source)
  const { map, semMotivo } = ignorados(source)
  const conta = { 'UI-001': 0, 'UI-002': 0, 'UI-003': 0, 'UI-004': 0, 'UI-006': 0, 'UI-008': 0 }
  const ok = (linha, rule) => !map.has(`${linha}:${rule}`)
  for (const s of strings) {
    const linhasDe = (idx) => s.line + s.text.slice(0, idx).split('\n').length - 1
    for (const m of s.text.matchAll(RE_TEXT)) if (ok(linhasDe(m.index), 'UI-001')) conta['UI-001']++
    for (const m of s.text.matchAll(RE_HEX)) if (ok(linhasDe(m.index), 'UI-002')) conta['UI-002']++
    for (const m of s.text.matchAll(RE_ROUNDED)) if (ok(linhasDe(m.index), 'UI-003')) conta['UI-003']++
  }
  const total = source.split('\n').length
  if (path.endsWith('.tsx') && total > LIMITE_LINHAS) conta['UI-004'] = total

  const area = areaDe(path)
  const camada = area && area !== 'app' && area !== 'v3' ? camadaDe(path) : null
  const imports = importsDe(path, code)
  const arestas = []
  for (const imp of imports) {
    if (!imp.alvo) {
      if (imp.spec === 'react' && (camada === 'api' || camada === 'model') && ok(imp.linha, 'UI-008')) conta['UI-008']++
      continue
    }
    const destino = areaDe(imp.alvo + '/')
    const dentroDeFeatures = imp.alvo.startsWith('src/features/')
    if (dentroDeFeatures && destino && destino !== area && destino !== 'shared') {
      if (area && area !== 'app' && area !== 'v3') arestas.push(destino)
      const resto = imp.alvo.replace(/^src\/features\/[^/]+\/?/, '')
      const excecao = UI_006_EXCECOES.some(e => e.de === path && e.para === imp.alvo)
      if (resto !== '' && resto !== 'index' && !excecao && ok(imp.linha, 'UI-006')) conta['UI-006']++
      if (imp.alvo.includes('/__tests__/') && ok(imp.linha, 'UI-008')) conta['UI-008']++
    }
    if (!camada || !ok(imp.linha, 'UI-008')) continue
    const mesmaArea = destino === area
    const camadaAlvo = mesmaArea ? camadaDe(imp.alvo) : null
    const proibido =
      ((camada === 'api' || camada === 'model') && ['hooks', 'screens', 'components'].includes(camadaAlvo)) ||
      (camada === 'hooks' && ['screens', 'components'].includes(camadaAlvo)) ||
      (camada === 'components' && (camadaAlvo === 'hooks' || (camadaAlvo === 'api' && !imp.tipo) ||
        /^src\/features\/shared\/(query|live|commands|http)(\/|$)/.test(imp.alvo)))
    if (proibido) conta['UI-008']++
  }
  if (camada === 'screens') {
    for (const _ of code.matchAll(/\bfetch\(/g)) conta['UI-008']++
    for (const s of strings) if (s.text.startsWith('/api/')) conta['UI-008']++
  }
  return { conta, arestas, semMotivo }
}

/** Ciclos entre áreas (componentes fortemente conectados com mais de uma área). */
export function ciclos(grafo) {
  const idx = new Map(); const low = new Map(); const pilha = []; const naPilha = new Set(); const out = []
  let n = 0
  const visita = (v) => {
    idx.set(v, n); low.set(v, n); n++; pilha.push(v); naPilha.add(v)
    for (const w of grafo.get(v) ?? []) {
      if (!idx.has(w)) { visita(w); low.set(v, Math.min(low.get(v), low.get(w))) }
      else if (naPilha.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)))
    }
    if (low.get(v) === idx.get(v)) {
      const comp = []
      let w
      do { w = pilha.pop(); naPilha.delete(w); comp.push(w) } while (w !== v)
      if (comp.length > 1) out.push(comp.sort().join(' ↔ '))
    }
  }
  for (const v of grafo.keys()) if (!idx.has(v)) visita(v)
  return out.sort()
}

/** Relatório a partir de { caminho: fonte }. */
export function relatorio(fontes) {
  const files = {}
  const totals = Object.fromEntries(RULES.map(r => [r, 0]))
  const grafo = new Map()
  const semMotivo = []
  for (const [path, source] of Object.entries(fontes).sort()) {
    const { conta, arestas, semMotivo: sm } = analisar(path, source)
    sm.forEach(l => semMotivo.push(`${path}:${l}`))
    const area = areaDe(path)
    if (area && arestas.length) {
      const s = grafo.get(area) ?? new Set()
      arestas.forEach(a => s.add(a)); grafo.set(area, s)
    }
    for (const a of arestas) if (!grafo.has(a)) grafo.set(a, new Set())
    const sujo = Object.fromEntries(Object.entries(conta).filter(([, v]) => v > 0))
    if (Object.keys(sujo).length) files[path] = sujo
    for (const [r, v] of Object.entries(conta)) totals[r] += r === 'UI-004' ? (v > 0 ? 1 : 0) : v
  }
  return { totals, files, cycles: ciclos(grafo), semMotivo }
}

/** Compara relatório e baseline. Devolve { aumentos, ganhos, problemas } como mensagens. */
export function comparar(rel, base) {
  const aumentos = []; const ganhos = []; const problemas = []
  if (!base || typeof base !== 'object' || !base.files || !base.totals) {
    return { aumentos, ganhos, problemas: ['Linha de base ausente ou inválida: rode node scripts/ui-ratchet.mjs --write'] }
  }
  const caminhos = new Set([...Object.keys(rel.files), ...Object.keys(base.files)])
  for (const p of [...caminhos].sort()) {
    for (const r of RULES) {
      const atual = rel.files[p]?.[r] ?? 0
      const antes = base.files[p]?.[r] ?? 0
      if (r === 'UI-004' && atual > 0 && antes === 0 && UI_004_JUSTIFICATIVAS.some(j => j.caminho === p)) continue
      if (atual > antes) aumentos.push(r === 'UI-004'
        ? `UI-004 ${p}: ${atual} linhas (limite ${LIMITE_LINHAS}; antes ${antes || 'abaixo do limite'})`
        : `${r} ${p}: ${antes} → ${atual}`)
      else if (atual < antes) ganhos.push(`UI-005 ${r} ${p}: ${antes} → ${atual} (ganho não travado)`)
    }
  }
  for (const c of rel.cycles) if (!base.cycles?.includes(c)) aumentos.push(`UI-007 ciclo novo: ${c}`)
  for (const c of base.cycles ?? []) if (!rel.cycles.includes(c)) ganhos.push(`UI-005 UI-007 ciclo removido: ${c} (ganho não travado)`)
  for (const s of rel.semMotivo) problemas.push(`ui-ratchet-ignore sem motivo em ${s}`)
  return { aumentos, ganhos, problemas }
}

/** Nova baseline. Recusa aumentar total (ou criar ciclo) sem motivo. */
export function novaBaseline(rel, base, motivo, hoje = new Date().toISOString().slice(0, 10)) {
  const subiu = []
  if (base?.totals) {
    for (const r of RULES) if (rel.totals[r] > (base.totals[r] ?? 0)) subiu.push(`${r}: ${base.totals[r] ?? 0} → ${rel.totals[r]}`)
    for (const c of rel.cycles) if (!base.cycles?.includes(c)) subiu.push(`UI-007: ${c}`)
  }
  if (subiu.length && !motivo) throw new Error(`Total aumentou (${subiu.join('; ')}). Use --allow-increase "<motivo>".`)
  const aumentos = [...(base?.aumentos ?? [])]
  if (subiu.length) aumentos.push({ data: hoje, motivo, regras: subiu })
  return { versao: 1, totals: rel.totals, cycles: rel.cycles, aumentos, files: rel.files }
}

const RAIZES = ['src/features', 'src/components/v3', 'src/app']
const fora = (p) => /(^|\/)__tests__\//.test(p) || /\.(test|spec)\.tsx?$/.test(p) || p.startsWith('src/app/api/') || p.endsWith('.d.ts')

/** Lê os arquivos varridos do repositório. */
export function lerRepo(root) {
  const fontes = {}
  const anda = (dir) => {
    for (const nome of readdirSync(join(root, dir))) {
      const rel = posix.join(dir, nome)
      if (statSync(join(root, rel)).isDirectory()) { anda(rel); continue }
      if (/\.tsx?$/.test(nome) && !fora(rel)) fontes[rel] = readFileSync(join(root, rel), 'utf8')
    }
  }
  for (const r of RAIZES) if (existsSync(join(root, r))) anda(r)
  return fontes
}

export function lerBaseline(root) {
  try { return JSON.parse(readFileSync(join(root, BASELINE_PATH), 'utf8')) } catch { return null }
}

const principal = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (principal) {
  const root = relative(process.cwd(), join(dirname(fileURLToPath(import.meta.url)), '..')) || '.'
  const args = process.argv.slice(2)
  const rel = relatorio(lerRepo(root))
  const base = lerBaseline(root)
  if (args.includes('--write')) {
    const i = args.indexOf('--allow-increase')
    const motivo = i >= 0 ? args[i + 1] : undefined
    try {
      const nova = novaBaseline(rel, base, motivo)
      writeFileSync(join(root, BASELINE_PATH), JSON.stringify(nova, null, 2) + '\n')
      console.log('Linha de base gravada:', JSON.stringify(nova.totals), `ciclos: ${nova.cycles.length}`)
    } catch (e) { console.error(e.message); process.exitCode = 1 }
  } else {
    const { aumentos, ganhos, problemas } = comparar(rel, base)
    for (const m of [...problemas, ...aumentos, ...ganhos]) console.log(m)
    console.log('Totais:', JSON.stringify(rel.totals), `ciclos: ${rel.cycles.join(', ') || 'nenhum'}`)
    if (aumentos.length || ganhos.length || problemas.length) process.exitCode = 1
  }
}
