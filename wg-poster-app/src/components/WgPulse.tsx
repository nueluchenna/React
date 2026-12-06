import {
  Bell,
  Check,
  ChevronDown,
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
    en: 'The extractor fan is still running in the kitchen',
  },
  {
    de: 'Kühlschrank- oder Wohnungstür steht noch offen',
    en: 'Fridge or front door was left slightly open',
  },
  {
    de: 'Wäsche ist fertig und bereit zum Ausräumen',
    en: 'Laundry cycle is done and ready to move',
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
  const [showMoreTools, setShowMoreTools] = useState(false)

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(interval)
  }, [])

  function handleSelectIdentity(name: string) {
    setActingAs(name)
    window.localStorage.setItem(IDENTITY_KEY, name)
  }

  const activeNudges = nudges.filter((n) => n.expiresAt > now)
  const secondaryCount =
    issues.filter((i) => i.status !== 'fixed').length + borrowShareItems.length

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
      durations: [15, 30],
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
    <section className="mx-auto max-w-5xl space-y-8 px-5 pt-6 pb-24 sm:px-8 sm:pt-10">
      {/* Editorial Hero + Soft Identity Picker */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-[#526077]">{wg.name}</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#0B1221] sm:text-4xl">
            {t.pulse.heading}
          </h1>
          <p className="mt-1.5 text-sm text-[#526077]">{t.pulse.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-full bg-[#F4F6F9] px-4 py-2">
          <UserCheck className="h-4 w-4 text-[#2563EB]" />
          <span className="text-xs font-semibold text-[#526077]">
            {t.pulse.actingAs}:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {wg.members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectIdentity(m.name)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                  actingAs === m.name
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white text-[#526077] hover:bg-[#EBF0F5] hover:text-[#0B1221]'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1. Shared Resource Timers (5-Second QR Scan Target) */}
      <div className="rounded-3xl bg-[#F4F6F9] p-5 sm:p-6">
        <h2 className="mb-3.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
          <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
          <span>{t.pulse.timersTitle}</span>
        </h2>
        <div className="grid gap-3.5 md:grid-cols-3">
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
                className="flex flex-col justify-between rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          isRunning
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : isDone
                              ? 'bg-[#F0FDFA] text-[#0F766E]'
                              : 'bg-[#F4F6F9] text-[#526077]'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-display text-base font-bold text-[#0B1221]">
                          {label}
                        </div>
                        {hint && (
                          <div className="text-[11px] text-[#526077]">
                            {hint}
                          </div>
                        )}
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        isRunning
                          ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                          : isDone
                            ? 'bg-[#F0FDFA] text-[#0F766E]'
                            : 'bg-[#F4F6F9] text-[#526077]'
                      }`}
                    >
                      {isRunning
                        ? `${remainingMin} min`
                        : isDone
                          ? t.pulse.doneSoon
                          : t.pulse.freeNow}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {active ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppShare(
                            buildTimerWhatsAppText(
                              wg,
                              key,
                              remainingMin,
                              lang,
                            ),
                          )
                        }
                        title={t.pulse.shareWhatsapp}
                        className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#F0FDFA] px-3.5 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          wg.id != null && void onClearTimer(wg.id, key)
                        }
                        className="flex-1 cursor-pointer rounded-full bg-[#EBF0F5] px-3.5 py-2 text-xs font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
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
                        className="flex-1 cursor-pointer rounded-full bg-[#EBF0F5] px-3 py-2 text-xs font-semibold tabular-nums text-[#0B1221] transition hover:bg-[#2563EB] hover:text-white"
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

      {/* 2. Restock Board + 3. Blame-Free Nudges */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Running Low Restock Board */}
        <div className="rounded-3xl bg-[#F4F6F9] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
              <ShoppingBasket className="h-4 w-4 text-[#2563EB]" />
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
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{t.pulse.sendListWhatsapp}</span>
              </button>
            )}
          </div>

          <div className="mt-3.5 space-y-2.5">
            {restockItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
              >
                <div>
                  <span className="text-sm font-semibold text-[#0B1221]">
                    {item.name}
                  </span>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#526077]">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        item.status === 'needed'
                          ? 'bg-[#BE123C]'
                          : item.status === 'claimed'
                            ? 'bg-[#B45309]'
                            : 'bg-[#0D9488]'
                      }`}
                    />
                    <span>
                      {item.status === 'needed'
                        ? t.pulse.needed
                        : item.status === 'claimed'
                          ? `${t.pulse.claimed}: ${item.claimedBy ?? actingAs}`
                          : t.pulse.stocked}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {item.status === 'stocked' && item.id != null && (
                    <button
                      type="button"
                      onClick={() => void onUpdateRestock(item.id!, 'needed')}
                      className="cursor-pointer rounded-full bg-[#EBF0F5] px-3 py-1.5 text-xs font-semibold text-[#0B1221] transition hover:bg-[#FEE2E2] hover:text-[#BE123C]"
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
                      className="cursor-pointer rounded-full bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                    >
                      {t.pulse.claimBtn}
                    </button>
                  )}
                  {item.status !== 'stocked' && item.id != null && (
                    <button
                      type="button"
                      onClick={() => void onUpdateRestock(item.id!, 'stocked')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#F0FDFA] px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]"
                    >
                      <Check className="h-3 w-3" />
                      <span>{t.pulse.markStocked}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddRestockSubmit}
            className="mt-3.5 flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
          >
            <input
              type="text"
              value={newRestock}
              onChange={(e) => setNewRestock(e.target.value)}
              placeholder={t.pulse.addRestockPlaceholder}
              className="flex-1 bg-transparent text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#2563EB] text-white transition hover:bg-[#1D4ED8]"
              aria-label="Add restock item"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Blame-Free Nudges (Name-Free!) */}
        <div className="rounded-3xl bg-[#F4F6F9] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
            <Bell className="h-4 w-4 text-[#2563EB]" />
            <span>{t.pulse.nudgesTitle}</span>
          </div>
          <p className="mt-1 text-xs text-[#526077]">{t.pulse.nudgesHint}</p>

          <div className="mt-3.5 flex flex-wrap gap-2">
            {QUICK_NUDGES.map((nudge) => (
              <button
                key={nudge.en}
                type="button"
                onClick={() =>
                  wg.id != null &&
                  void onAddNudge(wg.id, nudge.de, nudge.en, 3)
                }
                className="cursor-pointer rounded-full bg-white px-3.5 py-2 text-left text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
              >
                + {lang === 'de' ? nudge.de : nudge.en}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#526077] tabular-nums">
              {t.pulse.activeNudges} ({activeNudges.length})
            </div>
            {activeNudges.length === 0 ? (
              <p className="mt-2 text-xs text-[#7C8BA1]">{t.pulse.noNudges}</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {activeNudges.map((nudge) => {
                  const minsLeft = Math.max(
                    1,
                    Math.round((nudge.expiresAt - now) / 60_000),
                  )
                  return (
                    <div
                      key={nudge.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 text-xs font-medium text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                    >
                      <span>{lang === 'de' ? nudge.textDe : nudge.textEn}</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openWhatsAppShare(
                              buildNudgeWhatsAppText(
                                lang === 'de' ? nudge.textDe : nudge.textEn,
                                lang,
                              ),
                            )
                          }
                          title={t.pulse.shareWhatsapp}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#F0FDFA] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>WA</span>
                        </button>
                        <span className="font-mono text-[11px] text-[#7C8BA1] tabular-nums">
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

      {/* Collapsible Secondary Accordion: Repairs & Kitchen Share */}
      <div>
        <button
          type="button"
          onClick={() => setShowMoreTools((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#EBF0F5] px-4 py-2.5 text-xs font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
        >
          <span>{t.pulse.moreToolsToggle}</span>
          {secondaryCount > 0 && (
            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#2563EB] tabular-nums">
              {secondaryCount}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 transition-transform ${
              showMoreTools ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showMoreTools && (
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            {/* Maintenance & Landlord Log */}
            <div className="rounded-3xl bg-[#F4F6F9] p-5 sm:p-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <Wrench className="h-4 w-4 text-[#2563EB]" />
                <span>{t.pulse.maintenanceTitle}</span>
              </div>

              <form onSubmit={handleAddIssueSubmit} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newIssue}
                  onChange={(e) => setNewIssue(e.target.value)}
                  placeholder={t.pulse.maintenancePlaceholder}
                  className="flex-1 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                >
                  {t.pulse.addBtn}
                </button>
              </form>

              <div className="mt-3.5 space-y-2.5">
                {issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            issue.status === 'fixed'
                              ? 'text-[#7C8BA1] line-through'
                              : 'text-[#0B1221]'
                          }`}
                        >
                          {issue.title}
                        </p>
                        {issue.reportedBy && (
                          <p className="mt-0.5 text-[11px] text-[#526077]">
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
                          className="cursor-pointer rounded-full p-1.5 text-[#7C8BA1] transition hover:bg-[#FEE2E2] hover:text-[#BE123C]"
                          aria-label="Delete issue"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {(
                        ['open', 'reported', 'fixed'] as MaintenanceStatus[]
                      ).map((st) => (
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
                          className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                            issue.status === st
                              ? st === 'fixed'
                                ? 'bg-[#0D9488] text-white'
                                : st === 'reported'
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : 'bg-[#2563EB] text-white'
                              : 'bg-[#EBF0F5] text-[#526077] hover:text-[#0B1221]'
                          }`}
                        >
                          {st === 'open'
                            ? t.pulse.statusOpen
                            : st === 'reported'
                              ? t.pulse.statusReported
                              : t.pulse.statusFixed}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => void handleCopyLandlordDraft(issue)}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#EBF0F5] px-3 py-1 text-[11px] font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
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
            <div className="rounded-3xl bg-[#F4F6F9] p-5 sm:p-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <Gift className="h-4 w-4 text-[#2563EB]" />
                <span>{t.pulse.borrowTitle}</span>
              </div>

              <form onSubmit={handleAddBorrowSubmit} className="mt-3 space-y-2.5">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBorrowKind('borrow')}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition ${
                      borrowKind === 'borrow'
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-white text-[#526077] hover:text-[#0B1221]'
                    }`}
                  >
                    <HandHelping className="h-3.5 w-3.5" />
                    <span>{t.pulse.borrowKind}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBorrowKind('free')}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition ${
                      borrowKind === 'free'
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-white text-[#526077] hover:text-[#0B1221]'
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
                    className="flex-1 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="cursor-pointer rounded-full bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                  >
                    {t.pulse.addBtn}
                  </button>
                </div>
              </form>

              <div className="mt-3.5 space-y-2.5">
                {borrowShareItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                  >
                    <div>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          item.kind === 'free'
                            ? 'bg-[#F0FDFA] text-[#0F766E]'
                            : 'bg-[#EFF6FF] text-[#1D4ED8]'
                        }`}
                      >
                        {item.kind === 'free'
                          ? t.pulse.freeKind
                          : t.pulse.borrowKind}
                      </span>
                      <p className="mt-1.5 text-sm font-medium text-[#0B1221]">
                        {item.text}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#526077]">
                        — {item.author}
                      </p>
                    </div>
                    {item.id != null && (
                      <button
                        type="button"
                        onClick={() => void onDeleteBorrowShare(item.id!)}
                        className="cursor-pointer rounded-full p-1.5 text-[#7C8BA1] transition hover:bg-[#FEE2E2] hover:text-[#BE123C]"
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
        )}
      </div>
    </section>
  )
}
