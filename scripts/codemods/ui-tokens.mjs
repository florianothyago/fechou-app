// UI-FUND-04 Etapa A: troca valores soltos por tokens de mesmo valor (sem mudar pixel).
// Uso: node scripts/codemods/ui-tokens.mjs [--dry]
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ESCALA = {
  '11': 'micro', '11.5': 'caption', '12': 'meta', '12.5': 'label', '13': 'body-sm', '13.5': 'body', '14': 'body-lg',
  '14.5': 'button', '15': 'title-sm', '17': 'title', '19': 'title-lg', '22': 'heading', '30': 'display-sm',
  '32': 'display', '40': 'display-lg', '46': 'hero',
}
export const RAIOS = { '12': 'chip', '18': 'card', '24': 'panel', '26': 'tile', '32': 'hero' }

/** Ordem de preferência quando dois tokens têm o mesmo hex. */
const PREFERIDOS = ['ink', 'ink-2', 'ink-3', 'purple', 'purple-d', 'purple-50', 'purple-100', 'coral', 'coral-d', 'coral-50',
  'green', 'green-50', 'amber', 'amber-50', 'red', 'red-50', 'tile', 'tile-2', 'background',
  'chart-seq-1', 'chart-seq-2', 'chart-seq-3', 'chart-seq-4', 'chart-seq-5', 'chart-seq-6', 'chart-seq-7', 'chart-grid', 'chart-muted']

const normalizar = (hex) => {
  const h = hex.replace('#', '').toUpperCase()
  return '#' + (h.length === 3 ? h.split('').map(c => c + c).join('') : h)
}

/** Mapa hex → token a partir de `:root` de globals.css, só com nomes que têm utility `--color-<nome>`. */
export function mapaDeCores(css) {
  const raiz = css.match(/:root\s*{([\s\S]*?)\n}/)?.[1] ?? ''
  const valores = new Map([...raiz.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6});/g)].map(m => [m[1], normalizar(m[2])]))
  const mapa = new Map()
  for (const nome of PREFERIDOS) {
    const hex = valores.get(nome)
    if (hex && css.includes(`--color-${nome}:`) && !mapa.has(hex)) mapa.set(hex, nome)
  }
  return mapa
}

/** Reescreve classes e atributos de cor de um fonte. */
export function rewriteTokens(source, cores = new Map()) {
  let out = source.replace(/(?<![\w-])text-\[(\d+(?:\.\d+)?)px\]/g, (m, n) => (ESCALA[n] ? `text-${ESCALA[n]}` : m))
  out = out.replace(/(?<![\w-])rounded(-(?:tl|tr|bl|br|ss|se|es|ee|t|b|l|r|s|e))?-\[(\d+)px\]/g, (m, lado = '', n) =>
    RAIOS[n] ? `rounded${lado}-${RAIOS[n]}` : m)
  out = out.replace(/(?<![\w-])([a-z][\w-]*)-\[(#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?)\]/g, (m, prefixo, hex) => {
    const n = normalizar(hex)
    if (n === '#FFFFFF') return `${prefixo}-white`
    const nome = cores.get(n)
    return nome ? `${prefixo}-${nome}` : m
  })
  out = out.replace(/\b(fill|stroke|stopColor|floodColor|color)="(#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?)"/g, (m, attr, hex) => {
    const nome = cores.get(normalizar(hex))
    return nome ? `${attr}="var(--${nome})"` : m
  })
  return out
}

const RAIZES = ['src/features', 'src/components/v3', 'src/app']
function arquivos(root) {
  const out = []
  const anda = (dir) => {
    for (const nome of readdirSync(join(root, dir))) {
      const rel = posix.join(dir, nome)
      if (statSync(join(root, rel)).isDirectory()) { if (!rel.startsWith('src/app/api')) anda(rel); continue }
      if (/\.tsx?$/.test(nome)) out.push(rel)
    }
  }
  RAIZES.forEach(anda)
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(fileURLToPath(new URL('../..', import.meta.url)))
  const cores = mapaDeCores(readFileSync(join(root, 'src/app/globals.css'), 'utf8'))
  const dry = process.argv.includes('--dry')
  let mudados = 0
  for (const f of arquivos(root)) {
    const antes = readFileSync(join(root, f), 'utf8')
    const depois = rewriteTokens(antes, cores)
    if (antes !== depois) { mudados++; if (!dry) writeFileSync(join(root, f), depois) }
  }
  console.log(`${dry ? 'Mudariam' : 'Mudados'}: ${mudados} arquivos`)
}
