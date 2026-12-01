export class PrazoExcedido extends Error {}

export async function comPrazo<T>(trabalho: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      trabalho,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new PrazoExcedido('Prazo excedido')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
