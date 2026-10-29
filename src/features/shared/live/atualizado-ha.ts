/** Texto do selo "atualizado há X min". `null` quando ainda não há horário. */
export function formatarAtualizadoHa(ultimaAtualizacao: number | null, agora: number): string | null {
  if (ultimaAtualizacao === null) return null
  const minutos = Math.max(0, Math.floor((agora - ultimaAtualizacao) / 60_000))
  if (minutos < 1) return 'atualizado agora'
  if (minutos < 60) return `atualizado há ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `atualizado há ${horas} h`
  return `atualizado há ${Math.floor(horas / 24)} d`
}
