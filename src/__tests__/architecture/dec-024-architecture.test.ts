import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe,expect,it } from 'vitest'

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
 * - WP-001..WP-005 zeraram esta allowlist; o teste impede regressões (mecanismo Ratchet).
 */
const LEGACY_ROUTES_PENDING_MIGRATION = new Set<string>([
])

/**
 * Rotas de infraestrutura técnica que têm permissão permanente para pingar o banco.
 */
const INFRA_HEALTH_ROUTES = new Set(['src/app/api/health/route.ts'])

/**
 * CATRACA DE ISOLAMENTO SERIALIZABLE (ARCH-005):
 * WP-002 e WP-004 corrigiram as exceções financeiras e de registro. A allowlist vazia impede
 * nova transação de negócio sem `TransactionIsolationLevel.Serializable`.
 */
const LEGACY_MISSING_SERIALIZABLE_ALLOWLIST = new Set<string>([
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
  const source = ts.createSourceFile('source.ts', sourceCode, ts.ScriptTarget.Latest, true)
  const imports: string[] = []
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text)
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require')) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) imports.push(node.arguments[0].text)
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) imports.push(node.argument.literal.text)
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression && ts.isStringLiteral(node.moduleReference.expression)) imports.push(node.moduleReference.expression.text)
    ts.forEachChild(node, visit)
  }
  visit(source)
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
    if (isDbImport(relFile, imp) || /^(?:@prisma\/client|next|react)(?:\/|$)/.test(imp) || /(^|\/)infrastructure(\/|$)/.test(imp)) {
      violations.push(`${relFile} viola isolamento Hexagonal ao importar diretamente: "${imp}"`)
    }
  }
  return violations
}

