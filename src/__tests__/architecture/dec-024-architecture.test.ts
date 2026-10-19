import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT_DIR = path.resolve(__dirname, '../../..')
const SRC_DIR = path.join(ROOT_DIR, 'src')

/**
 * 6 Subdomínios canônicos aprovados na DEC-024 e DEC-025.
 */
const ALLOWED_SUBDOMAINS = new Set([
  'identidade',
  'catalogo',
  'clientes',
  'agenda',
  'financeiro',
  'comunicacao',
])

/**
 * CATRACA ARQUITETURAL (ARCH-004):
 * Lista estrita de Route Handlers legados que ainda importam `@/lib/db` diretamente.
 * - NENHUMA nova rota pode ser adicionada a esta lista.
 * - Assim que uma rota for migrada para `src/modules/<subdominio>` nas Waves (WP-003..008),
 *   o teste falhará exigindo sua remoção desta allowlist (mecanismo Ratchet).
 */
const LEGACY_ROUTES_PENDING_MIGRATION = new Set([
  'src/app/api/adicionais/route.ts',
  'src/app/api/agenda-grid/route.ts',
  'src/app/api/agenda/bloqueio/route.ts',
  'src/app/api/agenda/cancelar/route.ts',
  'src/app/api/agenda/dia/route.ts',
  'src/app/api/agenda/disponibilidade/route.ts',
  'src/app/api/agenda/mes/route.ts',
  'src/app/api/agenda/no-show/route.ts',
  'src/app/api/agenda/publica/route.ts',
  'src/app/api/agenda/reagendar/route.ts',
  'src/app/api/agenda/route.ts',
  'src/app/api/agendar/[slug]/route.ts',
  'src/app/api/atendimentos/fechar/route.ts',
  'src/app/api/auth/aceitar-convite/route.ts',
  'src/app/api/auth/login/route.ts',
  'src/app/api/auth/me/route.ts',
  'src/app/api/auth/register/route.ts',
  'src/app/api/clientes/[id]/historico/route.ts',
  'src/app/api/clientes/route.ts',
  'src/app/api/configuracoes/route.ts',
  'src/app/api/historico/route.ts',
  'src/app/api/onboarding/status/route.ts',
  'src/app/api/profissionais/convite/route.ts',
  'src/app/api/profissionais/criar-acesso/route.ts',
  'src/app/api/profissionais/route.ts',
  'src/app/api/profissional/agenda/route.ts',
  'src/app/api/profissional/bloqueio/route.ts',
  'src/app/api/profissional/me/route.ts',
  'src/app/api/profissional/servicos/route.ts',
  'src/app/api/reguas/route.ts',
  'src/app/api/resumo/route.ts',
  'src/app/api/saldos/pagar/route.ts',
  'src/app/api/saldos/route.ts',
  'src/app/api/servicos/[id]/reguas/route.ts',
  'src/app/api/servicos/route.ts',
  'src/app/api/servicos/upsell/route.ts',
])

/**
 * Rotas de infraestrutura técnica que têm permissão permanente para pingar o banco.
 */
const INFRA_HEALTH_ROUTES = new Set(['src/app/api/health/route.ts'])

/**
 * CATRACA DE ISOLAMENTO SERIALIZABLE (ARCH-005):
 * Estes 2 arquivos legados usam `withSerializableRetry` sem `TransactionIsolationLevel.Serializable`
 * e serão corrigidos no WP-001 (Onda 0). Nenhum outro arquivo pode ter essa omissão.
 */
const LEGACY_MISSING_SERIALIZABLE_ALLOWLIST = new Set([
  'src/app/api/atendimentos/fechar/route.ts',
  'src/app/api/saldos/pagar/route.ts',
  'src/app/api/auth/register/route.ts',
])

