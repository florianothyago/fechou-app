import { PostHog } from 'posthog-node'
import { lerSessaoParaObservabilidade } from './sessao-equipe'

let cliente: PostHog | null | undefined

const NOMES_PRISMA = new Set([
  'PrismaClientKnownRequestError',
  'PrismaClientUnknownRequestError',
  'PrismaClientValidationError',
  'PrismaClientInitializationError',
  'PrismaClientRustPanicError',
])
const NOMES_JS = new Set(['Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'AggregateError'])

type ErroSeguro = { name: string; code?: string }

/** Mensagem, stack, causa e metadados podem conter dados de clientes. */
export function dadosSegurosDoErro(error: unknown): ErroSeguro {
  const nome = error instanceof Error ? error.name : 'Error'
  if (!NOMES_PRISMA.has(nome)) return { name: NOMES_JS.has(nome) ? nome : 'Error' }

  const erroPrisma = error as Error & { code?: unknown; errorCode?: unknown }
  const codigo = erroPrisma.code ?? erroPrisma.errorCode
  return typeof codigo === 'string' && /^P\d{4}$/.test(codigo) ? { name: nome, code: codigo } : { name: nome }
}

function obterCliente(): PostHog | null {
  if (cliente !== undefined) return cliente
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST
  cliente = token && host ? new PostHog(token, { host }) : null
  return cliente
}

/** Propriedades enviadas junto do erro. Use somente metadados estáticos da aplicação. */
type ContextoDoErro = Record<string, string>

export async function capturarErroServidor(erro: ErroSeguro, contexto: ContextoDoErro = {}): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'edge') return
  try {
    if (!(await lerSessaoParaObservabilidade())) return

    const excecao = new Error()
    excecao.name = erro.name
    delete excecao.stack
    obterCliente()?.captureException(excecao, {
      properties: { lado: 'servidor', ...contexto, ...(erro.code && { code: erro.code }) },
    })
  } catch {
    // Observabilidade nunca pode derrubar a requisição.
  }
}

/** Apenas para testes. */
export function __reiniciarClientePostHog(): void {
  cliente = undefined
}
