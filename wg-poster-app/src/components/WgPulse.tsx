import {
  Bell,
  Check,
  Clock,
  Copy,
  Gift,
  HandHelping,
  MessageCircle,
  Plus,
  ShoppingBasket,
  ShowerHead,
  Trash2,
  UserCheck,
  WashingMachine,
  Wind,
  Wrench,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { getCopy } from '../i18n'
import type {
  BorrowShareItem,
  BorrowShareKind,
  Language,
  MaintenanceIssue,
  MaintenanceStatus,
  PulseNudge,
  PulseTimer,
  PulseTimerKey,
  RestockItem,
  RestockStatus,
  WgProfile,
} from '../types'
import {
  buildNudgeWhatsAppText,
  buildRestockWhatsAppText,
  buildTimerWhatsAppText,
  openWhatsAppShare,
} from '../utils/companionBridge'

interface WgPulseProps {
  lang: Language
  wg: WgProfile
  timers: PulseTimer[]
  restockItems: RestockItem[]
  nudges: PulseNudge[]
  issues: MaintenanceIssue[]
  borrowShareItems: BorrowShareItem[]
  onSetTimer: (
    wgId: number,
    resource: PulseTimerKey,
    startedBy: string,
    durationMinutes: number,
    note?: string,
  ) => Promise<void>
  onClearTimer: (wgId: number, resource: PulseTimerKey) => Promise<void>
  onUpdateRestock: (
    itemId: number,
    status: RestockStatus,
    claimedBy?: string,
  ) => Promise<void>
  onAddRestock: (wgId: number, name: string) => Promise<void>
  onAddNudge: (
    wgId: number,
    textDe: string,
    textEn: string,
    durationHours?: number,
  ) => Promise<void>
  onAddIssue: (
    wgId: number,
    title: string,
    reportedBy?: string,
  ) => Promise<void>
  onUpdateIssueStatus: (
    issueId: number,
    status: MaintenanceStatus,
    reportedBy?: string,
  ) => Promise<void>
  onDeleteIssue: (issueId: number) => Promise<void>
  onAddBorrowShare: (
    wgId: number,
    kind: BorrowShareKind,
    text: string,
    author: string,
  ) => Promise<void>
  onDeleteBorrowShare: (itemId: number) => Promise<void>
}

const IDENTITY_KEY = 'wg-kompass-identity'

const QUICK_NUDGES = [
  {
    de: 'Dunstabzugshaube läuft noch in der Küche',
    en: 'Extractor hood is still running in the kitchen',
  },
  {
    de: 'Kühlschrank- oder Wohnungstür steht noch offen',
    en: 'Fridge or front door was left slightly open',
  },
  {
    de: 'Wäsche ist fertig & bereit zum Ausräumen',
    en: 'Laundry cycle finished — ready to unload',
  },
  {
    de: 'Irgendwo klingelt gerade ein Wecker',
    en: 'A phone alarm is ringing in the flat',
  },
]

export function WgPulse({
  lang,
  wg,
  timers,
  restockItems,
  nudges,
  issues,
  borrowShareItems,
  onSetTimer,
  onClearTimer,
  onUpdateRestock,
  onAddRestock,
  onAddNudge,
  onAddIssue,
  onUpdateIssueStatus,
  onDeleteIssue,
  onAddBorrowShare,
  onDeleteBorrowShare,
}: WgPulseProps) {
  const t = getCopy(lang)
  const [now, setNow] = useState(() => Date.now())
  const [actingAs, setActingAs] = useState<string>(() => {
    const saved = window.localStorage.getItem(IDENTITY_KEY)
    if (saved && wg.members.some((m) => m.name === saved)) return saved
    return wg.members[0]?.name ?? 'WG'
  })

  const [newRestock, setNewRestock] = useState('')
  const [newIssue, setNewIssue] = useState('')
  const [borrowKind, setBorrowKind] = useState<BorrowShareKind>('borrow')
  const [newBorrowText, setNewBorrowText] = useState('')
  const [copiedIssueId, setCopiedIssueId] = useState<number | null>(null)

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(interval)
  }, [])

  function handleSelectIdentity(name: string) {
    setActingAs(name)
    window.localStorage.setItem(IDENTITY_KEY, name)
  }

  const activeNudges = nudges.filter((n) => n.expiresAt > now)

  const timerConfigs: {
    key: PulseTimerKey
    label: string
    hint?: string
    icon: typeof WashingMachine
    durations: number[]
  }[] = [
    {
      key: 'washer',
      label: t.pulse.washer,
      icon: WashingMachine,
      durations: [45, 60, 90],
    },
    {
      key: 'dryer',
      label: t.pulse.dryer,
      icon: Wind,
      durations: [45, 75],
    },
    {
      key: 'bathroom',
      label: t.pulse.bathroom,
      hint: t.pulse.bathroomHint,
      icon: ShowerHead,
      durations: [20, 45],
    },
  ]

  async function handleAddRestockSubmit(e: FormEvent) {
    e.preventDefault()
    if (!newRestock.trim() || wg.id == null) return
    await onAddRestock(wg.id, newRestock.trim())
    setNewRestock('')
  }

  async function handleAddIssueSubmit(e: FormEvent) {
    e.preventDefault()
    if (!newIssue.trim() || wg.id == null) return
    await onAddIssue(wg.id, newIssue.trim(), actingAs)
    setNewIssue('')
  }

  async function handleAddBorrowSubmit(e: FormEvent) {
    e.preventDefault()
    if (!newBorrowText.trim() || wg.id == null) return
    await onAddBorrowShare(wg.id, borrowKind, newBorrowText.trim(), actingAs)
    setNewBorrowText('')
  }

  async function handleCopyLandlordDraft(issue: MaintenanceIssue) {
    const draft = `Hallo ${wg.flatInfo?.landlordContact || 'Hausverwaltung'},\n\nwir melden einen kleinen Mangel in unserer WG (${wg.name}, ${wg.district}, ${wg.city}):\n- ${issue.title}\n\nÜber eine kurze Rückmeldung zur Behebung freuen wir uns sehr.\n\nViele Grüße\n${actingAs} (${wg.name})`
    try {
      await navigator.clipboard.writeText(draft)
      setCopiedIssueId(issue.id ?? -1)
      window.setTimeout(() => setCopiedIssueId(null), 2000)
    } catch {
      window.prompt('Mängelanzeige', draft)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header + Soft Identity Picker */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-stone-900">
            {t.pulse.heading}
          </h1>
          <p className="mt-1 text-sm text-stone-600">{t.pulse.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white px-3.5 py-2 shadow-xs">
          <UserCheck className="h-4 w-4 text-[#D95D39]" />
          <span className="text-xs font-semibold text-stone-500">
            {t.pulse.actingAs}:
          </span>
          <div className="flex flex-wrap gap-1">
            {wg.members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectIdentity(m.name)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                  actingAs === m.name
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1. Shared Resource Timers */}
      <div className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
          <Clock className="h-3.5 w-3.5 text-[#D95D39]" />
          <span>{t.pulse.timersTitle}</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {timerConfigs.map(({ key, label, hint, icon: Icon, durations }) => {
            const active = timers.find((tm) => tm.resource === key)
            const remainingMin = active
              ? Math.ceil((active.endsAt - now) / 60_000)
              : 0
            const isRunning = Boolean(active && remainingMin > 0)
            const isDone = Boolean(active && remainingMin <= 0)

            return (
              <div
                key={key}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                  isRunning
                    ? 'border-[#D95D39] bg-[#FEF3EC]/60'
                    : isDone
                      ? 'border-emerald-400 bg-emerald-50/70'
                      : 'border-stone-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          isRunning
                            ? 'bg-[#D95D39] text-white'
                            : isDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-display text-base font-bold text-stone-900">
                          {label}
                        </div>
                        {hint && (
                          <div className="text-[11px] text-stone-500">
                            {hint}
                          </div>
                        )}
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isRunning
                          ? 'bg-[#D95D39] text-white'
                          : isDone
                            ? 'bg-emerald-600 text-white'
                            : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {isRunning
                        ? `${remainingMin} min`
                        : isDone
                          ? t.pulse.doneSoon
                          : t.pulse.freeNow}
                    </span>
                  </div>

                  {active && (
                    <p className="mt-2.5 text-xs text-stone-700">
                      {isRunning ? t.pulse.running : t.pulse.doneSoon} ·{' '}
                      <strong>{active.startedBy}</strong>
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {active ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppShare(
                            buildTimerWhatsAppText(
                              wg,
                              key,
                              active.startedBy,
                              remainingMin,
                              lang,
                            ),
                          )
                        }
                        title={t.pulse.shareWhatsapp}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          wg.id != null && void onClearTimer(wg.id, key)
                        }
                        className="flex-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                      >
                        {t.pulse.clearBtn}
                      </button>
                    </>
                  ) : (
                    durations.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() =>
                          wg.id != null &&
                          void onSetTimer(wg.id, key, actingAs, mins)
                        }
                        className="flex-1 rounded-xl border border-stone-200 bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-semibold text-stone-800 transition-colors hover:border-stone-900 hover:bg-stone-900 hover:text-white"
                      >
                        {t.pulse.startBtn} {mins}m
                      </button>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 2. Restock Board + 3. Neutral Nudges */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Running Low Restock Board */}
        <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
              <ShoppingBasket className="h-4 w-4 text-[#D95D39]" />
              <span>{t.pulse.restockTitle}</span>
            </div>
            {restockItems.some((i) => i.status === 'needed') && (
              <button
                type="button"
                onClick={() =>
                  openWhatsAppShare(
                    buildRestockWhatsAppText(
                      wg,
                      restockItems.filter((i) => i.status === 'needed'),
                      lang,
                    ),
                  )
                }
                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <MessageCircle className="h-3 w-3" />
                <span>{t.pulse.sendListWhatsapp}</span>
              </button>
            )}
          </div>

          <div className="mt-3.5 space-y-2">
            {restockItems.map((item) => (
              <div
                key={item.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 ${
                  item.status === 'needed'
                    ? 'border-[#D95D39]/40 bg-[#FEF3EC]/60'
                    : item.status === 'claimed'
                      ? 'border-amber-200 bg-amber-50/70'
                      : 'border-stone-200 bg-[#FAF8F5]'
                }`}
              >
                <div>
                  <span className="text-sm font-semibold text-stone-900">
                    {item.name}
                  </span>
                  <div className="text-[11px] text-stone-500">
                    {item.status === 'needed'
                      ? t.pulse.needed
                      : item.status === 'claimed'
                        ? `${t.pulse.claimed}: ${item.claimedBy ?? actingAs}`
                        : t.pulse.stocked}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {item.status === 'stocked' && item.id != null && (
                    <button
                      type="button"
                      onClick={() => void onUpdateRestock(item.id!, 'needed')}
                      className="rounded-xl border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:border-[#D95D39] hover:text-[#D95D39]"
                    >
                      {t.pulse.markNeeded}
                    </button>
                  )}
                  {item.status === 'needed' && item.id != null && (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateRestock(item.id!, 'claimed', actingAs)
                      }
                      className="rounded-xl bg-[#D95D39] px-3 py-1 text-xs font-semibold text-white hover:bg-[#c14f2d]"
                    >
                      {t.pulse.claimBtn}
                    </button>
                  )}
                  {item.status !== 'stocked' && item.id != null && (
                    <button
                      type="button"
                      onClick={() => void onUpdateRestock(item.id!, 'stocked')}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <Check className="h-3 w-3" />
                      <span>{t.pulse.markStocked}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddRestockSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              value={newRestock}
              onChange={(e) => setNewRestock(e.target.value)}
              placeholder={t.pulse.addRestockPlaceholder}
              className="flex-1 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-xs text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>

        {/* Neutral "Blame the App" Nudges */}
        <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Bell className="h-4 w-4 text-[#D95D39]" />
            <span>{t.pulse.nudgesTitle}</span>
          </div>
          <p className="mt-1 text-xs text-stone-500">{t.pulse.nudgesHint}</p>

          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_NUDGES.map((nudge) => (
              <button
                key={nudge.en}
                type="button"
                onClick={() =>
                  wg.id != null &&
                  void onAddNudge(wg.id, nudge.de, nudge.en, 3)
                }
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-1.5 text-left text-xs font-semibold text-stone-800 transition-colors hover:border-[#D95D39] hover:bg-[#FEF3EC] hover:text-[#D95D39]"
              >
                + {lang === 'de' ? nudge.de : nudge.en}
              </button>
            ))}
          </div>

          <div className="mt-4 border-t border-stone-100 pt-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              {t.pulse.activeNudges} ({activeNudges.length})
            </div>
            {activeNudges.length === 0 ? (
              <p className="mt-2 text-xs text-stone-500">{t.pulse.noNudges}</p>
            ) : (
              <div className="mt-2 space-y-2">
                {activeNudges.map((nudge) => {
                  const minsLeft = Math.max(
                    1,
                    Math.round((nudge.expiresAt - now) / 60_000),
                  )
                  return (
                    <div
                      key={nudge.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium text-amber-950"
                    >
                      <span>{lang === 'de' ? nudge.textDe : nudge.textEn}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openWhatsAppShare(
                              buildNudgeWhatsAppText(
                                wg,
                                lang === 'de' ? nudge.textDe : nudge.textEn,
                                lang,
                              ),
                            )
                          }
                          title={t.pulse.shareWhatsapp}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>WA</span>
                        </button>
                        <span className="font-mono text-[10px] text-amber-700">
                          {minsLeft}m
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Maintenance & Landlord Log + 5. Borrow & Free Strip */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Maintenance & Landlord Log */}
        <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Wrench className="h-4 w-4 text-[#D95D39]" />
            <span>{t.pulse.maintenanceTitle}</span>
          </div>

          <form onSubmit={handleAddIssueSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              value={newIssue}
              onChange={(e) => setNewIssue(e.target.value)}
              placeholder={t.pulse.maintenancePlaceholder}
              className="flex-1 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-xs text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              {t.pulse.addBtn}
            </button>
          </form>

          <div className="mt-3.5 space-y-2.5">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        issue.status === 'fixed'
                          ? 'text-stone-400 line-through'
                          : 'text-stone-900'
                      }`}
                    >
                      {issue.title}
                    </p>
                    {issue.reportedBy && (
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        {issue.status === 'reported'
                          ? `${t.pulse.statusReported}: ${issue.reportedBy}`
                          : issue.reportedBy}
                      </p>
                    )}
                  </div>
                  {issue.id != null && (
                    <button
                      type="button"
                      onClick={() => void onDeleteIssue(issue.id!)}
                      className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Delete issue"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {(['open', 'reported', 'fixed'] as MaintenanceStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          issue.id != null &&
                          void onUpdateIssueStatus(
                            issue.id,
                            st,
                            st === 'reported' ? actingAs : undefined,
                          )
                        }
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          issue.status === st
                            ? st === 'fixed'
                              ? 'bg-emerald-600 text-white'
                              : st === 'reported'
                                ? 'bg-amber-600 text-white'
                                : 'bg-stone-900 text-white'
                            : 'border border-stone-200 bg-white text-stone-600 hover:border-stone-400'
                        }`}
                      >
                        {st === 'open'
                          ? t.pulse.statusOpen
                          : st === 'reported'
                            ? t.pulse.statusReported
                            : t.pulse.statusFixed}
                      </button>
                    ),
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopyLandlordDraft(issue)}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:border-[#D95D39] hover:text-[#D95D39]"
                  >
                    <Copy className="h-3 w-3" />
                    <span>
                      {copiedIssueId === issue.id
                        ? lang === 'de'
                          ? 'Text kopiert!'
                          : 'Copied!'
                        : lang === 'de'
                          ? 'Vermieter-Text'
                          : 'Landlord Msg'}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Borrow & Share Strip */}
        <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Gift className="h-4 w-4 text-[#D95D39]" />
            <span>{t.pulse.borrowTitle}</span>
          </div>

          <form onSubmit={handleAddBorrowSubmit} className="mt-3 space-y-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setBorrowKind('borrow')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-semibold ${
                  borrowKind === 'borrow'
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-[#FAF8F5] text-stone-600'
                }`}
              >
                <HandHelping className="h-3.5 w-3.5" />
                <span>{t.pulse.borrowKind}</span>
              </button>
              <button
                type="button"
                onClick={() => setBorrowKind('free')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-semibold ${
                  borrowKind === 'free'
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-stone-200 bg-[#FAF8F5] text-stone-600'
                }`}
              >
                <Gift className="h-3.5 w-3.5" />
                <span>{t.pulse.freeKind}</span>
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newBorrowText}
                onChange={(e) => setNewBorrowText(e.target.value)}
                placeholder={t.pulse.borrowPlaceholder}
                className="flex-1 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-xs text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#D95D39] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c14f2d]"
              >
                {t.pulse.addBtn}
              </button>
            </div>
          </form>

          <div className="mt-3.5 space-y-2">
            {borrowShareItems.map((item) => (
              <div
                key={item.id}
                className={`flex items-start justify-between gap-2 rounded-2xl border p-3 ${
                  item.kind === 'free'
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-sky-200 bg-sky-50/60'
                }`}
              >
                <div>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      item.kind === 'free'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-sky-700 text-white'
                    }`}
                  >
                    {item.kind === 'free'
                      ? t.pulse.freeKind
                      : t.pulse.borrowKind}
                  </span>
                  <p className="mt-1 text-sm font-medium text-stone-900">
                    {item.text}
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    — {item.author}
                  </p>
                </div>
                {item.id != null && (
                  <button
                    type="button"
                    onClick={() => void onDeleteBorrowShare(item.id!)}
                    className="rounded-lg p-1 text-stone-400 hover:bg-white hover:text-stone-700"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