function listFilesRecursive(dir: string, filterFn?: (filePath: string) => boolean): string[] {
  if (!fs.existsSync(dir)) return []
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const results: string[] = []

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath, filterFn))
    } else if (entry.isFile()) {
      if (!filterFn || filterFn(fullPath)) {
        results.push(fullPath)
      }
    }
  }
  return results
}

function toRelPath(absPath: string): string {
  return path.relative(ROOT_DIR, absPath).split(path.sep).join('/')
}

export function stripComments(sourceCode: string): string {
  return sourceCode
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1')
}

export function extractImports(sourceCode: string): string[] {
  const clean = stripComments(sourceCode)
  const imports: string[] = []
  const regex = /(?:import\s+[\s\S]*?from\s+['"]([^'"]+)['"]|export\s+[\s\S]*?from\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\))/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(clean)) !== null) {
    const target = match[1] || match[2] || match[3]
    if (target) imports.push(target)
  }
  return imports
}

function resolveImportToRelPath(fromRelFile: string, imp: string): string | null {
  if (imp.startsWith('@/')) {
    return `src/${imp.slice(2)}`
  }
  if (imp.startsWith('.')) {
    const dir = path.posix.dirname(fromRelFile)
    return path.posix.normalize(path.posix.join(dir, imp))
  }
  return null
}

function isDbImport(fromRelFile: string, imp: string): boolean {
  if (
    imp === '@/lib/db' ||
    imp === '@/shared/db' ||
    imp.startsWith('@/shared/db/') ||
    /(^|\/)lib\/db(\.ts)?$/.test(imp) ||
    /(^|\/)shared\/db(\/|$)/.test(imp)
  ) {
    return true
  }
  const resolved = resolveImportToRelPath(fromRelFile, imp)
  if (!resolved) return false
  return (
    resolved === 'src/lib/db' ||
    resolved === 'src/lib/db.ts' ||
    resolved === 'src/shared/db' ||
    resolved.startsWith('src/shared/db/')
  )
}

export function validateArch001DomainFile(relFile: string, sourceCode: string): string[] {
  const violations: string[] = []
  const imports = extractImports(sourceCode)
  const forbiddenExternal = [/^@prisma\/client(\/|$)/, /^next(\/|$)/, /^react(\/|$)/]

  for (const imp of imports) {
    if (
      forbiddenExternal.some((pattern) => pattern.test(imp)) ||
      isDbImport(relFile, imp) ||
      /(^|\/)(infrastructure|application)(\/|$)/.test(imp)
    ) {
      violations.push(`${relFile} importa módulo proibido no domínio puro: "${imp}"`)
    }
  }
  return violations
}

export function validateArch002ApplicationFile(relFile: string, sourceCode: string): string[] {
  const violations: string[] = []
  const imports = extractImports(sourceCode)

  for (const imp of imports) {
    if (isDbImport(relFile, imp) || /(^|\/)infrastructure(\/|$)/.test(imp)) {
      violations.push(`${relFile} viola isolamento Hexagonal ao importar diretamente: "${imp}"`)
    }
  }
  return violations
}

