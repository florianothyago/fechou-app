import { describe, expect, it } from 'vitest'
import { architectureReport, annotations, markdownSummary } from '../scripts/lib/architecture-report.mjs'
const results = () => Array.from({ length: 7 }, (_, index) => ({
  title: `ARCH-00${index + 1}: check`, status: 'passed', failureMessages: [] as string[],
}))
const input = (checks = results()) => ({ success: true, testResults: [{ assertionResults: checks }] })
describe('architecture CI report fails closed', () => {
  it('accepts all seven rules and produces an inspectable summary', () => {
    const report = architectureReport(input(), 0)
    expect(report.passed).toBe(true)
    expect(markdownSummary(report)).toContain('| ARCH-006 | passed |')
    expect(annotations(report)).toEqual([])
  })
  it('rejects missing, skipped, failed, empty and crashed runs', () => {
    expect(() => architectureReport(null, 0)).toThrow()
    expect(architectureReport(input([]), 0).passed).toBe(false)
    expect(architectureReport(input(results().slice(1)), 0).passed).toBe(false)
    expect(architectureReport(input(), null).passed).toBe(false)
    expect(architectureReport(input(results().slice(0, 6)), 0)).toMatchObject({ passed: false, missingRules: ['ARCH-007'] })
    for (const status of ['pending', 'skipped', 'failed', 'todo']) {
      const checks = results(); checks[0].status = status
      expect(architectureReport(input(checks), 0).passed).toBe(false)
    }
  })
  it('annotates the violated source module and escapes workflow commands', () => {
    const checks = results()
    checks[0].status = 'failed'
    checks[0].failureMessages = ['src/modules/agenda/domain/Bad.ts imports Prisma\n::warning::injected%']
    const report = architectureReport(input(checks), 1)
    expect(annotations(report)[0]).toContain('file=src/modules/agenda/domain/Bad.ts,title=ARCH-001 (agenda)')
    expect(annotations(report)[0]).toContain('%0A::warning::injected%25')
  })
})
