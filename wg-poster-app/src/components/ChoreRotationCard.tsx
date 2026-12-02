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
    <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
      {/* Top Row: Captain + Next Up + Controls */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D95D39]/12 text-[#D95D39]">
            <Crown className="h-6 w-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              {t.rotation.title}
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-stone-900">
                {captain?.name ?? '—'}
              </span>
              {nextUp && nextUp.id !== captain?.id && (
                <span className="text-xs font-medium text-stone-500">
                  · {t.rotation.nextUp}:{' '}
                  <strong className="text-stone-700">{nextUp.name}</strong>
                </span>
              )}
            </div>
            {rotation.lastCompletedBy && rotation.lastCompletedAt && (
              <p className="mt-0.5 text-[11px] text-stone-500">
                {t.rotation.lastCompleted}{' '}
                <strong className="text-stone-700">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-stone-400"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>{t.rotation.exportCalendarBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSwapTurn()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-stone-400"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{t.rotation.swapBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAwayPanel((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-stone-400"
          >
            <CalendarOff className="h-3.5 w-3.5" />
            <span>{t.rotation.markAwayBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCompleteWeek()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{t.rotation.completeWeekBtn}</span>
          </button>
        </div>
      </div>

      {/* Away Dates Drawer */}
      {showAwayPanel && (
        <div className="mt-4 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4">
          <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-stone-500">
            {t.rotation.manageAwayTitle}
          </div>
          <div className="space-y-2">
            {wg.members.map((member) => {
              const away = isMemberAwayToday(member)
              return (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 text-xs"
                >
                  <span className="w-24 font-semibold text-stone-800">
                    {member.name}
                    {away && (
                      <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                        {t.rotation.awayBadge}
                      </span>
                    )}
                  </span>
                  <label className="flex items-center gap-1 text-stone-500">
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
                      className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-800"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-stone-500">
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
                      className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-800"
                    />
                  </label>
                  {(member.awayFrom || member.awayUntil) && (
                    <button
                      type="button"
                      onClick={() => void handleUpdateAway(member.id, '', '')}
                      className="ml-auto text-[11px] font-semibold text-[#D95D39] hover:underline"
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
        <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            {t.rotation.microDuties}
          </div>
          <div className="mt-2 space-y-1.5">
            {MICRO_DUTIES.map((duty) => {
              const done = rotation.completedMicroIds.includes(duty.id)
              return (
                <button
                  key={duty.id}
                  type="button"
                  onClick={() => void handleToggleMicro(duty.id)}
                  className="flex w-full items-start gap-2 text-left text-xs"
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      done
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-stone-300 bg-white'
                    }`}
                  >
                    {done && <Check className="h-3 w-3" />}
                  </span>
                  <span
                    className={
                      done ? 'text-stone-400 line-through' : 'text-stone-800'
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
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              {t.rotation.weekendClean}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-stone-700">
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
            className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              rotation.completedWeekend
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-stone-300 bg-white text-stone-700 hover:border-stone-900'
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
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
          <div>
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <Sparkles className="h-3 w-3 text-[#D95D39]" />
              <span>{t.rotation.monthlyExtra}</span>
            </div>
            <p className="mt-2 font-display text-base font-bold text-stone-900">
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
            className={`mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              rotation.completedMonthly
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-stone-300 bg-white text-stone-700 hover:border-stone-900'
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
