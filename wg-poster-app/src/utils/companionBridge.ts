import { buildShareableWgUrl } from '../lib/wgStore'
import type { Language, PulseTimerKey, RestockItem, WgProfile } from '../types'

export function openWhatsAppShare(text: string) {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

function currentWeekShortLabel(lang: Language): string {
  const now = new Date()
  const day = now.getDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  const monday = new Date(now)
  monday.setDate(now.getDate() + mondayOffset)
  return monday.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
    month: 'short',
    day: 'numeric',
  })
}

export function buildChoreCaptainWhatsAppText(
  wg: WgProfile,
  captainName: string,
  nextUpName: string | undefined,
  monthlyExtra: string,
  lang: Language,
): string {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'rules' })
  const week = currentWeekShortLabel(lang)
  const nextDe =
    nextUpName && nextUpName !== captainName ? ` (danach: ${nextUpName})` : ''
  const nextEn =
    nextUpName && nextUpName !== captainName ? ` (Next: ${nextUpName})` : ''

  if (lang === 'de') {
    return `🧹 Woche ab ${week} — Kapitän*in: *${captainName}*${nextDe}. Mid-Week: Biomüll (48h) + Wischlappen · Extra: ${monthlyExtra}.\nTauschen? ${link}`
  }
  return `🧹 Week of ${week} — Captain: *${captainName}*${nextEn}. Mid-week: Bio trash (48h) + mop swap · Extra: ${monthlyExtra}.\nNeed to swap? ${link}`
}

export function buildRestockWhatsAppText(
  wg: WgProfile,
  neededItems: RestockItem[],
  lang: Language,
): string {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'pulse' })
  const names = neededItems
    .map((i) => {
      const parts = i.name.split('/').map((s) => s.trim())
      if (parts.length === 2) return lang === 'de' ? parts[0] : parts[1]
      return i.name
    })
    .join(', ')

  if (lang === 'de') {
    return `🛒 WG-Nachkaufliste: ${names}.\nKommt heute jemand bei Rossmann/Aldi vorbei? Hier abhaken: ${link}`
  }
  return `🛒 WG Restock List: ${names}.\nHeading to the store? Claim it here: ${link}`
}

// Strictly name-free & <= 2 lines so nothing ever feels like calling someone out
export function buildTimerWhatsAppText(
  wg: WgProfile,
  resource: PulseTimerKey,
  remainingMin: number,
  lang: Language,
): string {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'pulse' })
  const mins = Math.max(remainingMin, 5)
  if (resource === 'bathroom') {
    return lang === 'de'
      ? `🚿 Bad-Vorwarnung: Lange Dusche in ca. 10 Min. (~${mins} Min.) — falls noch jemand kurz aufs Bad muss!`
      : `🚿 Bathroom heads-up: Long shower (~${mins} mins) — last call if anyone needs the toilet!`
  }
  const labelDe = resource === 'washer' ? 'Waschmaschine' : 'Trockner'
  const labelEn = resource === 'washer' ? 'Laundry cycle' : 'Dryer cycle'
  if (remainingMin <= 0) {
    return lang === 'de'
      ? `🧺 Kurzer WG-Hinweis: ${labelDe} ist fertig und bereit zum Ausräumen! (${link})`
      : `🧺 Quick WG heads-up: ${labelEn} is done and ready to move! (${link})`
  }
  return lang === 'de'
    ? `🧺 Kurzer WG-Hinweis: ${labelDe} läuft noch (~${mins} Min.) · Status: ${link}`
    : `🧺 Quick WG heads-up: ${labelEn} running (~${mins} mins left) · Status: ${link}`
}

// Strictly name-free & single/two-line playful neutral alert
export function buildNudgeWhatsAppText(
  nudgeText: string,
  lang: Language,
): string {
  return lang === 'de'
    ? `🔔 Kurzer WG-Hinweis: ${nudgeText}!`
    : `🔔 Quick WG heads-up: ${nudgeText}!`
}

function formatIcsDateLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  )
}

function nextWeekdayDate(targetDay: number, hour: number): Date {
  const d = new Date()
  const diff = (targetDay - d.getDay() + 7) % 7
  d.setDate(d.getDate() + (diff === 0 ? 7 : diff))
  d.setHours(hour, 0, 0, 0)
  return d
}

function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
}

export function downloadChoreCalendarIcs(
  wg: WgProfile,
  captainName: string,
  monthlyExtra: string,
  lang: Language,
) {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'rules' })
  const stamp = formatIcsDateLocal(new Date())

  const midStart = nextWeekdayDate(3, 18)
  const midEnd = new Date(midStart.getTime() + 30 * 60 * 1000)

  const sunStart = nextWeekdayDate(0, 11)
  const sunEnd = new Date(sunStart.getTime() + 60 * 60 * 1000)

  const midSummary =
    lang === 'de'
      ? `WG-Putzplan Mid-Week (${captainName}) · ${wg.name}`
      : `WG Mid-Week Duties (${captainName}) · ${wg.name}`
  const midDesc =
    lang === 'de'
      ? `Biomüll (48h), Bad-Wischlappen tauschen, Kühlschrankboden abwischen.\nLive-Checkliste: ${link}`
      : `Bio trash (48h), swap bathroom mop rag, wipe fridge bottom.\nLive checklist: ${link}`

  const sunSummary =
    lang === 'de'
      ? `WG-Wochenendputz (${captainName}) · ${wg.name}`
      : `WG Weekend Clean (${captainName}) · ${wg.name}`
  const sunDesc =
    lang === 'de'
      ? `Küche, Bad & Flur + Monats-Extra: ${monthlyExtra}.\nLive-Checkliste: ${link}`
      : `Kitchen, bathroom & hallway + Monthly extra: ${monthlyExtra}.\nLive checklist: ${link}`

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WG-Kompass//Chore Rotation//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:wg-midweek-${wg.inviteCode}-${stamp}@wg-kompass`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsDateLocal(midStart)}`,
    `DTEND:${formatIcsDateLocal(midEnd)}`,
    `SUMMARY:${escapeIcsText(midSummary)}`,
    `DESCRIPTION:${escapeIcsText(midDesc)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(midSummary)}`,
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:wg-weekend-${wg.inviteCode}-${stamp}@wg-kompass`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsDateLocal(sunStart)}`,
    `DTEND:${formatIcsDateLocal(sunEnd)}`,
    `SUMMARY:${escapeIcsText(sunSummary)}`,
    `DESCRIPTION:${escapeIcsText(sunDesc)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(sunSummary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `wg-kompass-${wg.inviteCode.toLowerCase()}-putzplan.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
