const RULES = ['ARCH-001', 'ARCH-002', 'ARCH-003', 'ARCH-004', 'ARCH-005', 'ARCH-006', 'ARCH-007']
const clean = value => String(value).replace(/\u001b\[[0-9;]*m/g, '')
export function architectureReport(input, exitCode) {
  if (!input || !Array.isArray(input.testResults)) throw new Error('Relatório Vitest ausente ou inválido')
  const assertions = input.testResults.flatMap(suite => suite.assertionResults ?? [])
  const checks = assertions.map(item => ({
    rule: item.title?.match(/^(ARCH-\d{3}):/)?.[1] ?? 'GUARD-REGRESSION',
    title: clean(item.title ?? ''), status: item.status,
    failures: (item.failureMessages ?? []).map(clean),
  }))
  const missingRules = RULES.filter(rule => !checks.some(check => check.rule === rule))
  const passed = exitCode === 0 && input.success === true && checks.length > 0 && missingRules.length === 0
    && checks.every(check => check.status === 'passed')
  return { passed, missingRules, checks,
    scope: 'Verificações estáticas de fronteiras. Regras de negócio, autorização e atomicidade exigem testes de comportamento e PostgreSQL.' }
}
const escapeData = value => String(value).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
const escapeProperty = value => escapeData(value).replace(/:/g, '%3A').replace(/,/g, '%2C')
export function annotations(report) {
  return report.checks.filter(check => check.status !== 'passed').map(check => {
    const message = check.failures.join('\n') || `${check.title}: ${check.status}`
    const file = message.match(/\bsrc\/[\w./-]+\.tsx?\b/)?.[0]
    const moduleName = file?.match(/^src\/modules\/([^/]+)/)?.[1] ?? (file?.startsWith('src/features/') ? 'UI' : 'shared/routes')
    return `::error ${file ? `file=${escapeProperty(file)},` : ''}title=${escapeProperty(`${check.rule} (${moduleName})`)}::${escapeData(message)}`
  })
}
const cell = value => String(value).replace(/[|\r\n]/g, ' ').replace(/</g, '&lt;')
export function markdownSummary(report) {
  const rows = report.checks.map(check => `| ${cell(check.rule)} | ${cell(check.status)} | ${cell(check.title)} |`)
  const failures = report.checks.filter(check => check.status !== 'passed').map(check =>
    `\n### ${cell(check.title)}\n\n\`\`\`text\n${check.failures.join('\n').replace(/```/g, "'''")}\n\`\`\`\n`)
  return `## Arquitetura: ${report.passed ? 'PASS' : 'FAIL'}\n\n${report.scope}\n\n| Regra | Estado | Verificação |\n| --- | --- | --- |\n${rows.join('\n')}\n\nRegras ausentes: ${report.missingRules.join(', ') || 'nenhuma'}.\n${failures.join('\n')}`
}