export function validateArch003ModuleBoundaryFile(relFile: string, sourceCode: string): string[] {
  const violations: string[] = []
  const currentModuleMatch = relFile.match(/^src\/modules\/([^/]+)\//)
  if (!currentModuleMatch) return violations
  const currentModule = currentModuleMatch[1]

  const imports = extractImports(sourceCode)
  for (const imp of imports) {
    // Checa também imports relativos que mencionem outro subdomínio + camada interna
    const relativeCrossMatch = imp.match(
      /(?:^|\/)(identidade|catalogo|clientes|agenda|financeiro|comunicacao)\/(.+)$/
    )
    if (
      imp.startsWith('.') &&
      relativeCrossMatch &&
      relativeCrossMatch[1] !== currentModule &&
      relativeCrossMatch[2] !== 'index' &&
      relativeCrossMatch[2] !== 'index.ts'
    ) {
      violations.push(
        `${relFile} (módulo "${currentModule}") importa caminho interno de outro módulo: "${imp}". Use apenas "@/modules/${relativeCrossMatch[1]}".`
      )
      continue
    }

    const resolved = resolveImportToRelPath(relFile, imp)
    if (!resolved) continue

    const targetMatch = resolved.match(/^src\/modules\/([^/]+)(?:\/(.+))?$/)
    if (!targetMatch) continue

    const targetModule = targetMatch[1]
    const targetSubpath = targetMatch[2]

    if (!ALLOWED_SUBDOMAINS.has(targetModule)) {
      violations.push(
        `${relFile} importa subdomínio não autorizado pela DEC-024: "${targetModule}" via "${imp}".`
      )
      continue
    }

    if (
      targetModule !== currentModule &&
      targetSubpath !== undefined &&
      targetSubpath !== 'index' &&
      targetSubpath !== 'index.ts'
    ) {
      violations.push(
        `${relFile} (módulo "${currentModule}") importa caminho interno de outro módulo: "${imp}". Use apenas "@/modules/${targetModule}".`
      )
    }
  }
  return violations
}

export function validateArch004RouteFile(
  relFile: string,
  sourceCode: string,
  legacyAllowlist: ReadonlySet<string> = LEGACY_ROUTES_PENDING_MIGRATION,
  infraHealthRoutes: ReadonlySet<string> = INFRA_HEALTH_ROUTES,
): { violations: string[]; importsDb: boolean } {
  if (infraHealthRoutes.has(relFile)) {
    return { violations: [], importsDb: false }
  }

  const violations: string[] = []
  const imports = extractImports(sourceCode)
  const importsDb = imports.some((imp) => isDbImport(relFile, imp))

  if (importsDb && !legacyAllowlist.has(relFile)) {
    violations.push(
      `${relFile} importa "db" diretamente! Route Handlers novos ou já migrados devem chamar apenas "src/modules/<subdominio>".`
    )
  }

  for (const imp of imports) {
    const resolved = resolveImportToRelPath(relFile, imp)
    if (!resolved) continue
    const moduleInternalMatch = resolved.match(/^src\/modules\/([^/]+)\/(.+)$/)
    if (
      moduleInternalMatch &&
      moduleInternalMatch[2] !== 'index' &&
      moduleInternalMatch[2] !== 'index.ts'
    ) {
      violations.push(
        `${relFile} importa camada interna do módulo "${moduleInternalMatch[1]}" ("${imp}") pulando a fachada "@/modules/${moduleInternalMatch[1]}".`
      )
    }
  }

  return { violations, importsDb }
}

export function validateArch005SerializableFile(
  relFile: string,
  sourceCode: string,
  legacyAllowlist: ReadonlySet<string> = LEGACY_MISSING_SERIALIZABLE_ALLOWLIST,
): { violations: string[]; usesLegacyUnisolatedTx: boolean } {
  const clean = stripComments(sourceCode)
  const violations: string[] = []

  // O wrapper canônico é a única implementação autorizada a invocar txClient.$transaction
  if (relFile === 'src/shared/serializable-retry/with-serializable-tx.ts') {
    return { violations: [], usesLegacyUnisolatedTx: false }
  }

  const callsRawTransaction = /\.\$transaction\s*\(/.test(clean)
  const callsSerializableRetry = /\bwithSerializableRetry\s*\(/.test(clean)

  // Em src/modules/**, é proibido chamar .$transaction( diretamente (deve usar withSerializableTx)
  if (relFile.startsWith('src/modules/') && callsRawTransaction) {
    violations.push(
      `${relFile} invoca .$transaction() diretamente em vez de usar withSerializableTx() (ARCH-005).`
    )
  }

  let usesLegacyUnisolatedTx = false
  if (callsSerializableRetry || callsRawTransaction) {
    const hasSerializableLevel =
      /\bTransactionIsolationLevel\.Serializable\b/.test(clean) ||
      /isolationLevel\s*:\s*['"]Serializable['"]/.test(clean)

    if (!hasSerializableLevel) {
      usesLegacyUnisolatedTx = true
      if (!legacyAllowlist.has(relFile)) {
        violations.push(
          `${relFile} executa transação sem declarar TransactionIsolationLevel.Serializable (use withSerializableTx)!`
        )
      }
    }
  }

  return { violations, usesLegacyUnisolatedTx }
}

export function validateArch006RouteSession(relFile: string, sourceCode: string): string[] {
  if (relFile.startsWith('src/app/api/auth/')) return []
  const clean = stripComments(sourceCode)
  const violations: string[] = []

  if (
    /\bgetSession\s*\(/.test(clean) ||
    /\bjwtVerify\s*\(/.test(clean) ||
    /cookies\s*\(\s*\)\.get\s*\(\s*['"]fechou-session['"]/.test(clean)
  ) {
    violations.push(
      `${relFile} lê/verifica sessão diretamente em vez de usar os headers do middleware via extractTenantContext (DEC-014 / ARCH-006).`
    )
  }
  return violations
}

export function validateArch006RepositoryTenancy(relFile: string, sourceCode: string): string[] {
  const clean = stripComments(sourceCode)
  const violations: string[] = []

  if (!/\bsalonId\b/.test(clean)) {
    violations.push(
      `${relFile} é um repositório Prisma mas não referencia o identificador "salonId" no código executável (DEC-001 / ARCH-006).`
    )
  }
  return violations
}

describe('DEC-024 & DEC-025 — Architectural Fitness Functions (Guardrails Agênticos)', () => {
  it('ARCH-001: Camada domain/ (em src/domain e src/modules/*/domain) deve ser 100% pura (zero Prisma, Next, React ou Infra)', () => {
    const domainFiles = [
      ...listFilesRecursive(path.join(SRC_DIR, 'domain'), (f) => /\.(ts|tsx)$/.test(f)),
      ...listFilesRecursive(path.join(SRC_DIR, 'modules'), (f) =>
        /src[/\\]modules[/\\][^/\\]+[/\\]domain[/\\].*\.(ts|tsx)$/.test(f)
      ),
    ].filter((f) => !f.endsWith('.test.ts'))

    const violations: string[] = []
    for (const file of domainFiles) {
      const content = fs.readFileSync(file, 'utf8')
      violations.push(...validateArch001DomainFile(toRelPath(file), content))
    }

    expect(violations).toEqual([])
  })

  it('ARCH-002: Camada application/ (src/modules/*/application) não pode importar cliente Prisma (db) nem infrastructure/', () => {
    const appFiles = listFilesRecursive(path.join(SRC_DIR, 'modules'), (f) =>
      /src[/\\]modules[/\\][^/\\]+[/\\]application[/\\].*\.(ts|tsx)$/.test(f)
    ).filter((f) => !f.endsWith('.test.ts'))

    const violations: string[] = []
    for (const file of appFiles) {
      const content = fs.readFileSync(file, 'utf8')
      violations.push(...validateArch002ApplicationFile(toRelPath(file), content))
    }

    expect(violations).toEqual([])
  })

  it('ARCH-003: Fronteira entre os 6 subdomínios (src/modules/*) deve respeitar lista canônica e encapsulamento via index.ts', () => {
    const modulesDir = path.join(SRC_DIR, 'modules')
    if (!fs.existsSync(modulesDir)) {
      expect(true).toBe(true)
      return
    }

    const subdirs = fs
      .readdirSync(modulesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)

    const unknownModules = subdirs.filter((name) => !ALLOWED_SUBDOMAINS.has(name))
    expect(
      unknownModules,
      `Subdomínios não autorizados pela DEC-024/DEC-025 encontrados em src/modules/: ${unknownModules.join(', ')}`
    ).toEqual([])

    const moduleFiles = listFilesRecursive(modulesDir, (f) => /\.(ts|tsx)$/.test(f))
    const violations: string[] = []

    for (const file of moduleFiles) {
      const rel = toRelPath(file)
      const content = fs.readFileSync(file, 'utf8')
      violations.push(...validateArch003ModuleBoundaryFile(rel, content))
    }

    expect(violations).toEqual([])
  })

  it('ARCH-004: Route Handlers (src/app/api/**/route.ts) devem ser finos e respeitar a Catraca de Migração (Ratchet Allowlist)', () => {
    const routeFiles = listFilesRecursive(path.join(SRC_DIR, 'app', 'api'), (f) =>
      f.endsWith('route.ts')
    )

    const violations: string[] = []
    const staleAllowlistEntries: string[] = []
    const routesCurrentlyImportingDb = new Set<string>()

    for (const file of routeFiles) {
      const rel = toRelPath(file)
      const content = fs.readFileSync(file, 'utf8')
      const outcome = validateArch004RouteFile(rel, content)
      violations.push(...outcome.violations)
      if (outcome.importsDb) {
        routesCurrentlyImportingDb.add(rel)
      }
    }

    for (const allowedRoute of LEGACY_ROUTES_PENDING_MIGRATION) {
      if (!routesCurrentlyImportingDb.has(allowedRoute)) {
        staleAllowlistEntries.push(
          `${allowedRoute} não importa mais "db" diretamente (ou foi removida). Remova-a de LEGACY_ROUTES_PENDING_MIGRATION para travar a catraca!`
        )
      }
    }

    expect(violations).toEqual([])
    expect(staleAllowlistEntries).toEqual([])
  })

  it('ARCH-005: Toda transação deve usar withSerializableTx / declarar TransactionIsolationLevel.Serializable', () => {
    const allSrcFiles = listFilesRecursive(SRC_DIR, (f) => /\.(ts|tsx)$/.test(f)).filter(
      (f) => !f.endsWith('.test.ts') && !f.endsWith('prisma-retry.ts')
    )

    const missingIsolationViolations: string[] = []
    const staleSerializableAllowlist: string[] = []
    const currentlyUnisolatedFiles = new Set<string>()

    for (const file of allSrcFiles) {
      const rel = toRelPath(file)
      const content = fs.readFileSync(file, 'utf8')
      const outcome = validateArch005SerializableFile(rel, content)
      missingIsolationViolations.push(...outcome.violations)
      if (outcome.usesLegacyUnisolatedTx) {
        currentlyUnisolatedFiles.add(rel)
      }
    }

    for (const allowedFile of LEGACY_MISSING_SERIALIZABLE_ALLOWLIST) {
      if (!currentlyUnisolatedFiles.has(allowedFile)) {
        staleSerializableAllowlist.push(
          `${allowedFile} já foi corrigido com TransactionIsolationLevel.Serializable! Remova-o de LEGACY_MISSING_SERIALIZABLE_ALLOWLIST.`
        )
      }
    }

    expect(missingIsolationViolations).toEqual([])
    expect(staleSerializableAllowlist).toEqual([])
  })

  it('ARCH-006: Route Handlers privados não podem ler sessão diretamente (DEC-014) e Repositórios devem exigir salonId (DEC-001)', () => {
    const routeFiles = listFilesRecursive(path.join(SRC_DIR, 'app', 'api'), (f) =>
      f.endsWith('route.ts')
    )

    const sessionViolations: string[] = []
    for (const file of routeFiles) {
      const rel = toRelPath(file)
      const content = fs.readFileSync(file, 'utf8')
      sessionViolations.push(...validateArch006RouteSession(rel, content))
    }

    const repoFiles = listFilesRecursive(path.join(SRC_DIR, 'modules'), (f) =>
      /Prisma.*Repository\.ts$/.test(f)
    )
    const tenantRepoViolations: string[] = []
    for (const repoFile of repoFiles) {
      const rel = toRelPath(repoFile)
      const content = fs.readFileSync(repoFile, 'utf8')
      tenantRepoViolations.push(...validateArch006RepositoryTenancy(rel, content))
    }

    expect(sessionViolations).toEqual([])
    expect(tenantRepoViolations).toEqual([])
  })

  describe('Negative tests for ARCH-001..006 validators (AC-REM1B-05 & EC-REM1B-01)', () => {
    it('detecta violação ARCH-001 por import alias ou relativo de db, Prisma, Next, React ou infrastructure em domain/', () => {
      expect(
        validateArch001DomainFile(
          'src/modules/financeiro/domain/BadService.ts',
          `import { db } from '../../../lib/db'\nimport { NextResponse } from 'next/server'`
        )
      ).toHaveLength(2)

      expect(
        validateArch001DomainFile(
          'src/modules/financeiro/domain/BadService.ts',
          `import { PrismaRepo } from '../infrastructure/PrismaFinanceiroRepository'`
        )
      ).toHaveLength(1)
    })

    it('detecta violação ARCH-002 por import relativo ou alias de db ou infrastructure em application/', () => {
      expect(
        validateArch002ApplicationFile(
          'src/modules/financeiro/application/use-cases/Fechar.ts',
          `import { PrismaFinanceiroRepository } from '../../infrastructure/PrismaFinanceiroRepository'\nimport { db } from '../../../../shared/db/client'`
        )
      ).toHaveLength(2)
    })

    it('detecta violação ARCH-003 por import interno entre módulos (com/sem barra final ou relativo)', () => {
      expect(
        validateArch003ModuleBoundaryFile(
          'src/modules/agenda/application/use-cases/Criar.ts',
          `import { x } from '@/modules/financeiro/domain'\nimport { y } from '../../financeiro/infrastructure/PrismaRepo'`
        )
      ).toHaveLength(2)

      // Importar pela fachada pública @/modules/financeiro é permitido
      expect(
        validateArch003ModuleBoundaryFile(
          'src/modules/agenda/application/use-cases/Criar.ts',
          `import { fecharAtendimento } from '@/modules/financeiro'`
        )
      ).toEqual([])
    })

    it('detecta violação ARCH-004 quando route.ts importa db (alias/relativo) ou camada interna de módulo', () => {
      const res1 = validateArch004RouteFile(
        'src/app/api/nova-rota/route.ts',
        `import { db } from '../../../../lib/db'\nimport { Repo } from '@/modules/financeiro/infrastructure/PrismaRepo'`,
        new Set()
      )
      expect(res1.importsDb).toBe(true)
      expect(res1.violations).toHaveLength(2)
    })

    it('detecta violação ARCH-005 quando módulo chama .$transaction() direto ou comenta Serializable sem aplicá-lo', () => {
      const resModuleRawTx = validateArch005SerializableFile(
        'src/modules/financeiro/infrastructure/PrismaFinanceiroRepository.ts',
        `// TransactionIsolationLevel.Serializable\nawait this.db.$transaction(async (tx) => { return tx })`,
        new Set()
      )
      expect(resModuleRawTx.violations.length).toBeGreaterThanOrEqual(1)
    })

    it('detecta violação ARCH-006 quando route.ts chama getSession/jwtVerify ou quando repositório só tem salonId em comentário', () => {
      expect(
        validateArch006RouteSession(
          'src/app/api/clientes/route.ts',
          `import { jwtVerify } from 'jose'\nexport async function GET() { await jwtVerify(t, s) }`
        )
      ).toHaveLength(1)

      expect(
        validateArch006RepositoryTenancy(
          'src/modules/clientes/infrastructure/PrismaClientesRepository.ts',
          `// TODO: filtrar por salonId\nexport class PrismaClientesRepository { findAll() { return this.db.cliente.findMany() } }`
        )
      ).toHaveLength(1)
    })
  })
})

