import {
  ArrowLeftRight,
  CalendarOff,
  CalendarPlus,
  Check,
  CheckCircle2,
  Crown,
  MessageCircle,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { getCopy } from '../i18n'
import type { WgUpdatePatch } from '../lib/wgStore'
import {
  isMemberAwayToday,
  type ChoreRotationState,
  type Language,
  type WgProfile,
} from '../types'
import {
  buildChoreCaptainWhatsAppText,
  downloadChoreCalendarIcs,
  openWhatsAppShare,
} from '../utils/companionBridge'

interface ChoreRotationCardProps {
  lang: Language
  wg: WgProfile
  onUpdateWg: (wgId: number, patch: WgUpdatePatch) => Promise<void>
}

const MICRO_DUTIES = [
  {
    id: 'bio-trash',
    de: 'Biomüll alle 48 Std. runterbringen',
    en: 'Empty bio-trash every 48h',
  },
  {
    id: 'mop-rag',
    de: 'Bad-Wischlappen tauschen & waschen',
    en: 'Swap & wash bathroom mop rag',
  },
  {
    id: 'fridge-water',
    de: 'Kühlschrankboden / Kondenswasser abwischen',
    en: 'Wipe pooled fridge bottom water',
  },
]

const MONTHLY_EXTRAS = [
  { de: 'Backofen reinigen', en: 'Deep-clean oven' },
  { de: 'Mikrowelle auswischen', en: 'Wipe microwave interior' },
  { de: 'Kühlschrank-Fächer auswischen', en: 'Wipe fridge shelves' },
  { de: 'Treppenhaus / Eingang fegen', en: 'Sweep hallway & stairs' },
]

export function ChoreRotationCard({
  lang,
  wg,
  onUpdateWg,
}: ChoreRotationCardProps) {
  const t = getCopy(lang)
  const [showAwayPanel, setShowAwayPanel] = useState(false)

  const rotation: ChoreRotationState = wg.choreRotation ?? {
    captainIndex: 0,
    monthlyExtraIndex: 0,
    completedMicroIds: [],
    completedWeekend: false,
    completedMonthly: false,
  }

  const activeMembers = wg.members.filter((m) => !isMemberAwayToday(m))
  const pool = activeMembers.length > 0 ? activeMembers : wg.members
  const captain = pool[rotation.captainIndex % Math.max(pool.length, 1)]
  const nextUp =
    pool.length > 1
      ? pool[(rotation.captainIndex + 1) % pool.length]
      : captain
  const monthlyExtra =
    MONTHLY_EXTRAS[rotation.monthlyExtraIndex % MONTHLY_EXTRAS.length]

  async function saveRotation(next: ChoreRotationState) {
    if (wg.id == null) return
    await onUpdateWg(wg.id, { choreRotation: next })
  }

  async function handleSwapTurn() {
    await saveRotation({
      ...rotation,
      captainIndex: (rotation.captainIndex + 1) % Math.max(pool.length, 1),
    })
  }

  async function handleToggleMicro(id: string) {
    const exists = rotation.completedMicroIds.includes(id)
    const nextIds = exists
      ? rotation.completedMicroIds.filter((x) => x !== id)
      : [...rotation.completedMicroIds, id]
    await saveRotation({ ...rotation, completedMicroIds: nextIds })
  }

  async function handleCompleteWeek() {
    await saveRotation({
      captainIndex: (rotation.captainIndex + 1) % Math.max(pool.length, 1),
      monthlyExtraIndex:
        (rotation.monthlyExtraIndex + 1) % MONTHLY_EXTRAS.length,
      lastCompletedBy: captain?.name ?? 'WG',
      lastCompletedAt: Date.now(),
      completedMicroIds: [],
      completedWeekend: false,
      completedMonthly: false,
    })
  }

  async function handleUpdateAway(
    memberId: string,
    awayFrom: string,
    awayUntil: string,
  ) {
    if (wg.id == null) return
    const nextMembers = wg.members.map((m) =>
      m.id === memberId
        ? {
            ...m,
            awayFrom: awayFrom || undefined,
            awayUntil: awayUntil || undefined,
          }
        : m,
    )
    await onUpdateWg(wg.id, { members: nextMembers })
  }

  return (
    <div className="mt-6 rounded-3xl bg-[#F4F6F9] p-5 sm:p-6">
      {/* Top Row: Captain + Next Up + Controls */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D4ED8]">
            <Crown className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              {t.rotation.title}
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold text-[#0B1221]">
                {captain?.name ?? '—'}
              </span>
              {nextUp && nextUp.id !== captain?.id && (
                <span className="text-xs font-medium text-[#526077]">
                  · {t.rotation.nextUp}:{' '}
                  <strong className="text-[#0B1221]">{nextUp.name}</strong>
                </span>
              )}
            </div>
            {rotation.lastCompletedBy && rotation.lastCompletedAt && (
              <p className="mt-0.5 text-[11px] text-[#526077]">
                {t.rotation.lastCompleted}{' '}
                <strong className="text-[#0B1221]">
                  {rotation.lastCompletedBy}
                </strong>{' '}
                (
                {new Date(rotation.lastCompletedAt).toLocaleDateString(
                  lang === 'de' ? 'de-DE' : 'en-US',
                  { month: 'short', day: 'numeric' },
                )}
                )
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              openWhatsAppShare(
                buildChoreCaptainWhatsAppText(
                  wg,
                  captain?.name ?? 'WG',
                  nextUp?.name,
                  lang === 'de' ? monthlyExtra.de : monthlyExtra.en,
                  lang,
                ),
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>{t.rotation.shareWhatsappBtn}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadChoreCalendarIcs(
                wg,
                captain?.name ?? 'WG',
                lang === 'de' ? monthlyExtra.de : monthlyExtra.en,
                lang,
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition hover:bg-[#EBF0F5]"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>{t.rotation.exportCalendarBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSwapTurn()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition hover:bg-[#EBF0F5]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{t.rotation.swapBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAwayPanel((p) => !p)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition hover:bg-[#EBF0F5]"
          >
            <CalendarOff className="h-3.5 w-3.5" />
            <span>{t.rotation.markAwayBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCompleteWeek()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#F0FDFA] px-4 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{t.rotation.completeWeekBtn}</span>
          </button>
        </div>
      </div>

      {/* Away Dates Drawer */}
      {showAwayPanel && (
        <div className="mt-4 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
          <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#526077]">
            {t.rotation.manageAwayTitle}
          </div>
          <div className="space-y-2">
            {wg.members.map((member) => {
              const away = isMemberAwayToday(member)
              return (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#F4F6F9] p-3 text-xs"
                >
                  <span className="w-24 font-semibold text-[#0B1221]">
                    {member.name}
                    {away && (
                      <span className="ml-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                        {t.rotation.awayBadge}
                      </span>
                    )}
                  </span>
                  <label className="flex items-center gap-1 text-[#526077]">
                    <span>{t.rotation.fromLabel}</span>
                    <input
                      type="date"
                      value={member.awayFrom ?? ''}
                      onChange={(e) =>
                        void handleUpdateAway(
                          member.id,
                          e.target.value,
                          member.awayUntil ?? '',
                        )
                      }
                      className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#0B1221]"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[#526077]">
                    <span>{t.rotation.untilLabel}</span>
                    <input
                      type="date"
                      value={member.awayUntil ?? ''}
                      onChange={(e) =>
                        void handleUpdateAway(
                          member.id,
                          member.awayFrom ?? '',
                          e.target.value,
                        )
                      }
                      className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#0B1221]"
                    />
                  </label>
                  {(member.awayFrom || member.awayUntil) && (
                    <button
                      type="button"
                      onClick={() => void handleUpdateAway(member.id, '', '')}
                      className="ml-auto cursor-pointer text-[11px] font-semibold text-[#BE123C] hover:underline"
                    >
                      {t.rotation.clearAway}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Duty Split Grid: Mid-Week Micro + Weekend + Monthly Extra */}
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {/* Mid-Week Micro-Duties */}
        <div className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            {t.rotation.microDuties}
          </div>
          <div className="mt-2.5 space-y-2">
            {MICRO_DUTIES.map((duty) => {
              const done = rotation.completedMicroIds.includes(duty.id)
              return (
                <button
                  key={duty.id}
                  type="button"
                  onClick={() => void handleToggleMicro(duty.id)}
                  className="flex w-full cursor-pointer items-start gap-2 text-left text-xs"
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                      done
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-[#E2E8F0] bg-white'
                    }`}
                  >
                    {done && <Check className="h-3 w-3" />}
                  </span>
                  <span
                    className={
                      done ? 'text-[#7C8BA1] line-through' : 'text-[#0B1221]'
                    }
                  >
                    {lang === 'de' ? duty.de : duty.en}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Weekend Clean */}
        <div className="flex flex-col justify-between rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              {t.rotation.weekendClean}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#526077]">
              {lang === 'de'
                ? 'Küche, Bad (inkl. Dusche & WC), Flur saugen/wischen — Küchen- & Badlappen getrennt waschen.'
                : 'Kitchen, bathroom (shower & toilet), hallway vacuum/mop — wash kitchen & bath rags separately.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void saveRotation({
                ...rotation,
                completedWeekend: !rotation.completedWeekend,
              })
            }
            className={`mt-3 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
              rotation.completedWeekend
                ? 'bg-[#0D9488] text-white'
                : 'bg-[#EBF0F5] text-[#0B1221] hover:bg-[#E1E8F0]'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>
              {rotation.completedWeekend
                ? lang === 'de'
                  ? 'Erledigt'
                  : 'Done'
                : lang === 'de'
                  ? 'Als erledigt markieren'
                  : 'Mark done'}
            </span>
          </button>
        </div>

        {/* Monthly Rotating Extra */}
        <div className="flex flex-col justify-between rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
          <div>
            <div className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#526077]">
              <Sparkles className="h-3 w-3 text-[#2563EB]" />
              <span>{t.rotation.monthlyExtra}</span>
            </div>
            <p className="mt-2 font-display text-base font-bold text-[#0B1221]">
              {lang === 'de' ? monthlyExtra.de : monthlyExtra.en}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void saveRotation({
                ...rotation,
                completedMonthly: !rotation.completedMonthly,
              })
            }
            className={`mt-3 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
              rotation.completedMonthly
                ? 'bg-[#0D9488] text-white'
                : 'bg-[#EBF0F5] text-[#0B1221] hover:bg-[#E1E8F0]'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>
              {rotation.completedMonthly
                ? lang === 'de'
                  ? 'Erledigt'
                  : 'Done'
                : lang === 'de'
                  ? 'Als erledigt markieren'
                  : 'Mark done'}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
