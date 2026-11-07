import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/** Only identity and hashes leave this function; never attach status/diffs or file contents. */
export function auditProvenance(repoRoot: string, scriptPath: string) {
  const git = (...args: string[]) => execFileSync('git', args, {
    cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
  return {
    sourceCommit: git('rev-parse', 'HEAD'),
    workingTreeDirty: git('status', '--porcelain', '--untracked-files=normal').length > 0,
    scriptHash: createHash('sha256').update(readFileSync(scriptPath)).digest('hex'),
  }
}
