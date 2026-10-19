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

function extractImports(sourceCode: string): string[] {
  const imports: string[] = []
  const regex = /(?:import\s+[\s\S]*?from\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\))/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(sourceCode)) !== null) {
    const target = match[1] || match[2]
    if (target) imports.push(target)
  }
  return imports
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
    const forbiddenPatterns = [
      /^@prisma\/client/,
      /^@\/lib\/db/,
      /^@\/shared\/db/,
      /^next(\/|$)/,
      /^react(\/|$)/,
      /\/infrastructure(\/|$)/,
      /\/application(\/|$)/,
    ]

    for (const file of domainFiles) {
      const content = fs.readFileSync(file, 'utf8')
      const imports = extractImports(content)
      for (const imp of imports) {
        if (forbiddenPatterns.some((pattern) => pattern.test(imp))) {
          violations.push(`${toRelPath(file)} importa módulo proibido no domínio puro: "${imp}"`)
        }
      }
    }

    expect(violations).toEqual([])
  })

  it('ARCH-002: Camada application/ (src/modules/*/application) não pode importar cliente Prisma (db) nem infrastructure/', () => {
    const appFiles = listFilesRecursive(path.join(SRC_DIR, 'modules'), (f) =>
      /src[/\\]modules[/\\][^/\\]+[/\\]application[/\\].*\.(ts|tsx)$/.test(f)
    ).filter((f) => !f.endsWith('.test.ts'))

    const violations: string[] = []
    const forbiddenPatterns = [/^@\/lib\/db/, /^@\/shared\/db/, /\/infrastructure(\/|$)/]

    for (const file of appFiles) {
      const content = fs.readFileSync(file, 'utf8')
      const imports = extractImports(content)
      for (const imp of imports) {
        if (forbiddenPatterns.some((pattern) => pattern.test(imp))) {
          violations.push(
            `${toRelPath(file)} viola isolamento Hexagonal ao importar diretamente: "${imp}"`
          )
        }
      }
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
      const currentModuleMatch = rel.match(/^src\/modules\/([^/]+)\//)
      if (!currentModuleMatch) continue
      const currentModule = currentModuleMatch[1]

      const content = fs.readFileSync(file, 'utf8')
      const imports = extractImports(content)

      for (const imp of imports) {
        const crossAliasMatch = imp.match(/^@\/modules\/([^/]+)\/(.+)$/)
        if (
          crossAliasMatch &&
          crossAliasMatch[1] !== currentModule &&
          crossAliasMatch[2] !== 'index'
        ) {
          violations.push(
            `${rel} (módulo "${currentModule}") importa caminho interno de outro módulo: "${imp}". Use apenas "@/modules/${crossAliasMatch[1]}".`
          )
        }
      }
    }

    expect(violations).toEqual([])
  })

  it('ARCH-004: Route Handlers (src/app/api/**/route.ts) devem ser finos e respeitar a Catraca de Migração (Ratchet Allowlist)', () => {
    const routeFiles = listFilesRecursive(path.join(SRC_DIR, 'app', 'api'), (f) =>
      f.endsWith('route.ts')
    )

    const unauthorizedDirectDbImports: string[] = []
    const staleAllowlistEntries: string[] = []

    const routesCurrentlyImportingDb = new Set<string>()

    for (const file of routeFiles) {
      const rel = toRelPath(file)
      if (INFRA_HEALTH_ROUTES.has(rel)) continue

      const content = fs.readFileSync(file, 'utf8')
      const imports = extractImports(content)
      const importsDbDirectly = imports.some(
        (imp) => imp === '@/lib/db' || imp === '@/shared/db' || imp === '@/shared/db/client'
      )

      if (importsDbDirectly) {
        routesCurrentlyImportingDb.add(rel)
        if (!LEGACY_ROUTES_PENDING_MIGRATION.has(rel)) {
          unauthorizedDirectDbImports.push(
            `${rel} importa "db" diretamente! Route Handlers novos ou já migrados devem chamar apenas "src/modules/<subdominio>".`
          )
        }
      }
    }

    for (const allowedRoute of LEGACY_ROUTES_PENDING_MIGRATION) {
      if (!routesCurrentlyImportingDb.has(allowedRoute)) {
        staleAllowlistEntries.push(
          `${allowedRoute} não importa mais "db" diretamente (ou foi removida). Remova-a de LEGACY_ROUTES_PENDING_MIGRATION para travar a catraca!`
        )
      }
    }

    expect(unauthorizedDirectDbImports).toEqual([])
    expect(staleAllowlistEntries).toEqual([])
  })

  it('ARCH-005: Todo uso de withSerializableRetry / withSerializableTx deve declarar TransactionIsolationLevel.Serializable', () => {
    const allSrcFiles = listFilesRecursive(SRC_DIR, (f) => /\.(ts|tsx)$/.test(f)).filter(
      (f) => !f.endsWith('.test.ts') && !f.endsWith('prisma-retry.ts')
    )

    const missingIsolationViolations: string[] = []
    const staleSerializableAllowlist: string[] = []

    for (const file of allSrcFiles) {
      const rel = toRelPath(file)
      const content = fs.readFileSync(file, 'utf8')

      if (content.includes('withSerializableRetry(')) {
        const hasSerializableLevel =
          content.includes('TransactionIsolationLevel.Serializable') ||
          content.includes("isolationLevel: 'Serializable'")

        if (!hasSerializableLevel) {
          if (!LEGACY_MISSING_SERIALIZABLE_ALLOWLIST.has(rel)) {
            missingIsolationViolations.push(
              `${rel} chama withSerializableRetry sem declarar TransactionIsolationLevel.Serializable!`
            )
          }
        } else if (LEGACY_MISSING_SERIALIZABLE_ALLOWLIST.has(rel)) {
          staleSerializableAllowlist.push(
            `${rel} já foi corrigido com TransactionIsolationLevel.Serializable! Remova-o de LEGACY_MISSING_SERIALIZABLE_ALLOWLIST.`
          )
        }
      }
    }

    expect(missingIsolationViolations).toEqual([])
    expect(staleSerializableAllowlist).toEqual([])
  })

  it('ARCH-006: Route Handlers privados não podem chamar getSession() diretamente (DEC-014) e Repositórios devem exigir salonId (DEC-001)', () => {
    const routeFiles = listFilesRecursive(path.join(SRC_DIR, 'app', 'api'), (f) =>
      f.endsWith('route.ts')
    )

    const sessionViolations: string[] = []
    for (const file of routeFiles) {
      const rel = toRelPath(file)
      if (rel.startsWith('src/app/api/auth/')) continue
      const content = fs.readFileSync(file, 'utf8')
      if (content.includes('getSession(')) {
        sessionViolations.push(
          `${rel} chama getSession() diretamente em vez de ler headers x-salon-id / x-user-role (DEC-014).`
        )
      }
    }

    const repoFiles = listFilesRecursive(path.join(SRC_DIR, 'modules'), (f) =>
      /Prisma.*Repository\.ts$/.test(f)
    )
    const tenantRepoViolations: string[] = []
    for (const repoFile of repoFiles) {
      const rel = toRelPath(repoFile)
      const content = fs.readFileSync(repoFile, 'utf8')
      if (!content.includes('salonId')) {
        tenantRepoViolations.push(
          `${rel} é um repositório Prisma mas não referencia "salonId" (violação de multi-tenancy DEC-001).`
        )
      }
    }

    expect(sessionViolations).toEqual([])
    expect(tenantRepoViolations).toEqual([])
  })
})
