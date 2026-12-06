import {
  Activity,
  Building2,
  Check,
  CheckSquare,
  Compass,
  Languages,
  Link2,
  Printer,
} from 'lucide-react'
import { useState } from 'react'
import { getCopy } from '../i18n'
import { buildShareableWgUrl } from '../lib/wgStore'
import type { AppTab, Language, WgProfile } from '../types'

interface HeaderProps {
  lang: Language
  onToggleLang: () => void
  activeTab: AppTab
  onSelectTab: (tab: AppTab) => void
  activeWg: WgProfile | undefined
  syncMode: 'supabase' | 'local'
  pulseBadgeCount?: number
}

export function Header({
  lang,
  onToggleLang,
  activeTab,
  onSelectTab,
  activeWg,
  syncMode,
  pulseBadgeCount = 0,
}: HeaderProps) {
  const t = getCopy(lang)
  const [copied, setCopied] = useState(false)

  const navItems: {
    id: AppTab
    label: string
    icon: typeof CheckSquare
    badge?: number
  }[] = [
    { id: 'rules', label: t.nav.rules, icon: CheckSquare },
    { id: 'posters', label: t.nav.posters, icon: Printer },
    {
      id: 'pulse',
      label: t.nav.pulse,
      icon: Activity,
      badge: pulseBadgeCount > 0 ? pulseBadgeCount : undefined,
    },
    { id: 'directory', label: t.nav.directory, icon: Building2 },
  ]

  async function handleCopyLink() {
    if (!activeWg) return
    const url = buildShareableWgUrl(activeWg.inviteCode)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt(t.copyWgLink, url)
    }
  }

  return (
    <>
      <header className="no-print sticky top-0 z-30 border-b border-[#F1F5F9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-5 sm:px-8">
          {/* Left: Manni Brand Mark */}
          <button
            type="button"
            onClick={() => onSelectTab('rules')}
            className="flex cursor-pointer items-center gap-2.5 text-left transition-opacity hover:opacity-85"
          >
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1221] text-white">
              <Compass className="h-4.5 w-4.5" />
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
            </div>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0B1221]">
              wg-kompass
            </span>
          </button>

          {/* Center: Desktop Pill Nav */}
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {navItems.map(({ id, label, icon: Icon, badge }) => {
              const isActive = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm transition ${
                    isActive
                      ? 'bg-[#EBF0F5] font-semibold text-[#0B1221]'
                      : 'font-medium text-[#526077] hover:bg-[#F4F6F9] hover:text-[#0B1221]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                  {badge !== undefined && (
                    <span className="rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                      {badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Right: Status + Shareable WG Pill + DE/EN Toggle */}
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full bg-[#EBF0F5] px-3.5 py-1.5 text-xs font-semibold text-[#0B1221] lg:inline-flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  syncMode === 'supabase' ? 'bg-[#0D9488]' : 'bg-[#2563EB]'
                }`}
              />
              <span>{syncMode === 'supabase' ? t.syncLive : t.syncLocal}</span>
            </span>

            {activeWg && (
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                title={t.copyWgLink}
                className="hidden cursor-pointer items-center gap-1.5 rounded-full bg-[#EBF0F5] px-3.5 py-1.5 text-xs font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0] sm:inline-flex"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0D9488]" />
                    <span className="text-[#0F766E]">{t.copiedWgLink}</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span className="max-w-[110px] truncate">{activeWg.name}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EBF0F5] px-3.5 py-1.5 text-xs font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
              aria-label="Toggle language DE / EN"
            >
              <Languages className="h-3.5 w-3.5 text-[#2563EB]" />
              <span className={lang === 'de' ? 'text-[#0B1221]' : 'text-[#7C8BA1]'}>
                DE
              </span>
              <span className="text-[#7C8BA1]">/</span>
              <span className={lang === 'en' ? 'text-[#0B1221]' : 'text-[#7C8BA1]'}>
                EN
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Flat Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Primary"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#E6EAF0] bg-white/95 px-3 py-2 backdrop-blur-md md:hidden"
      >
        {navItems.map(({ id, label, icon: Icon, badge }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`relative flex cursor-pointer flex-col items-center gap-0.5 rounded-full px-3 py-1 text-[11px] transition ${
                isActive
                  ? 'font-semibold text-[#0B1221]'
                  : 'font-medium text-[#7C8BA1]'
              }`}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={isActive ? 2.2 : 1.7}
              />
              <span>{label}</span>
              {badge !== undefined && (
                <span className="absolute top-0.5 right-1.5 rounded-full bg-[#2563EB] px-1.5 py-0.2 text-[9px] font-bold text-white tabular-nums">
                  {badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>
    </>
  )
}
