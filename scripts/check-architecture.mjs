import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { architectureReport, annotations, markdownSummary } from './lib/architecture-report.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = `${root}artifacts/architecture`
mkdirSync(output, { recursive: true })
const rawPath = `${output}/vitest.json`
rmSync(rawPath, { force: true }) // A previous green report must never mask a failed runner.
const run = spawnSync(process.execPath, [
  `${root}node_modules/vitest/vitest.mjs`, 'run', 'src/__tests__/architecture/dec-024-architecture.test.ts',
  '--reporter=json', `--outputFile=${rawPath}`,
], { cwd: root, stdio: 'inherit' })
try {
  const report = architectureReport(JSON.parse(readFileSync(rawPath, 'utf8')), run.status)
  writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 2))
  const summary = markdownSummary(report)
  writeFileSync(`${output}/summary.md`, summary)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
  if (process.env.GITHUB_ACTIONS) for (const annotation of annotations(report)) console.log(annotation)
  console.log(`Arquitetura ${report.passed ? 'PASS' : 'FAIL'}: ${report.checks.length} verificações; relatório em artifacts/architecture/summary.md`)
  if (!report.passed) process.exitCode = 1
} catch (error) {
  const message = `Falha ao executar/verificar arquitetura: ${error.message}`
  console.error(message)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Arquitetura: FAIL\n\n${message}\n`)
  process.exitCode = 1
}
