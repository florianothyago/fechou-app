export interface ArmazenamentoDeFotos {
  gravar(caminho: string, bytes: Uint8Array): Promise<void>
  url(caminho: string): Promise<string | null>
  remover(caminho: string): Promise<void>
  moverParaLixeira(caminho: string): Promise<void>
  restaurarDaLixeira(caminho: string): Promise<void>
  apagarDaLixeira(caminho: string): Promise<void>
}
