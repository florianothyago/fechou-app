import {
  Banknote,
  Calendar,
  ClipboardList,
  House,
  Receipt,
  Send,
  Settings,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import type { ShellId } from './access'

/** Equivalentes `lucide-react` dos ícones do lab (`lab/icons.js`): home, cal, users, send, coins (cédula), clipboard, gear, wallet, receipt, user. */
export const ICONES: Readonly<Record<ShellId, LucideIcon>> = {
  inicio: House,
  agenda: Calendar,
  clientes: Users,
  mensagens: Send,
  financeiro: Banknote,
  cadastros: ClipboardList,
  configuracoes: Settings,
  ganhos: Wallet,
  historico: Receipt,
  perfil: User,
}
