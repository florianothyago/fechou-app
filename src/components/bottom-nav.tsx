'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { BarChart3, Users, CalendarPlus, Coins, Settings, LogOut } from 'lucide-react'

interface NavTab {
  href: string
  label: string
  icon: React.ElementType
  fab?: boolean
}

const tabsLeft: NavTab[] = [
  { href: '/', label: 'Dashboard', icon: BarChart3 },
  { href: '/clientes', label: 'Clientes', icon: Users },
]

const tabsRight: NavTab[] = [
  { href: '/financeiro', label: 'Financeiro', icon: Coins },
  { href: '#config', label: 'Config', icon: Settings },
]

export function BottomNav({ tema, onOpenConfig, userName }: { tema?: 'day' | 'night'; onOpenConfig?: () => void; userName?: string }) {
  const pathname = usePathname()
  const isDay = tema !== 'night'

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.href = '/login'
  }

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href)

  const TabItem = ({ tab }: { tab: NavTab }) => {
    const ativo = isActive(tab.href)
    return (
      <Link
        href={tab.href}
        className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors"
      >
        <tab.icon
          className={`h-5 w-5 transition-all ${ativo ? 'text-[#907AD6]' : 'text-gray-400'}`}
          strokeWidth={ativo ? 2.5 : 1.8}
        />
        <span
          className={`text-[10px] leading-tight transition-colors ${
            ativo ? 'font-bold text-[#907AD6]' : 'font-medium text-gray-400'
          }`}
        >
          {tab.label}
        </span>
      </Link>
    )
  }

  return (
    <nav
      className="fixed bottom-4 left-3 right-3 z-50 mx-auto max-w-lg"
      style={{
        borderRadius: '9999px',
        boxShadow: isDay
          ? '0 4px 24px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.04)'
          : '0 4px 24px rgba(0,0,0,0.4), 0 1px 3px rgba(0,0,0,0.2)',
      }}
    >
      <div
        className="flex items-end justify-around px-2 pt-2 pb-3"
        style={{
          backgroundColor: isDay ? 'rgba(255,255,255,0.97)' : '#1E1E1E',
          borderRadius: '9999px',
          border: isDay ? '1px solid rgba(0,0,0,0.06)' : '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {/* Left: Dashboard + Clientes */}
        <div className="flex items-end gap-0.5 flex-1 justify-end">
          {tabsLeft.map(tab => (
            <TabItem key={tab.href} tab={tab} />
          ))}
        </div>

        {/* Center: FAB Agenda */}
        <Link href="/agenda" className="relative -mt-8 flex flex-col items-center">
          <div
            className="w-[58px] h-[58px] rounded-full flex items-center justify-center transition-all duration-300"
            style={{
              background: isDay ? '#F28482' : '#264653',
              boxShadow: isDay
                ? '0 4px 20px rgba(242,132,130,0.45)'
                : '0 4px 20px rgba(38,70,83,0.6)',
              transform: isActive('/agenda') ? 'scale(1.08)' : 'scale(1)',
            }}
          >
            <CalendarPlus className="h-6 w-6 text-white" strokeWidth={2} />
          </div>
          <span
            className={`text-[10px] leading-tight mt-1 font-medium transition-colors ${
              isActive('/agenda')
                ? 'text-[#907AD6] font-bold'
                : isDay
                ? 'text-gray-400'
                : 'text-gray-500'
            }`}
          >
            Agenda
          </span>
        </Link>

        {/* Right: Financeiro + Config */}
        <div className="flex items-end gap-0.5 flex-1 justify-start relative">
          {tabsRight.map(tab => {
            if (tab.href === '#config') {
              return (
                <button
                  key="config"
                  onClick={onOpenConfig}
                  className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors bg-transparent border-0 cursor-pointer"
                >
                  <Settings className="h-5 w-5 text-gray-400" strokeWidth={1.8} />
                  <span className="text-[10px] leading-tight font-medium text-gray-400">
                    {userName || 'Config'}
                  </span>
                </button>
              )
            }
            return <TabItem key={tab.href} tab={tab} />
          })}

        {/* Logout button */}
        <button onClick={handleLogout} className="absolute -top-1 right-2 p-1.5 rounded-full transition-colors bg-transparent border-0 cursor-pointer" title="Sair">
          <LogOut className="h-4 w-4 text-gray-300 hover:text-red-400" />
        </button>
        </div>
      </div>
    </nav>
  )
}