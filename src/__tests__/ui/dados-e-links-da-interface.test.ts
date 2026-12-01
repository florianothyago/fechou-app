import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function fontes(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return nome === '__tests__' ? [] : fontes(caminho)
    return /\.(ts|tsx|css)$/.test(nome) && !/\.test\./.test(nome) ? [caminho] : []
  })
}

const que = (padrao: RegExp, ignorar: (caminho: string) => boolean = () => false) =>
  fontes('src').filter((caminho) => !ignorar(caminho) && padrao.test(readFileSync(caminho, 'utf8')))

describe('fontes da interface', () => {
  it('THY-56: nenhum arquivo de src chama o serviço externo de avatar', () => {
    expect(que(/dicebear/i)).toEqual([])
  })

  it('THY-60: telas fora de Clientes não montam o link do WhatsApp à mão', () => {
    // Clientes fica para a THY-59; `shared/formato` é o próprio helper.
    expect(que(/wa\.me\/(?:55)?\$\{/, (c) => !c.startsWith('src/features/') || /features\/(clientes|shared\/formato)\//.test(c))).toEqual([])
  })

  it('THY-60: a interface não exibe domínio fixo', () => {
    expect(que(/fechou\.app/, (c) => !/^src\/(app|features|components)\//.test(c))).toEqual([])
  })
})
