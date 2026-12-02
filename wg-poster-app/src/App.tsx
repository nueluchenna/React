import { AlertCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Header } from './components/Header'
import { PosterStudio } from './components/PosterStudio'
import { RulesChecklist } from './components/RulesChecklist'
import { WgDirectory } from './components/WgDirectory'
import { WgPulse } from './components/WgPulse'
import {
  getDeepLinkParams,
  setWgCodeInUrl,
  useWgData,
} from './lib/wgStore'
import type { AppTab, Language, RuleCategory } from './types'

const LANG_STORAGE_KEY = 'wg-kompass-lang'
const ACTIVE_WG_STORAGE_KEY = 'wg-kompass-active-wg'

function readInitialLanguage(): Language {
  const saved = window.localStorage.getItem(LANG_STORAGE_KEY)
  return saved === 'en' ? 'en' : 'de'
}

function readInitialWgId(): number | null {
  const saved = window.localStorage.getItem(ACTIVE_WG_STORAGE_KEY)
  if (!saved) return null
  const parsed = Number(saved)
  return Number.isFinite(parsed) ? parsed : null
}

export function App() {
  const initialDeepLink = useMemo(() => getDeepLinkParams(), [])
  const [lang, setLang] = useState<Language>(readInitialLanguage)
  const [activeTab, setActiveTab] = useState<AppTab>(
    initialDeepLink.tab ?? 'rules',
  )
  const [activeWgId, setActiveWgId] = useState<number | null>(readInitialWgId)
  const [urlWgCode, setUrlWgCode] = useState<string | null>(
    initialDeepLink.wgCode,
  )
  const [posterRoom, setPosterRoom] = useState<RuleCategory | 'all'>(
    initialDeepLink.room ?? 'kitchen',
  )

  const store = useWgData()
  const { wgs, rules: allRules, ready, mode, syncError } = store

  const activeWg = useMemo(() => {
    if (urlWgCode) {
      const byCode = wgs.find(
        (w) => w.inviteCode.toUpperCase() === urlWgCode.toUpperCase(),
      )
      if (byCode) return byCode
    }
    return (
      wgs.find((w) => w.id === activeWgId) ??
      wgs.find((w) => w.joined) ??
      wgs[0]
    )
  }, [wgs, activeWgId, urlWgCode])

  useEffect(() => {
    if (activeWg?.id != null) {
      window.localStorage.setItem(ACTIVE_WG_STORAGE_KEY, String(activeWg.id))
      setWgCodeInUrl(activeWg.inviteCode)
    }
  }, [activeWg?.id, activeWg?.inviteCode])

  const activeWgRules = useMemo(() => {
    if (!activeWg?.id) return []
    return allRules
      .filter((r) => r.wgId === activeWg.id)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1
        if (a.priority !== b.priority) return a.priority === 'high' ? -1 : 1
        return b.createdAt - a.createdAt
      })
  }, [allRules, activeWg])

  const activeTimers = useMemo(
    () =>
      activeWg?.id
        ? store.pulseTimers.filter((t) => t.wgId === activeWg.id)
        : [],
    [store.pulseTimers, activeWg],
  )
  const activeRestock = useMemo(
    () =>
      activeWg?.id
        ? store.restockItems.filter((r) => r.wgId === activeWg.id)
        : [],
    [store.restockItems, activeWg],
  )
  const activeNudges = useMemo(
    () =>
      activeWg?.id
        ? store.pulseNudges.filter((n) => n.wgId === activeWg.id)
        : [],
    [store.pulseNudges, activeWg],
  )
  const activeIssues = useMemo(
    () =>
      activeWg?.id
        ? store.maintenanceIssues.filter((i) => i.wgId === activeWg.id)
        : [],
    [store.maintenanceIssues, activeWg],
  )
  const activeBorrowShare = useMemo(
    () =>
      activeWg?.id
        ? store.borrowShareItems.filter((b) => b.wgId === activeWg.id)
        : [],
    [store.borrowShareItems, activeWg],
  )

  const pulseBadgeCount = useMemo(() => {
    const neededRestock = activeRestock.filter(
      (r) => r.status === 'needed',
    ).length
    const openIssues = activeIssues.filter((i) => i.status === 'open').length
    return neededRestock + openIssues + activeTimers.length
  }, [activeRestock, activeIssues, activeTimers])

  const ruleCountByWg = useMemo(() => {
    const counts: Record<number, number> = {}
    for (const r of allRules) {
      counts[r.wgId] = (counts[r.wgId] ?? 0) + 1
    }
    return counts
  }, [allRules])

  function handleToggleLang() {
    const next: Language = lang === 'de' ? 'en' : 'de'
    setLang(next)
    window.localStorage.setItem(LANG_STORAGE_KEY, next)
    document.documentElement.lang = next
  }

  function handleSelectWg(wgId: number) {
    setUrlWgCode(null)
    setActiveWgId(wgId)
    window.localStorage.setItem(ACTIVE_WG_STORAGE_KEY, String(wgId))
    const chosen = wgs.find((w) => w.id === wgId)
    if (chosen) setWgCodeInUrl(chosen.inviteCode)
    setActiveTab('rules')
  }

  function handleOpenPosterForRoom(room: RuleCategory | 'all') {
    setPosterRoom(room)
    setActiveTab('posters')
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      <Header
        lang={lang}
        onToggleLang={handleToggleLang}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeWg={activeWg}
        syncMode={mode}
        pulseBadgeCount={pulseBadgeCount}
      />

      {syncError && (
        <div className="no-print mx-auto mt-4 max-w-6xl px-4 sm:px-6">
          <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>Supabase sync error: {syncError}</span>
          </div>
        </div>
      )}

      <main className="pb-16">
        {!ready ? (
          <div className="mx-auto max-w-6xl px-6 py-20 text-center text-sm text-stone-500">
            {lang === 'de' ? 'WG-Kompass wird geladen…' : 'Loading WG-Kompass…'}
          </div>
        ) : !activeWg || activeTab === 'directory' ? (
          <WgDirectory
            lang={lang}
            wgs={wgs}
            ruleCountByWg={ruleCountByWg}
            activeWgId={activeWg?.id ?? null}
            onSelectWg={handleSelectWg}
            onCreateWg={store.createWg}
            onSetWgJoined={store.setWgJoined}
          />
        ) : activeTab === 'rules' ? (
          <RulesChecklist
            lang={lang}
            wg={activeWg}
            rules={activeWgRules}
            onUpdateWg={store.updateWg}
            onAddRule={store.addRule}
            onAddRulesBulk={store.addRulesBulk}
            onUpdateRule={store.updateRule}
            onDeleteRule={store.deleteRule}
            onResetCompleted={store.resetCompletedRules}
            onOpenPosterForRoom={handleOpenPosterForRoom}
          />
        ) : activeTab === 'pulse' ? (
          <WgPulse
            lang={lang}
            wg={activeWg}
            timers={activeTimers}
            restockItems={activeRestock}
            nudges={activeNudges}
            issues={activeIssues}
            borrowShareItems={activeBorrowShare}
            onSetTimer={store.setPulseTimer}
            onClearTimer={store.clearPulseTimer}
            onUpdateRestock={store.updateRestockItem}
            onAddRestock={store.addRestockItem}
            onAddNudge={store.addPulseNudge}
            onAddIssue={store.addMaintenanceIssue}
            onUpdateIssueStatus={store.updateMaintenanceStatus}
            onDeleteIssue={store.deleteMaintenanceIssue}
            onAddBorrowShare={store.addBorrowShareItem}
            onDeleteBorrowShare={store.deleteBorrowShareItem}
          />
        ) : (
          <PosterStudio
            key={`${activeWg.id ?? 'wg'}-${posterRoom}`}
            lang={lang}
            wg={activeWg}
            rules={activeWgRules}
            initialRoom={posterRoom}
            onAddRulesBulk={store.addRulesBulk}
            onUpdateWg={store.updateWg}
          />
        )}
      </main>
    </div>
  )
}

export default App
