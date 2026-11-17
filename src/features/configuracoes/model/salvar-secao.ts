import type { ConfigDados } from '../api/configuracoes-client'

/** Estado do salvamento de uma seção (comando com "Desfazer"). */
export interface SalvarSecao {
  /** `true` enquanto a intenção está preparada, enviando ou incerta. */
  ocupado: boolean
  enviando: boolean
  /** A resposta se perdeu: o servidor pode ou não ter salvo. `tentarDeNovo` repete a MESMA tentativa. */
  incerto: boolean
  /** Mensagem do servidor ("Valor fora da faixa") ou texto padrão; `null` sem erro. */
  erro: string | null
  salvar(dados: ConfigDados, anterior: ConfigDados): void
  tentarDeNovo(): void
}