/** Features run in the browser; server composition belongs behind HTTP. */
export function validateFeatureBoundary(relFile: string, sourceCode: string): string[] {
  return extractImports(sourceCode).flatMap(imp => {
    const resolved = resolveImportToRelPath(relFile, imp) ?? ''
    const forbidden = isDbImport(relFile, imp) || /^(?:@prisma\/|node:|next\/(?:server|headers)(?:\/|$))/.test(imp)
      || resolved.startsWith('src/modules/')
      || /^src\/shared\/(?:transactional-events|serializable-retry|public-booking|session-response)(?:\/|$)/.test(resolved)
    return forbidden ? [`${relFile}: feature importa dependência de servidor: "${imp}"`] : []
  })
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
  const violations: string[] = []
  if (relFile === 'src/shared/serializable-retry/with-serializable-tx.ts') return { violations, usesLegacyUnisolatedTx: false }
  const source = ts.createSourceFile(relFile, sourceCode, ts.ScriptTarget.Latest, true)
  let usesLegacyUnisolatedTx = false
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === '$transaction') {
      if (relFile.startsWith('src/modules/')) violations.push(`${relFile} deve usar withSerializableTx em vez de $transaction diretamente`)
      const options = node.arguments[1]
      const serializable = options && ts.isObjectLiteralExpression(options) && options.properties.some(prop => {
        if (!ts.isPropertyAssignment(prop) || prop.name.getText(source).replace(/['"]/g, '') !== 'isolationLevel') return false
        return (ts.isStringLiteral(prop.initializer) && prop.initializer.text === 'Serializable') ||
          (ts.isPropertyAccessExpression(prop.initializer) && prop.initializer.name.text === 'Serializable' && prop.initializer.expression.getText(source).endsWith('TransactionIsolationLevel'))
      })
      if (!serializable) {
        usesLegacyUnisolatedTx = true
        if (!legacyAllowlist.has(relFile)) violations.push(`${relFile}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} transação sem Serializable`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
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

/** Ports describe domain operations and DTOs; transport and persistence stay at the edges. */
export function validatePortContract(relFile: string, sourceCode: string): string[] {
  const source = ts.createSourceFile(relFile, sourceCode, ts.ScriptTarget.Latest, true)
  const violations: string[] = []
  const visit = (node: ts.Node) => {
    if (node.kind === ts.SyntaxKind.AnyKeyword) violations.push(`${relFile}: contrato contém any`)
    if (ts.isTypeReferenceNode(node) && ['URLSearchParams', 'Request', 'Response', 'NextRequest', 'NextResponse'].includes(node.typeName.getText(source)))
      violations.push(`${relFile}: contrato depende do transporte HTTP`)
    ts.forEachChild(node, visit)
  }
  visit(source)
  for (const imported of extractImports(sourceCode)) {
    if (imported.startsWith('@prisma/') || imported.startsWith('next/')) violations.push(`${relFile}: contrato depende de ${imported}`)
  }
  return violations
}

export function validateFacadeExports(relFile: string, sourceCode: string): string[] {
  const source = ts.createSourceFile(relFile, sourceCode, ts.ScriptTarget.Latest, true)
  return source.statements.flatMap(node =>
    ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text.includes('/infrastructure/')
      ? [`${relFile}: fachada exporta infraestrutura diretamente`] : [])
}

const ADAPTER_FORBIDDEN_DECISION_PATTERNS: Readonly<Record<string, ReadonlyArray<{ pattern: RegExp; reason: string }>>> = {
  financeiro: [
    { pattern: /ComissionEngine/, reason: 'adaptador financeiro não deve importar ComissionEngine diretamente' },
    { pattern: /applyTipAndAssistant|buildPreviewDigestInput/, reason: 'adaptador financeiro não deve calcular comissão/gorjeta/assistente/prévia' },
  ],
  agenda: [
    { pattern: /DisponibilidadeEngine|temSobreposicao|verificarConflito/, reason: 'adaptador da agenda não deve decidir conflito de disponibilidade' },
    { pattern: /AgendamentoStatusMachine|assertMutable/, reason: 'adaptador da agenda não deve executar máquina de estados' },
  ],
  comunicacao: [
    { pattern: /hookValidity|messageEligibility|renderHook|whatsAppLink/, reason: 'adaptador de comunicação não deve decidir elegibilidade/conteúdo de mensagem' },
    { pattern: /RetentionPolicy|\bretention\b/, reason: 'adaptador de comunicação não deve chamar política de retenção' },
  ],
  clientes: [
    { pattern: /RetentionPolicy|avaliarElegibilidadeRetencao/, reason: 'adaptador de clientes não deve classificar retenção na persistência' },
  ],
  catalogo: [
    { pattern: /CatalogPolicy|prepareProfessionalWrite|prepareServiceWrite|prepareExtraWrite|prepareRuleWrite/, reason: 'adaptador de catálogo não deve preparar/normalizar regras de escrita' },
  ],
}

export function validateAdapterResponsibility(relFile: string, sourceCode: string): string[] {
  const match = relFile.match(/^src\/modules\/([^/]+)\/infrastructure\/(.+\.ts)$/)
  if (!match) return []
  const [, moduleName] = match
  const rules = ADAPTER_FORBIDDEN_DECISION_PATTERNS[moduleName]
  if (!rules) return []
  const clean = stripComments(sourceCode)
  const violations: string[] = []
  for (const rule of rules) {
    if (rule.pattern.test(clean)) {
      violations.push(`${relFile}: ${rule.reason}`)
    }
  }
  return violations
}

describe('DEC-024 & DEC-025 — Architectural Fitness Functions (Guardrails Agênticos)', () => {
  it('ARCH-003: features acessam o servidor por contratos HTTP', () => {
    const files = listFilesRecursive(path.join(SRC_DIR, 'features'), file => /\.tsx?$/.test(file) && !file.includes('__tests__') && !/\.test\.tsx?$/.test(file))
    const violations = files.flatMap(file => validateFeatureBoundary(toRelPath(file), fs.readFileSync(file, 'utf8')))
    expect(violations, violations.join('\n')).toEqual([])
  })

  it('detecta persistência por import de tipo e dependências de servidor em features', () => {
    expect(validateArch002ApplicationFile('src/modules/agenda/application/read.ts', `type Bad = import('@prisma/client').PrismaClient`)).toHaveLength(1)
    expect(validateArch002ApplicationFile('src/modules/agenda/application/read.ts', `import React from 'react'`)).toHaveLength(1)
    for (const source of [
      `import { agenda } from '@/modules/agenda'`,
      `import type { PrismaClient } from '@prisma/client'`,
      `const db = require('@/lib/db')`,
      `const module = import('../../modules/agenda')`,
      `import db = require('@/lib/db')`,
    ]) expect(validateFeatureBoundary('src/features/shared/read.ts', source)).toHaveLength(1)
    expect(validateFeatureBoundary('src/features/shared/read.ts', `// import x from '@/lib/db'\nconst label = "@/modules/agenda"`)).toEqual([])
    expect(validateFeatureBoundary('src/features/shared/read.ts', `import type { HttpError } from './http/http-error'`)).toEqual([])
  })

  it('ARCH-002: todos os ports e DTOs têm contratos explícitos sem any, Prisma ou transporte HTTP', () => {
    const files = [...listFilesRecursive(path.join(SRC_DIR, 'modules'), file => /[/\\]application[/\\]ports[/\\].*\.ts$/.test(file)), ...listFilesRecursive(path.join(SRC_DIR, 'shared/application/ports'), file => /\.ts$/.test(file) && !file.includes('__tests__'))]
    expect(files.length).toBeGreaterThan(6)
    const violations = files.flatMap(file => validatePortContract(toRelPath(file), fs.readFileSync(file, 'utf8')))
    expect(violations, violations.join('\n')).toEqual([])
  })

  it('ARCH-003: fachadas não reexportam consultas de infraestrutura', () => {
    const violations = [...ALLOWED_SUBDOMAINS].flatMap(module => {
      const rel = `src/modules/${module}/index.ts`
      return validateFacadeExports(rel, fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8'))
    })
    expect(violations, violations.join('\n')).toEqual([])
  })

  it('detecta contratos frouxos e transporte/persistência nos ports, inclusive imports de tipo', () => {
    expect(validatePortContract('port.ts', `import type {Prisma} from '@prisma/client'; interface Bad { execute(q:URLSearchParams):Promise<any> }`)).toHaveLength(3)
    expect(validatePortContract('port.ts', `interface Good { save(input:{nome:string}):Promise<{id:string}> }`)).toEqual([])
  })

  it('detecta reexport de infraestrutura sem confundir composição por import ou exports de domínio', () => {
    expect(validateFacadeExports('index.ts', `export {list} from './infrastructure/queries/list'`)).toHaveLength(1)
    expect(validateFacadeExports('index.ts', `import {Repo} from './infrastructure/Repo'; export {policy} from './domain/Policy'`)).toEqual([])
  })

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

    expect(violations, violations.join('\n')).toEqual([])
  })

  it('ARCH-002: Camada application/ (src/modules/*/application) não pode importar cliente Prisma (db) nem infrastructure/', () => {
    const appFiles = listFilesRecursive(path.join(SRC_DIR, 'modules'), (f) =>
      /src[/\\]modules[/\\][^/\\]+[/\\]application[/\\].*\.(ts|tsx)$/.test(f)
    ).concat(listFilesRecursive(path.join(SRC_DIR, 'shared/application'), f => /\.tsx?$/.test(f))).filter((f) => !f.endsWith('.test.ts'))

    const violations: string[] = []
    for (const file of appFiles) {
      const content = fs.readFileSync(file, 'utf8')
      violations.push(...validateArch002ApplicationFile(toRelPath(file), content))
    }

    expect(violations, violations.join('\n')).toEqual([])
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

    expect(violations, violations.join('\n')).toEqual([])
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

    expect(violations, violations.join('\n')).toEqual([])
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

    expect(missingIsolationViolations, missingIsolationViolations.join('\n')).toEqual([])
    expect(staleSerializableAllowlist, staleSerializableAllowlist.join('\n')).toEqual([])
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

    expect(sessionViolations, sessionViolations.join('\n')).toEqual([])
    expect(tenantRepoViolations, tenantRepoViolations.join('\n')).toEqual([])
  })

  it('detecta side-effect imports/require e cada transação isoladamente, sem confundir strings e comentários', () => {
    expect(extractImports("import '@prisma/client'; const x = require('next/server'); const s = \"import 'react'\";")).toEqual(['@prisma/client', 'next/server'])
    const result = validateArch005SerializableFile('src/lib/bad.ts', `await db.$transaction(fn, { isolationLevel: 'Serializable' }); await db.$transaction(fn)`, new Set())
    expect(result.violations).toHaveLength(1)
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
          'src/app/api/new-route/route.ts',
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

    it('ARCH-007: adaptadores de infraestrutura dos 6 módulos não importam nem executam motores de cálculo, elegibilidade ou máquina de estados (ARC-05)', () => {
      const infraFiles = listFilesRecursive(path.join(SRC_DIR, 'modules'), f =>
        /src[/\\]modules[/\\][^/\\]+[/\\]infrastructure[/\\].*\.ts$/.test(f) && !f.endsWith('.test.ts')
      )
      expect(infraFiles.length).toBeGreaterThanOrEqual(6)
      const violations = infraFiles.flatMap(file =>
        validateAdapterResponsibility(toRelPath(file), fs.readFileSync(file, 'utf8'))
      )
      expect(violations, violations.join('\n')).toEqual([])
    })

    it('detecta violação ARCH-007 quando adaptador de infraestrutura importa motor de comissão, disponibilidade, elegibilidade ou preparação de catálogo', () => {
      expect(
        validateAdapterResponsibility(
          'src/modules/financeiro/infrastructure/PrismaFinanceiroRepository.ts',
          `import { fecharAtendimento } from '../domain/comissao/ComissionEngine'`
        )
      ).toHaveLength(1)
      expect(
        validateAdapterResponsibility(
          'src/modules/agenda/infrastructure/PrismaAgendaRepository.ts',
          `import { temSobreposicao } from '../domain/DisponibilidadeEngine'\nimport { assertMutable } from '../domain/AgendamentoStatusMachine'`
        )
      ).toHaveLength(2)
      expect(
        validateAdapterResponsibility(
          'src/modules/comunicacao/infrastructure/PrismaComunicacaoRepository.ts',
          `import { hookValidity } from '../domain/MessagePolicy'\nimport { retention } from '@/modules/clientes'`
        )
      ).toHaveLength(2)
      expect(
        validateAdapterResponsibility(
          'src/modules/catalogo/infrastructure/PrismaCatalogoRepository.ts',
          `import { prepareServiceWrite } from '../domain/CatalogPolicy'`
        )
      ).toHaveLength(1)
    })
  })
})
