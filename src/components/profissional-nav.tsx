'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Calendar, Briefcase, User, LogOut } from 'lucide-react'

interface NavTab {
  href: string
  label: string
  icon: React.ElementType
}

const tabs: NavTab[] = [
  { href: '/profissional', label: 'Hoje', icon: Calendar },
  { href: '/profissional/servicos', label: 'Servicos', icon: Briefcase },
  { href: '/profissional/perfil', label: 'Perfil', icon: User },
]

export function ProfissionalNav({ userName }: { userName?: string }) {
  const pathname = usePathname()

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.href = '/login'
  }

  const isActive = (href: string) =>
    href === '/profissional' ? pathname === '/profissional' : pathname.startsWith(href)

  return (
    <nav className="fixed bottom-4 left-3 right-3 z-50 mx-auto max-w-lg">
      <div
        className="flex items-center justify-around px-4 pt-2 pb-3"
        style={{
          backgroundColor: 'rgba(255,255,255,0.97)',
          borderRadius: '9999px',
          border: '1px solid rgba(0,0,0,0.06)',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        {tabs.map(tab => {
          const ativo = isActive(tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors"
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

        {/* Nome + Logout */}
        <div className="flex flex-col items-center gap-0.5 px-2">
          <span className="text-[10px] leading-tight font-medium text-gray-400 truncate max-w-[60px]">
            {userName || 'Sair'}
          </span>
          <button
            onClick={handleLogout}
            className="p-0.5 rounded-full transition-colors bg-transparent border-0 cursor-pointer"
            title="Sair"
          >
            <LogOut className="h-4 w-4 text-gray-300 hover:text-red-400" />
          </button>
        </div>
      </div>
    </nav>
  )
}