'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Calendar, ClipboardList, Briefcase, User } from 'lucide-react'

interface NavTab {
  href: string
  label: string
  icon: React.ElementType
}

const tabs: NavTab[] = [
  { href: '/profissional', label: 'Hoje', icon: Calendar },
  { href: '/profissional/agendamentos', label: 'Historico', icon: ClipboardList },
  { href: '/profissional/servicos', label: 'Servicos', icon: Briefcase },
  { href: '/profissional/perfil', label: 'Perfil', icon: User },
]

export function ProfissionalNav() {
  const pathname = usePathname()

  const isActive = (href: string) =>
    href === '/profissional' ? pathname === '/profissional' : pathname.startsWith(href)

  return (
    <nav aria-label="Navegacao do portal profissional" className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div
        className="mx-auto grid max-w-2xl grid-cols-4 px-1"
      >
        {tabs.map(tab => {
          const ativo = isActive(tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={ativo ? 'page' : undefined}
              className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C75B61]"
            >
              <tab.icon
                className={`h-5 w-5 transition-all ${ativo ? 'text-[#F28482]' : 'text-gray-400'}`}
                strokeWidth={ativo ? 2.5 : 1.8}
              />
              <span
                className={`text-[10px] leading-tight transition-colors ${
                  ativo ? 'font-bold text-[#F28482]' : 'font-medium text-gray-400'
                }`}
              >
                {tab.label}
              </span>
            </Link>
          )
        })}

      </div>
    </nav>
  )
}
